import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  BARRIER_CATEGORIES,
  CLAIM_TYPES,
  DATA_KIND_META,
  EVIDENCE_PRIVACY_RULES,
  OFFICIAL_SOURCES,
  PLAIN_LANGUAGE_GLOSSARY,
  SEED_AUDIT_REPORTS,
  SHELTERS,
  STATE_PROFILES,
  VERIFICATION_STATE_META,
  WORKFLOW_META,
} from './catalog.js';
import {
  buildDatasetOverview,
  evaluateFreshness,
  evaluateShelterAuditSummary,
  resolveEscalationRoute,
} from './engine.js';
import { safeOfficialUrl } from './privacy.js';
import { loadLocalReports } from './storage.js';
import AuditReportForm from './AuditReportForm.jsx';
import FollowUpTracker from './FollowUpTracker.jsx';
import './workspace.css';

const TABS = [
  { id: 'overview', label: 'Audit Overview & Status' },
  { id: 'document', label: 'Document Barrier' },
  { id: 'tracker', label: 'Follow-Up Tracker' },
  { id: 'escalation', label: 'Escalation & Sources' },
  { id: 'privacy', label: 'Privacy & Glossary' },
];

const BARRIER_LABEL_MAP = new Map(BARRIER_CATEGORIES.map((b) => [b.id, b.label]));
const CLAIM_LABEL_MAP = new Map(CLAIM_TYPES.map((c) => [c.id, c.label]));

export default function EmergencyShelterAccessibilityBarrierAudit({
  initialShelters = SHELTERS,
  initialSeedReports = SEED_AUDIT_REPORTS,
  initialSources = OFFICIAL_SOURCES,
  referenceDate = WORKFLOW_META.referenceDate,
}) {
  const [activeTab, setActiveTab] = useState('overview');
  const [localReports, setLocalReports] = useState(() => loadLocalReports());
  const [viewMode, setViewMode] = useState('ready'); // ready | loading | error | unavailable
  const [retryCount, setRetryCount] = useState(0);
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [barrierFilter, setBarrierFilter] = useState('all');
  const [verificationFilter, setVerificationFilter] = useState('all');
  const [prefillShelterId, setPrefillShelterId] = useState(initialShelters[0]?.id || '');
  const [routingStateId, setRoutingStateId] = useState('odisha');
  const [routingBarrierId, setRoutingBarrierId] = useState('entrance_access');

  const allReports = useMemo(
    () => [...localReports, ...initialSeedReports],
    [localReports, initialSeedReports],
  );

  const overview = useMemo(
    () => buildDatasetOverview(initialShelters, allReports, initialSources, referenceDate),
    [initialShelters, allReports, initialSources, referenceDate],
  );

  const shelterSummaries = useMemo(
    () =>
      initialShelters.map((shelter) => ({
        shelter,
        summary: evaluateShelterAuditSummary(shelter, allReports, initialSources, referenceDate),
      })),
    [initialShelters, allReports, initialSources, referenceDate],
  );

  const filteredSummaries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return shelterSummaries.filter(({ shelter, summary }) => {
      if (stateFilter !== 'all' && shelter.stateId !== stateFilter) return false;
      if (q) {
        const hay = `${shelter.name} ${shelter.approximateZone} ${shelter.managingBody}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (barrierFilter !== 'all') {
        const hasCat = summary.barrierEvaluations.some(
          (ev) => ev.barrierCategory === barrierFilter,
        );
        if (!hasCat) return false;
      }
      if (verificationFilter !== 'all') {
        if (verificationFilter === 'contradictory' && summary.contradictions.length === 0) {
          return false;
        }
        if (verificationFilter === 'duplicate' && summary.duplicateClusters.length === 0) {
          return false;
        }
        if (verificationFilter === 'stale' && !summary.hasAnyStaleData) return false;
        if (verificationFilter === 'unavailable' && !summary.hasUnavailableSource) return false;
        if (verificationFilter === 'official' && summary.officialCount === 0) return false;
      }
      return true;
    });
  }, [shelterSummaries, query, stateFilter, barrierFilter, verificationFilter]);

  const routingPreview = useMemo(
    () =>
      resolveEscalationRoute({
        stateId: routingStateId,
        barrierCategory: routingBarrierId,
        sources: initialSources,
      }),
    [routingStateId, routingBarrierId, initialSources],
  );

  function handleTabKeyDown(e, index) {
    let nextIndex = -1;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (e.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (e.key === 'Home') nextIndex = 0;
    if (e.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === -1) return;
    e.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    const btn = document.getElementById(`esab-tab-${nextTab.id}`);
    if (btn) btn.focus();
  }

  function resetFilters() {
    setQuery('');
    setStateFilter('all');
    setBarrierFilter('all');
    setVerificationFilter('all');
    setViewMode('ready');
  }

  function openReportForShelter(shelterId) {
    setPrefillShelterId(shelterId);
    setActiveTab('document');
  }

  return (
    <main className="esab-root">
      <div className="esab-container">
        <StandardPageHeader
          eyebrow="Emergency Shelter Accessibility"
          badgeText={`Issue #${WORKFLOW_META.issueNumber} · Local-only audit`}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency Shelter Accessibility Barrier Audit' },
          ]}
          title="Emergency Shelter Accessibility Barrier Audit & Escalation"
          subtitle="Document inaccessible entrances, missing communication support, or unavailable accessible sanitation at designated emergency shelters. Keep unverified reports strictly separate from official inspection records and prepare privacy-safe escalation packets."
        />

        <div className="esab-callout esab-callout--warning" role="note">
          <strong>Important scope &amp; verification notice:</strong> {WORKFLOW_META.disclaimer}{' '}
          Reference date: <strong>{referenceDate}</strong>.
        </div>

        <section className="esab-summary-strip" aria-label="Audit dataset summary">
          <div className="esab-stat-card">
            <span className="esab-stat-value">{overview.shelterCount}</span>
            <span className="esab-stat-label">Illustrative designated shelters</span>
          </div>
          <div className="esab-stat-card">
            <span className="esab-stat-value">{overview.officialRecordCount}</span>
            <span className="esab-stat-label">Official inspection records (separate)</span>
          </div>
          <div className="esab-stat-card">
            <span className="esab-stat-value">{overview.unverifiedReportCount}</span>
            <span className="esab-stat-label">Unverified reports (not facts)</span>
          </div>
          <div className="esab-stat-card">
            <span className="esab-stat-value">{overview.duplicateCollapsedCount}</span>
            <span className="esab-stat-label">Duplicate report(s) collapsed</span>
          </div>
          <div className="esab-stat-card">
            <span className="esab-stat-value">{overview.contradictionCount}</span>
            <span className="esab-stat-label">Contradictory issue(s) flagged</span>
          </div>
          <div className="esab-stat-card">
            <span className="esab-stat-value">{overview.staleSourceCount + overview.unavailableSourceCount}</span>
            <span className="esab-stat-label">Stale or unavailable source(s)</span>
          </div>
        </section>

        <div className="esab-tablist" role="tablist" aria-label="Shelter barrier audit sections">
          {TABS.map((tab, idx) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`esab-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`esab-panel-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                className={`esab-tab${isSelected ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {tab.label}
                {tab.id === 'tracker' && localReports.length > 0 ? ` (${localReports.length})` : ''}
              </button>
            );
          })}
        </div>

        <div
          id={`esab-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`esab-tab-${activeTab}`}
          className="esab-panel"
        >
          {activeTab === 'overview' && (
            <section aria-labelledby="esab-overview-heading">
              <div className="esab-header-row">
                <div>
                  <h2 id="esab-overview-heading" className="esab-section-title">
                    Audit status by designated shelter
                  </h2>
                  <p className="esab-lead">
                    <strong>Zero shelters</strong> are certified accessible from self-reports.
                    Official inspection records and unverified citizen/volunteer reports are always
                    displayed in separate sections.
                  </p>
                </div>
                <div className="esab-state-switches" aria-label="Data state controls">
                  <button
                    type="button"
                    className="esab-btn"
                    onClick={() => setViewMode('loading')}
                  >
                    Preview loading
                  </button>
                  <button
                    type="button"
                    className="esab-btn"
                    onClick={() => setViewMode('error')}
                  >
                    Preview error
                  </button>
                  <button
                    type="button"
                    className="esab-btn"
                    onClick={() => setViewMode('unavailable')}
                  >
                    Preview unavailable source
                  </button>
                  {viewMode !== 'ready' && (
                    <button
                      type="button"
                      className="esab-btn esab-btn--primary"
                      onClick={() => setViewMode('ready')}
                    >
                      Restore audit view
                    </button>
                  )}
                </div>
              </div>

              {viewMode === 'loading' && (
                <LoadingState
                  title="Loading shelter barrier audit records"
                  message="Checking source freshness dates, duplicate clusters, and contradictory claims..."
                />
              )}

              {viewMode === 'error' && (
                <ErrorState
                  title="Unable to refresh upstream shelter audit feed"
                  message="Could not retrieve live district accessibility notices. Unverified drafts stored locally remain safe on your device."
                  errorCode="FEED_UNAVAILABLE"
                  retryCount={retryCount}
                  retryLabel="Retry loading audit view"
                  onRetry={() => {
                    setRetryCount((c) => c + 1);
                    setViewMode('ready');
                  }}
                  fallbackContent={
                    <div className="esab-actions-row">
                      <a
                        className="esab-link-btn"
                        href={safeOfficialUrl('https://sachet.ndma.gov.in/')}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Check SACHET official alerts
                      </a>
                      <a
                        className="esab-link-btn"
                        href={safeOfficialUrl('https://ndma.gov.in/')}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Visit NDMA portal
                      </a>
                    </div>
                  }
                />
              )}

              {viewMode === 'unavailable' && (
                <div className="esab-callout esab-callout--danger" role="alert">
                  <h3>Source unavailable — official fallback required</h3>
                  <p>
                    The linked district shelter bulletin feed is currently marked unavailable.
                    Civic Help Setu does not invent shelter availability or contact numbers.
                    Confirm live evacuation instructions directly with official portals:
                  </p>
                  <div className="esab-actions-row">
                    <a
                      className="esab-link-btn"
                      href={safeOfficialUrl('https://sachet.ndma.gov.in/')}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      SACHET CAP Alerts
                    </a>
                    <a
                      className="esab-link-btn"
                      href={safeOfficialUrl('https://www.india.gov.in/official-website-states-and-union-territories')}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Official State &amp; District Directory
                    </a>
                    <a
                      className="esab-link-btn"
                      href={safeOfficialUrl('https://pgportal.gov.in/')}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      CPGRAMS Escalation Portal
                    </a>
                  </div>
                </div>
              )}

              {viewMode === 'ready' && (
                <>
                  <div className="esab-filters">
                    <div className="esab-form-grid">
                      <div className="esab-field">
                        <label htmlFor="esab-search">Search shelters</label>
                        <input
                          id="esab-search"
                          type="search"
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          placeholder="Shelter name, ward, or authority"
                        />
                      </div>
                      <div className="esab-field">
                        <label htmlFor="esab-filter-state">State</label>
                        <select
                          id="esab-filter-state"
                          value={stateFilter}
                          onChange={(e) => setStateFilter(e.target.value)}
                        >
                          <option value="all">All states</option>
                          {STATE_PROFILES.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="esab-field">
                        <label htmlFor="esab-filter-barrier">Barrier category</label>
                        <select
                          id="esab-filter-barrier"
                          value={barrierFilter}
                          onChange={(e) => setBarrierFilter(e.target.value)}
                        >
                          <option value="all">All barrier categories</option>
                          {BARRIER_CATEGORIES.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="esab-field">
                        <label htmlFor="esab-filter-verification">Verification state</label>
                        <select
                          id="esab-filter-verification"
                          value={verificationFilter}
                          onChange={(e) => setVerificationFilter(e.target.value)}
                        >
                          <option value="all">All states</option>
                          <option value="contradictory">Contradictory / disputed</option>
                          <option value="duplicate">Has duplicate cluster</option>
                          <option value="official">Has official inspection record</option>
                          <option value="stale">Has stale data</option>
                          <option value="unavailable">Has unavailable source</option>
                        </select>
                      </div>
                    </div>
                    <p className="esab-meta-line">
                      Showing <strong>{filteredSummaries.length}</strong> of{' '}
                      <strong>{initialShelters.length}</strong> shelters
                    </p>
                  </div>

                  {filteredSummaries.length === 0 ? (
                    <EmptyState
                      title="No shelters match your filters"
                      message="Clear one or more filters to view designated shelter records, duplicate clusters, and contradictory reports."
                      actionLabel="Clear all filters"
                      onAction={resetFilters}
                    />
                  ) : (
                    <div className="esab-shelter-list">
                      {filteredSummaries.map(({ shelter, summary }) => (
                        <article key={shelter.id} className="esab-card">
                          <div className="esab-card-head">
                            <div>
                              <h3 className="esab-card-title">{shelter.name}</h3>
                              <p className="esab-meta-line">
                                {shelter.approximateZone} · {shelter.managingBody} ·{' '}
                                Last verified: <strong>{shelter.lastVerifiedAt}</strong> (
                                {summary.shelterFreshness.label})
                              </p>
                            </div>
                            <span className="esab-badge esab-badge--neutral">
                              Not certified accessible
                            </span>
                          </div>

                          {summary.staleSources.length > 0 && (
                            <div className="esab-callout esab-callout--warning">
                              <strong>Stale linked source:</strong>{' '}
                              {summary.staleSources.map((s) => `${s.title} (${s.lastVerifiedAt})`).join(', ')}.
                              Re-verify directly with the local authority.
                            </div>
                          )}

                          {summary.hasUnavailableSource && (
                            <div className="esab-callout esab-callout--danger">
                              <strong>Unavailable upstream source:</strong>{' '}
                              {summary.unavailableSources.map((s) => s.title).join(', ')}. Use
                              official SDMA/SACHET/CPGRAMS fallback portals.
                            </div>
                          )}

                          {summary.contradictions.length > 0 && (
                            <div className="esab-callout esab-callout--danger">
                              <strong>Contradictory reports flagged:</strong>{' '}
                              {summary.contradictions
                                .map((c) => `${c.barrierLabel} (${c.barrierReports.length} barrier vs ${c.clearReports.length} clear/resolved)`)
                                .join('; ')}
                              . Both sides are kept visible below pending official inspection.
                            </div>
                          )}

                          {summary.duplicateClusters.length > 0 && (
                            <div className="esab-callout esab-callout--info">
                              <strong>Duplicate cluster collapsed:</strong>{' '}
                              {summary.duplicateReportCount} similar report(s) grouped so repeated
                              submissions do not inflate independent verification counts.
                            </div>
                          )}

                          <div className="esab-split-grid">
                            <div className="esab-split-col esab-split-col--official">
                              <h4>
                                Confirmed official records ({summary.officialRecords.length})
                              </h4>
                              <p className="esab-help-text">
                                {DATA_KIND_META.official_authority_inspection.label}
                              </p>
                              {summary.officialRecords.length === 0 ? (
                                <p className="esab-muted-empty">
                                  No official inspection snapshot linked for this shelter.
                                </p>
                              ) : (
                                <ul className="esab-report-list">
                                  {summary.officialRecords.map((rec) => (
                                    <li key={rec.id}>
                                      <strong>
                                        {BARRIER_LABEL_MAP.get(rec.barrierCategory) || rec.barrierCategory}
                                      </strong>{' '}
                                      ({rec.observedDate}) — <code>{rec.referenceCode}</code>
                                      <br />
                                      <span>{rec.summary}</span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>

                            <div className="esab-split-col esab-split-col--unverified">
                              <h4>
                                Unverified reports ({summary.unverifiedReports.length})
                              </h4>
                              <p className="esab-help-text">
                                Kept separate from confirmed facts. Single self-reports never
                                certify accessibility.
                              </p>
                              {summary.unverifiedReports.length === 0 ? (
                                <p className="esab-muted-empty">
                                  No unverified reports logged for this shelter.
                                </p>
                              ) : (
                                <ul className="esab-report-list">
                                  {summary.unverifiedReports.map((rec) => {
                                    const fresh = evaluateFreshness(rec.observedDate, {
                                      referenceDate,
                                    });
                                    return (
                                      <li key={rec.id}>
                                        <strong>
                                          {BARRIER_LABEL_MAP.get(rec.barrierCategory) || rec.barrierCategory}
                                        </strong>{' '}
                                        · {CLAIM_LABEL_MAP.get(rec.claimType) || rec.claimType} (
                                        {rec.observedDate}
                                        {fresh.state === 'stale' ? ' — STALE' : ''}) —{' '}
                                        <code>{rec.referenceCode}</code>
                                        <br />
                                        <span>{rec.summary}</span>
                                        <br />
                                        <small className="esab-help-text">
                                          Approx. location ({rec.locationPrecision}):{' '}
                                          {rec.approximateArea}
                                        </small>
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}
                            </div>
                          </div>

                          {summary.barrierEvaluations.length > 0 && (
                            <div className="esab-eval-list">
                              <h4>Barrier-by-barrier verification status</h4>
                              <ul>
                                {summary.barrierEvaluations.map((ev) => {
                                  const meta = VERIFICATION_STATE_META[ev.state] || VERIFICATION_STATE_META.unverified_single_report;
                                  return (
                                    <li key={ev.barrierCategory}>
                                      <span className={`esab-badge esab-badge--${meta.tone}`}>
                                        {meta.label}
                                      </span>{' '}
                                      <strong>
                                        {BARRIER_LABEL_MAP.get(ev.barrierCategory) || ev.barrierCategory}:
                                      </strong>{' '}
                                      {ev.certificationBlockedReason}
                                    </li>
                                  );
                                })}
                              </ul>
                            </div>
                          )}

                          <div className="esab-actions-row">
                            <button
                              type="button"
                              className="esab-btn esab-btn--primary"
                              onClick={() => openReportForShelter(shelter.id)}
                            >
                              Document barrier / escalate
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </>
              )}
            </section>
          )}

          {activeTab === 'document' && (
            <AuditReportForm
              shelters={initialShelters}
              allReports={allReports}
              prefillShelterId={prefillShelterId}
              onSavedReport={(updatedReports) => setLocalReports(updatedReports)}
            />
          )}

          {activeTab === 'tracker' && (
            <FollowUpTracker
              localReports={localReports}
              onReportsChange={(updatedReports) => setLocalReports(updatedReports)}
            />
          )}

          {activeTab === 'escalation' && (
            <section aria-labelledby="esab-escalation-heading">
              <h2 id="esab-escalation-heading" className="esab-section-title">
                Authority escalation routing &amp; official sources
              </h2>
              <p className="esab-lead">
                Route redacted packets to the responsible disaster-management or local body.
                Civic Help Setu does not invent phone numbers, officer names, or response
                timelines.
              </p>

              <div className="esab-filters">
                <div className="esab-form-grid">
                  <div className="esab-field">
                    <label htmlFor="esab-route-state">State / jurisdiction</label>
                    <select
                      id="esab-route-state"
                      value={routingStateId}
                      onChange={(e) => setRoutingStateId(e.target.value)}
                    >
                      {STATE_PROFILES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="esab-field">
                    <label htmlFor="esab-route-barrier">Barrier category</label>
                    <select
                      id="esab-route-barrier"
                      value={routingBarrierId}
                      onChange={(e) => setRoutingBarrierId(e.target.value)}
                    >
                      {BARRIER_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="esab-card">
                <h3>
                  Escalation path — {routingPreview.stateName} ({routingPreview.barrierLabel})
                </h3>
                <p className="esab-meta-line">{routingPreview.escalationNote}</p>
                <ol className="esab-step-list">
                  {routingPreview.steps.map((step) => (
                    <li key={step.tier}>
                      <strong>{step.tier}:</strong> {step.authority}
                      <br />
                      <span>{step.action}</span>
                      {step.portalUrl && (
                        <>
                          {' '}
                          <a
                            href={safeOfficialUrl(step.portalUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {step.portalLabel}
                          </a>
                        </>
                      )}
                    </li>
                  ))}
                </ol>
              </div>

              <h3 className="esab-subsection-title">
                Official sources, jurisdictions &amp; last-verified dates
              </h3>
              <div className="esab-table-wrap">
                <table className="esab-table">
                  <thead>
                    <tr>
                      <th scope="col">Source &amp; URL</th>
                      <th scope="col">Jurisdiction</th>
                      <th scope="col">Owner</th>
                      <th scope="col">Last verified</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {initialSources.map((src) => {
                      const fresh = evaluateFreshness(src.lastVerifiedAt, {
                        referenceDate,
                        agingAfterDays: Math.floor((src.freshnessSlaDays || 180) / 2),
                        staleAfterDays: src.freshnessSlaDays || 180,
                      });
                      const isUnavailable = src.status === 'unavailable';
                      const isStale = src.status === 'stale' || fresh.state === 'stale';
                      const badgeTone = isUnavailable
                        ? 'danger'
                        : isStale
                          ? 'warning'
                          : 'success';
                      const statusLabel = isUnavailable
                        ? 'Unavailable (use fallback)'
                        : isStale
                          ? `Stale — ${fresh.label}`
                          : `Active — ${fresh.label}`;
                      const safeUrl = safeOfficialUrl(src.url);
                      return (
                        <tr key={src.id}>
                          <td>
                            <strong>{src.title}</strong>
                            <br />
                            {safeUrl ? (
                              <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                                {safeUrl}
                              </a>
                            ) : (
                              <span>URL unavailable</span>
                            )}
                          </td>
                          <td>{src.jurisdiction}</td>
                          <td>{src.ownerRole}</td>
                          <td>{src.lastVerifiedAt}</td>
                          <td>
                            <span className={`esab-badge esab-badge--${badgeTone}`}>
                              {statusLabel}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {activeTab === 'privacy' && (
            <section aria-labelledby="esab-privacy-heading">
              <h2 id="esab-privacy-heading" className="esab-section-title">
                Evidence privacy guidance &amp; plain-language glossary
              </h2>

              <div className="esab-card">
                <h3>Evidence privacy rules</h3>
                <ul className="esab-step-list">
                  {EVIDENCE_PRIVACY_RULES.map((rule) => (
                    <li key={rule.id}>
                      <strong>{rule.heading}:</strong> {rule.guidance}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="esab-card">
                <h3>Plain-language glossary</h3>
                <dl className="esab-glossary">
                  {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
                    <div key={item.term} className="esab-glossary-item">
                      <dt>{item.term}</dt>
                      <dd>{item.definition}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="esab-card">
                <h3>Related Civic Help Setu directories</h3>
                <ul className="esab-step-list">
                  <li>
                    <Link to="/learn/district-emergency-shelter-directory">
                      District Emergency Shelter Accessibility, Pet Policy &amp; Facility Status Directory
                    </Link>
                  </li>
                  <li>
                    <Link to="/learn/disaster-shelter-accessibility-directory">
                      Disaster Shelter Accessibility, Capacity &amp; Essential-Service Directory
                    </Link>
                  </li>
                </ul>
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
