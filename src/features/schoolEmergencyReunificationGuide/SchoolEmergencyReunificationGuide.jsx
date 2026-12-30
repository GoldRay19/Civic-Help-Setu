import { useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  DATA_KIND_LABELS,
  DISTRICT_PROFILES,
  GUIDE_META,
  OFFICIAL_SOURCES,
  PLAIN_LANGUAGE_GLOSSARY,
  PREPAREDNESS_CHECKLISTS,
  PROCEDURES,
  RECORD_STATUS_META,
  SCOPE_LABELS,
  SOURCE_LIMITATIONS,
} from './catalog.js';
import {
  buildAuditSummary,
  buildPrintableChecklistText,
  evaluateFreshness,
  evaluateProcedureHealth,
  filterProcedures,
  sortProcedures,
} from './engine.js';
import { safeOfficialUrl } from './privacy.js';
import { loadChecklistState, saveChecklistState } from './storage.js';
import SourceReviewWorkflow from './SourceReviewWorkflow.jsx';
import './workspace.css';

const TABS = [
  { id: 'procedures', label: 'Procedures & Filters' },
  { id: 'checklists', label: 'Printable Checklists' },
  { id: 'sources', label: 'Official Sources' },
  { id: 'review', label: 'Source Review Workflow' },
  { id: 'glossary', label: 'Glossary & Limits' },
];

const DEFAULT_FILTERS = {
  query: '',
  stateId: 'all',
  districtId: 'all',
  scope: 'all',
  status: 'all',
  onlyConflicts: false,
  onlyStaleContacts: false,
  hideUnavailable: false,
};

function getStatusMeta(status) {
  switch (status) {
    case 'verified':
      return RECORD_STATUS_META.verified;
    case 'stale':
      return RECORD_STATUS_META.stale;
    case 'conflicting':
      return RECORD_STATUS_META.conflicting;
    case 'incomplete':
      return RECORD_STATUS_META.incomplete;
    case 'unavailable':
      return RECORD_STATUS_META.unavailable;
    case 'superseded':
      return RECORD_STATUS_META.superseded;
    default:
      return { label: 'Status not confirmed', tone: 'neutral' };
  }
}

function getScopeLabel(scope) {
  switch (scope) {
    case 'school':
      return SCOPE_LABELS.school;
    case 'district':
      return SCOPE_LABELS.district;
    case 'state':
      return SCOPE_LABELS.state;
    case 'national':
      return SCOPE_LABELS.national;
    default:
      return 'Scoped procedure';
  }
}

function getDataKindLabel(kind) {
  return kind === 'official_reference'
    ? DATA_KIND_LABELS.official_reference
    : DATA_KIND_LABELS.illustrative_demo;
}

export default function SchoolEmergencyReunificationGuide({
  initialProcedures = PROCEDURES,
  initialSources = OFFICIAL_SOURCES,
  referenceDate = GUIDE_META.referenceDate,
}) {
  const [activeTab, setActiveTab] = useState('procedures');
  const [guidanceMode, setGuidanceMode] = useState('preparation'); // preparation | live_incident
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sortBy, setSortBy] = useState('status_priority');
  const [feedMode, setFeedMode] = useState('ready'); // ready | loading | error
  const [retryCount, setRetryCount] = useState(0);
  const [checklistState, setChecklistState] = useState(() => loadChecklistState());
  const [copiedChecklistId, setCopiedChecklistId] = useState('');
  const [reviewProcedureId, setReviewProcedureId] = useState(
    initialProcedures[0]?.id || '',
  );
  const [selectedPrintProcedureId, setSelectedPrintProcedureId] = useState(
    initialProcedures[0]?.id || '',
  );

  const tabRefs = useRef([]);

  const sourceMap = useMemo(
    () => new Map(initialSources.map((src) => [src.id, src])),
    [initialSources],
  );
  const stateMap = useMemo(
    () => new Map(DISTRICT_PROFILES.map((s) => [s.id, s])),
    [],
  );

  const audit = useMemo(
    () => buildAuditSummary(initialProcedures, initialSources, referenceDate),
    [initialProcedures, initialSources, referenceDate],
  );

  const availableDistricts = useMemo(() => {
    if (filters.stateId === 'all') {
      return DISTRICT_PROFILES.flatMap((st) =>
        st.districts.map((d) => ({ ...d, stateName: st.name })),
      );
    }
    const chosen = stateMap.get(filters.stateId);
    return chosen ? chosen.districts.map((d) => ({ ...d, stateName: chosen.name })) : [];
  }, [filters.stateId, stateMap]);

  const filteredProcedures = useMemo(() => {
    const matched = filterProcedures(initialProcedures, filters, {
      sourceMap,
      conflictsById: audit.conflictsById,
      referenceDate,
    });
    return sortProcedures(matched, sortBy, {
      sourceMap,
      conflictsById: audit.conflictsById,
      referenceDate,
    });
  }, [initialProcedures, filters, sortBy, sourceMap, audit.conflictsById, referenceDate]);

  const selectedPrintProcedure = useMemo(
    () => initialProcedures.find((p) => p.id === selectedPrintProcedureId) || null,
    [initialProcedures, selectedPrintProcedureId],
  );

  function updateFilter(key, value) {
    setFilters((prev) => {
      if (key === 'stateId') {
        return { ...prev, stateId: value, districtId: 'all' };
      }
      return { ...prev, [key]: value };
    });
  }

  function resetFilters() {
    setFilters(DEFAULT_FILTERS);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    tabRefs.current[nextIndex]?.focus();
  }

  function toggleChecklistItem(itemId) {
    setChecklistState((prev) => {
      const next = { ...prev, [itemId]: !prev[itemId] };
      return saveChecklistState(next);
    });
  }

  function handleResetChecklists() {
    setChecklistState(saveChecklistState({}));
  }

  function handlePrint() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  async function handleCopyChecklist(checklist) {
    const text = buildPrintableChecklistText(checklist, selectedPrintProcedure, initialSources);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedChecklistId(checklist.id);
      } else {
        setCopiedChecklistId(`${checklist.id}-manual`);
      }
    } catch {
      setCopiedChecklistId(`${checklist.id}-manual`);
    }
  }

  function handleJumpToReview(procedureId) {
    setReviewProcedureId(procedureId);
    setActiveTab('review');
  }

  function handleRetryLoad() {
    setRetryCount((prev) => prev + 1);
    setFeedMode('ready');
  }

  const sachetUrl = safeOfficialUrl('https://sachet.ndma.gov.in/');
  const erssUrl = safeOfficialUrl('https://112.gov.in/');
  const ndmaPolicyUrl = safeOfficialUrl('https://www.ndma.gov.in/images/guidelines/School-Safety-Policy.pdf');

  return (
    <div className="serg-root">
      <div className="serg-container">
        <StandardPageHeader
          eyebrow="Education & Child Safety"
          badgeText="No student lookup"
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'School Emergency Reunification Guide' },
          ]}
          title="School Emergency Reunification & Guardian Procedure Guide"
          subtitle="School- and district-aware guidance to published emergency reunification procedures, guardian verification steps, child safeguarding expectations, printable checklists, and an education-authority source review workflow."
        />

        <div className="serg-callout serg-callout--info" role="note">
          <strong>Privacy safeguard:</strong> {GUIDE_META.disclaimer}
        </div>

        <div className="serg-mode-bar" role="region" aria-label="Guidance mode selector">
          <div>
            <strong>Viewing mode:</strong>{' '}
            {guidanceMode === 'live_incident'
              ? 'Live incident instructions (check active official alerts first)'
              : 'General preparation (before an emergency)'}
          </div>
          <div className="serg-mode-group">
            <button
              type="button"
              className={`serg-btn serg-btn--small${guidanceMode === 'preparation' ? ' serg-btn--primary' : ''}`}
              aria-pressed={guidanceMode === 'preparation'}
              onClick={() => setGuidanceMode('preparation')}
            >
              General preparation
            </button>
            <button
              type="button"
              className={`serg-btn serg-btn--small${guidanceMode === 'live_incident' ? ' serg-btn--primary' : ''}`}
              aria-pressed={guidanceMode === 'live_incident'}
              onClick={() => setGuidanceMode('live_incident')}
            >
              Live incident mode
            </button>
          </div>
        </div>

        {guidanceMode === 'live_incident' ? (
          <div className="serg-callout serg-callout--danger" role="alert">
            <strong>Active emergency reminder:</strong> {GUIDE_META.liveIncidentWarning}{' '}
            Official fallback portals:{' '}
            {sachetUrl && (
              <a href={sachetUrl} target="_blank" rel="noopener noreferrer">
                SACHET Official Alerts
              </a>
            )}
            {' · '}
            {erssUrl && (
              <a href={erssUrl} target="_blank" rel="noopener noreferrer">
                112 Emergency Response
              </a>
            )}
            .
          </div>
        ) : (
          <p className="serg-muted">
            General preparation reference date: <strong>{referenceDate}</strong> · Policy owner:{' '}
            {GUIDE_META.ownerRole}.
          </p>
        )}

        <div className="serg-summary-strip" aria-label="Procedure and source audit summary">
          <div className="serg-stat-card">
            <span className="serg-stat-value">{audit.totalProcedures}</span>
            <span className="serg-stat-label">Scoped procedure profiles</span>
          </div>
          <div className="serg-stat-card">
            <span className="serg-stat-value">{audit.conflictingCount}</span>
            <span className="serg-stat-label">Conflicting school/district</span>
          </div>
          <div className="serg-stat-card">
            <span className="serg-stat-value">{audit.staleContactCount}</span>
            <span className="serg-stat-label">Stale contacts (&gt;60d)</span>
          </div>
          <div className="serg-stat-card">
            <span className="serg-stat-value">{audit.unavailableSourceCount}</span>
            <span className="serg-stat-label">Unavailable sources</span>
          </div>
          <div className="serg-stat-card">
            <span className="serg-stat-value">{audit.staleSourceCount}</span>
            <span className="serg-stat-label">Stale references</span>
          </div>
        </div>

        <div className="serg-tablist" role="tablist" aria-label="Reunification guide sections">
          {TABS.map((tab, index) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`serg-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`serg-panel-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                className={`serg-tab${isSelected ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'procedures' && (
          <section
            id="serg-panel-procedures"
            role="tabpanel"
            aria-labelledby="serg-tab-procedures"
            className="serg-panel"
          >
            <div className="serg-filter-panel serg-no-print">
              <div className="serg-filter-grid">
                <div className="serg-field">
                  <label htmlFor="serg-search">Search procedures</label>
                  <input
                    id="serg-search"
                    type="search"
                    value={filters.query}
                    onChange={(e) => updateFilter('query', e.target.value)}
                    placeholder="e.g. Balasore, cyclone, lost ID, safeguarding"
                  />
                </div>
                <div className="serg-field">
                  <label htmlFor="serg-state">State</label>
                  <select
                    id="serg-state"
                    value={filters.stateId}
                    onChange={(e) => updateFilter('stateId', e.target.value)}
                  >
                    <option value="all">All states</option>
                    {DISTRICT_PROFILES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="serg-field">
                  <label htmlFor="serg-district">District</label>
                  <select
                    id="serg-district"
                    value={filters.districtId}
                    onChange={(e) => updateFilter('districtId', e.target.value)}
                  >
                    <option value="all">All districts</option>
                    {availableDistricts.map((dist) => (
                      <option key={dist.id} value={dist.id}>
                        {dist.name} ({dist.stateName})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="serg-field">
                  <label htmlFor="serg-scope">Procedure scope</label>
                  <select
                    id="serg-scope"
                    value={filters.scope}
                    onChange={(e) => updateFilter('scope', e.target.value)}
                  >
                    <option value="all">School &amp; District</option>
                    <option value="school">School level only</option>
                    <option value="district">District level only</option>
                  </select>
                </div>
                <div className="serg-field">
                  <label htmlFor="serg-status">Verification status</label>
                  <select
                    id="serg-status"
                    value={filters.status}
                    onChange={(e) => updateFilter('status', e.target.value)}
                  >
                    <option value="all">All statuses</option>
                    <option value="verified">Published &amp; current</option>
                    <option value="conflicting">Conflicting school vs district</option>
                    <option value="stale">Stale / overdue contact</option>
                    <option value="incomplete">Incomplete safeguarding</option>
                    <option value="unavailable">Source unavailable</option>
                  </select>
                </div>
                <div className="serg-field">
                  <label htmlFor="serg-sort">Sort by</label>
                  <select
                    id="serg-sort"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                  >
                    <option value="status_priority">Safety alerts &amp; conflicts first</option>
                    <option value="district_first">District frameworks first</option>
                    <option value="school_first">School notices first</option>
                    <option value="recently_verified">Most recently verified</option>
                  </select>
                </div>
              </div>

              <div className="serg-checkbox-group">
                <label className="serg-checkbox-row" htmlFor="serg-only-conflicts">
                  <input
                    id="serg-only-conflicts"
                    type="checkbox"
                    checked={filters.onlyConflicts}
                    onChange={(e) => updateFilter('onlyConflicts', e.target.checked)}
                  />
                  <span>Conflicts only</span>
                </label>
                <label className="serg-checkbox-row" htmlFor="serg-only-stale-contacts">
                  <input
                    id="serg-only-stale-contacts"
                    type="checkbox"
                    checked={filters.onlyStaleContacts}
                    onChange={(e) => updateFilter('onlyStaleContacts', e.target.checked)}
                  />
                  <span>Stale contacts (&gt;60 days) only</span>
                </label>
                <label className="serg-checkbox-row" htmlFor="serg-hide-unavailable">
                  <input
                    id="serg-hide-unavailable"
                    type="checkbox"
                    checked={filters.hideUnavailable}
                    onChange={(e) => updateFilter('hideUnavailable', e.target.checked)}
                  />
                  <span>Hide unavailable sources</span>
                </label>
              </div>
            </div>

            <div className="serg-toolbar-row serg-no-print">
              <span>
                Showing <strong>{filteredProcedures.length}</strong> of {initialProcedures.length}{' '}
                procedures
              </span>
              <div className="serg-mode-group">
                <button
                  type="button"
                  className="serg-btn serg-btn--small"
                  onClick={() => setFeedMode('loading')}
                >
                  Preview loading
                </button>
                <button
                  type="button"
                  className="serg-btn serg-btn--small"
                  onClick={() => setFeedMode('error')}
                >
                  Preview source error
                </button>
                {feedMode !== 'ready' && (
                  <button
                    type="button"
                    className="serg-btn serg-btn--small serg-btn--primary"
                    onClick={handleRetryLoad}
                  >
                    Restore records
                  </button>
                )}
              </div>
            </div>

            {feedMode === 'loading' && (
              <LoadingState
                title="Refreshing reunification procedure records"
                message="Checking source verification dates, contact freshness, and school-versus-district conflicts…"
              />
            )}

            {feedMode === 'error' && (
              <ErrorState
                title="Education-authority procedure feed unavailable"
                message="Could not refresh live reunification circulars right now. Never guess campus release gates or pickup times."
                errorCode="SOURCE_FEED_OFFLINE"
                retryLabel="Retry loading guide"
                retryCount={retryCount}
                onRetry={handleRetryLoad}
                fallbackContent={
                  <p className="serg-muted">
                    Use official fallback channels during emergencies:{' '}
                    {sachetUrl && (
                      <a href={sachetUrl} target="_blank" rel="noopener noreferrer">
                        SACHET
                      </a>
                    )}
                    {' · '}
                    {erssUrl && (
                      <a href={erssUrl} target="_blank" rel="noopener noreferrer">
                        112 India
                      </a>
                    )}
                    {' · '}
                    {ndmaPolicyUrl && (
                      <a href={ndmaPolicyUrl} target="_blank" rel="noopener noreferrer">
                        NDMA School Safety Policy (PDF)
                      </a>
                    )}
                  </p>
                }
              />
            )}

            {feedMode === 'ready' && filteredProcedures.length === 0 && (
              <EmptyState
                title="No reunification procedures match your filters"
                message="Try clearing search text or switching state, district, or status filters."
                actionLabel="Clear all filters"
                onAction={resetFilters}
                provenanceNote="This guide intentionally avoids inventing records for unlisted schools or districts."
              />
            )}

            {feedMode === 'ready' && filteredProcedures.length > 0 && (
              <ul className="serg-list">
                {filteredProcedures.map((proc) => {
                  const health = evaluateProcedureHealth(proc, {
                    sourceMap,
                    conflictsById: audit.conflictsById,
                    referenceDate,
                  });
                  const statusMeta = getStatusMeta(health.effectiveStatus);
                  const linkedSources = (proc.sourceIds || [])
                    .map((id) => sourceMap.get(id))
                    .filter(Boolean);

                  return (
                    <li key={proc.id} className="serg-card">
                      <div className="serg-card-head">
                        <h3>{proc.title}</h3>
                        <div className="serg-badges">
                          <span className={`serg-badge serg-badge--${statusMeta.tone}`}>
                            {statusMeta.label}
                          </span>
                          <span className="serg-badge serg-badge--neutral">
                            {getScopeLabel(proc.scope)}
                          </span>
                          <span className="serg-badge serg-badge--neutral">
                            {getDataKindLabel(proc.dataKind)}
                          </span>
                        </div>
                      </div>

                      <p className="serg-meta-line">
                        <span>
                          <strong>Jurisdiction:</strong> {proc.jurisdiction}
                        </span>
                        <span>
                          <strong>Authority role:</strong> {proc.authorityRole}
                        </span>
                        <span>
                          <strong>Last verified:</strong> {proc.lastVerifiedAt || 'Not recorded'}
                        </span>
                        <span>
                          <strong>Contact checked:</strong>{' '}
                          {proc.contactLastVerifiedAt || 'Not recorded'}
                        </span>
                      </p>

                      <p>{proc.summary}</p>

                      {health.hasConflict && (
                        <div className="serg-callout serg-callout--danger" role="note">
                          <strong>Procedure conflict detected:</strong>
                          <ul>
                            {health.conflicts.map((conflict) => (
                              <li key={`${conflict.otherId}-${conflict.field}`}>
                                {conflict.summary} (Related: {conflict.otherTitle})
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {health.isContactStale && (
                        <div className="serg-callout serg-callout--warning" role="note">
                          <strong>Stale contact channel:</strong> Contact verification is{' '}
                          {health.contactFreshness.ageDays} days old (last checked{' '}
                          {proc.contactLastVerifiedAt}; threshold {GUIDE_META.staleContactDays}{' '}
                          days). Do not rely on unverified desk numbers during an active incident.
                        </div>
                      )}

                      {health.staleSourceIds.length > 0 && (
                        <div className="serg-callout serg-callout--warning" role="note">
                          <strong>Stale linked source:</strong> One or more referenced circulars
                          exceeded the review window ({health.staleSourceIds.join(', ')}).
                        </div>
                      )}

                      {health.isUnavailable && (
                        <div className="serg-callout serg-callout--danger" role="note">
                          <strong>Unavailable source:</strong> The primary school or circular source
                          could not be verified or is withdrawn. Follow official district/national
                          fallbacks instead of guessed instructions.
                        </div>
                      )}

                      <div className="serg-detail-grid">
                        <div className="serg-detail-box">
                          <h4>Communication channels</h4>
                          {proc.communicationChannels?.length > 0 ? (
                            <ul>
                              {proc.communicationChannels.map((item) => (
                                <li key={item}>{item}</li>
                              ))}
                            </ul>
                          ) : (
                            <p className="serg-muted">Not published.</p>
                          )}
                        </div>
                        <div className="serg-detail-box">
                          <h4>Guardian verification steps</h4>
                          {proc.guardianVerificationSteps?.length > 0 ? (
                            <ul>
                              {proc.guardianVerificationSteps.map((item) => (
                                <li key={item}>{item}</li>
                              ))}
                            </ul>
                          ) : (
                            <p className="serg-muted">
                              Not published — confirm directly with the school office.
                            </p>
                          )}
                        </div>
                        <div className="serg-detail-box">
                          <h4>Child safeguarding expectations</h4>
                          {proc.childSafeguarding?.length > 0 ? (
                            <ul>
                              {proc.childSafeguarding.map((item) => (
                                <li key={item}>{item}</li>
                              ))}
                            </ul>
                          ) : (
                            <p className="serg-muted">
                              Not published — verify two-staff release and CWC/1098 escalation
                              arrangements locally.
                            </p>
                          )}
                        </div>
                      </div>

                      {proc.uncertaintyNote && (
                        <p className="serg-hint">
                          <strong>Uncertainty &amp; limits:</strong> {proc.uncertaintyNote}
                        </p>
                      )}

                      <div className="serg-source-line">
                        <strong>Sources:</strong>{' '}
                        {linkedSources.map((src, idx) => {
                          const href = safeOfficialUrl(src.url);
                          return (
                            <span key={src.id}>
                              {idx > 0 ? ' · ' : ''}
                              {href ? (
                                <a href={href} target="_blank" rel="noopener noreferrer">
                                  {src.title}
                                </a>
                              ) : (
                                src.title
                              )}{' '}
                              ({src.jurisdiction}, verified {src.lastVerifiedAt}
                              {src.availability === 'unavailable' ? ', unavailable' : ''})
                            </span>
                          );
                        })}
                      </div>

                      <div className="serg-actions-row serg-no-print">
                        <button
                          type="button"
                          className="serg-btn serg-btn--small"
                          onClick={() => handleJumpToReview(proc.id)}
                        >
                          Flag in source review workflow
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {activeTab === 'checklists' && (
          <section
            id="serg-panel-checklists"
            role="tabpanel"
            aria-labelledby="serg-tab-checklists"
            className="serg-panel"
          >
            <h2 className="serg-section-title">Printable Preparedness Checklists</h2>
            <p className="serg-lead">
              Low-bandwidth checklists formatted for black-and-white home or school noticeboard
              printing. Only tick marks are stored locally — zero names, IDs, or phone numbers.
            </p>

            <div className="serg-toolbar-row serg-no-print">
              <div className="serg-field">
                <label htmlFor="serg-print-scope">Attach jurisdiction reference for printout</label>
                <select
                  id="serg-print-scope"
                  value={selectedPrintProcedureId}
                  onChange={(e) => setSelectedPrintProcedureId(e.target.value)}
                >
                  {initialProcedures.map((proc) => (
                    <option key={proc.id} value={proc.id}>
                      {proc.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="serg-actions-row">
                <button
                  type="button"
                  className="serg-btn serg-btn--primary"
                  onClick={handlePrint}
                >
                  Print checklists
                </button>
                <button
                  type="button"
                  className="serg-btn"
                  onClick={handleResetChecklists}
                >
                  Reset tick marks
                </button>
              </div>
            </div>

            {selectedPrintProcedure && (
              <p className="serg-hint">
                Attached print scope: <strong>{selectedPrintProcedure.jurisdiction}</strong> ·
                Last verified: {selectedPrintProcedure.lastVerifiedAt || 'Not recorded'}.
              </p>
            )}

            <div className="serg-list">
              {PREPAREDNESS_CHECKLISTS.map((checklist) => {
                const doneCount = checklist.items.filter((item) =>
                  Boolean(checklistState[item.id]),
                ).length;
                return (
                  <article key={checklist.id} className="serg-card">
                    <div className="serg-card-head">
                      <h3>{checklist.title}</h3>
                      <div className="serg-badges">
                        <span
                          className={`serg-badge ${
                            checklist.phase === 'live_incident_protocol'
                              ? 'serg-badge--danger'
                              : 'serg-badge--success'
                          }`}
                        >
                          {checklist.phase === 'live_incident_protocol'
                            ? 'Live incident instructions'
                            : 'General preparation'}
                        </span>
                        <span className="serg-badge serg-badge--neutral">
                          {doneCount}/{checklist.items.length} checked
                        </span>
                      </div>
                    </div>
                    <p className="serg-muted">{checklist.subtitle}</p>
                    <div>
                      {checklist.items.map((item) => (
                        <label
                          key={item.id}
                          className="serg-checkbox-row"
                          htmlFor={`serg-chk-${item.id}`}
                        >
                          <input
                            id={`serg-chk-${item.id}`}
                            type="checkbox"
                            checked={Boolean(checklistState[item.id])}
                            onChange={() => toggleChecklistItem(item.id)}
                          />
                          <span>{item.text}</span>
                        </label>
                      ))}
                    </div>
                    <div className="serg-paper-line">{checklist.paperPrompt}</div>
                    <div className="serg-actions-row serg-no-print">
                      <button
                        type="button"
                        className="serg-btn serg-btn--small"
                        onClick={() => handleCopyChecklist(checklist)}
                      >
                        Copy plain-text checklist
                      </button>
                      {copiedChecklistId === checklist.id && (
                        <span className="serg-hint" role="status">
                          Plain-text checklist copied.
                        </span>
                      )}
                      {copiedChecklistId === `${checklist.id}-manual` && (
                        <span className="serg-hint" role="status">
                          Clipboard unavailable — use Print checklists instead.
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {activeTab === 'sources' && (
          <section
            id="serg-panel-sources"
            role="tabpanel"
            aria-labelledby="serg-tab-sources"
            className="serg-panel"
          >
            <h2 className="serg-section-title">Official Sources &amp; Freshness Ledger</h2>
            <p className="serg-lead">
              Every authoritative claim links to its official portal with jurisdiction, owner,
              availability, and last-verified date. Archived and unreachable entries are marked
              explicitly for review.
            </p>
            <div className="serg-table-wrap">
              <table className="serg-table">
                <thead>
                  <tr>
                    <th scope="col">Source &amp; URL</th>
                    <th scope="col">Jurisdiction</th>
                    <th scope="col">Last Verified</th>
                    <th scope="col">Freshness / Availability</th>
                    <th scope="col">Kind</th>
                  </tr>
                </thead>
                <tbody>
                  {initialSources.map((src) => {
                    const fresh = evaluateFreshness(
                      src.lastVerifiedAt,
                      referenceDate,
                      src.reviewCadenceDays || GUIDE_META.staleFrameworkDays,
                    );
                    const href = safeOfficialUrl(src.url);
                    return (
                      <tr key={src.id}>
                        <td>
                          <strong>{src.title}</strong>
                          <br />
                          {href ? (
                            <a href={href} target="_blank" rel="noopener noreferrer">
                              {href}
                            </a>
                          ) : (
                            <span className="serg-muted">No valid URL</span>
                          )}
                          <br />
                          <span className="serg-muted">{src.note}</span>
                        </td>
                        <td>{src.jurisdiction}</td>
                        <td>{src.lastVerifiedAt}</td>
                        <td>
                          {src.availability === 'unavailable' ? (
                            <span className="serg-badge serg-badge--danger">Unavailable</span>
                          ) : fresh.isStale ? (
                            <span className="serg-badge serg-badge--warning">
                              Stale ({fresh.ageDays}d)
                            </span>
                          ) : (
                            <span className="serg-badge serg-badge--success">
                              Current ({fresh.ageDays ?? 0}d)
                            </span>
                          )}
                        </td>
                        <td>{getDataKindLabel(src.dataKind)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'review' && (
          <div
            id="serg-panel-review"
            role="tabpanel"
            aria-labelledby="serg-tab-review"
          >
            <SourceReviewWorkflow
              key={reviewProcedureId || 'default'}
              procedures={initialProcedures}
              sources={initialSources}
              selectedProcedureId={reviewProcedureId}
            />
          </div>
        )}

        {activeTab === 'glossary' && (
          <section
            id="serg-panel-glossary"
            role="tabpanel"
            aria-labelledby="serg-tab-glossary"
            className="serg-panel"
          >
            <h2 className="serg-section-title">Plain-Language Glossary &amp; Scope Limits</h2>
            <dl className="serg-card serg-glossary-list">
              {PLAIN_LANGUAGE_GLOSSARY.map((entry) => (
                <div key={entry.term}>
                  <dt>{entry.term}</dt>
                  <dd>{entry.definition}</dd>
                </div>
              ))}
            </dl>
            <div className="serg-callout serg-callout--warning">
              <strong>Key limitations &amp; uncertainty:</strong>
              <ul className="serg-link-list">
                {SOURCE_LIMITATIONS.map((lim) => (
                  <li key={lim}>{lim}</li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
