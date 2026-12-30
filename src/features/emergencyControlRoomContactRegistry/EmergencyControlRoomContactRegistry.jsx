import { useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  CONTACT_STATUS_META,
  DATA_KIND_LABELS,
  FALLBACK_CHANNELS,
  INITIAL_CONTACTS,
  OFFICE_LEVEL_LABELS,
  OFFICIAL_SOURCES,
  PLAIN_LANGUAGE_GLOSSARY,
  REGISTRY_META,
} from './catalog.js';
import {
  applyLocalReviewAction,
  buildDatasetAudit,
  buildWithdrawalPlan,
  evaluateFreshness,
  filterContacts,
  sortContacts,
} from './engine.js';
import { safeOfficialDialHref, safeOfficialUrl } from './privacy.js';
import ReviewerWorkflow from './ReviewerWorkflow.jsx';
import './workspace.css';

const TABS = [
  { id: 'registry', label: 'Registry & Filters' },
  { id: 'monitoring', label: 'Change & Duplicate Monitor' },
  { id: 'reviewer', label: 'Reviewer Workflow' },
  { id: 'sources', label: 'Official Sources' },
  { id: 'glossary', label: 'Glossary & Policy' },
];

const DEFAULT_FILTERS = {
  query: '',
  officeLevel: 'all',
  stateId: 'all',
  status: 'all',
  dataKind: 'all',
  freshness: 'all',
  channel: 'all',
  hideObsolete: false,
  unavailableOnly: false,
};

function EmergencyFallbackBanner() {
  return (
    <section
      className="ecrr-fallback-panel"
      aria-label="Recognised official emergency channels"
    >
      <h2 className="ecrr-fallback-panel__title">
        Recognised Official Emergency Fallback Channels
      </h2>
      <p className="ecrr-fallback-panel__note">
        If a local contact below is stale, withdrawn, conflicting, or its source
        is unavailable, use these recognised public channels directly.{' '}
        <strong>Do not test-call emergency numbers.</strong> Civic Help Setu
        cannot dispatch help or confirm live line uptime.
      </p>
      <div className="ecrr-fallback-grid">
        {FALLBACK_CHANNELS.map((ch) => {
          const dialHref = safeOfficialDialHref(ch.number, {
            allowDial: ch.allowDial,
          });
          const portalUrl = safeOfficialUrl(ch.url);
          return (
            <div key={ch.id} className="ecrr-fallback-card">
              {dialHref ? (
                <a className="ecrr-fallback-number" href={dialHref}>
                  {ch.number}
                </a>
              ) : (
                <span className="ecrr-fallback-number">{ch.number}</span>
              )}
              <strong style={{ fontSize: '0.88rem' }}>{ch.label}</strong>
              <span className="ecrr-channel-box__note">{ch.detail}</span>
              <span className="ecrr-channel-box__note">{ch.note}</span>
              {portalUrl && (
                <a
                  href={portalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ fontSize: '0.8rem', marginTop: '0.15rem' }}
                >
                  Official portal
                </a>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function EmergencyControlRoomContactRegistry({
  initialContacts = INITIAL_CONTACTS,
  initialSources = OFFICIAL_SOURCES,
  referenceDate = REGISTRY_META.referenceDate,
  initialStateMode = 'ready',
}) {
  const [contacts, setContacts] = useState(initialContacts);
  const [activeTab, setActiveTab] = useState('registry');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sortBy, setSortBy] = useState('priority');
  const [stateMode, setStateMode] = useState(initialStateMode); // ready | loading | error | unavailable
  const [retryCount, setRetryCount] = useState(0);
  const [preselectedContactId, setPreselectedContactId] = useState(
    initialContacts[0]?.id || '',
  );
  const [preselectedAction, setPreselectedAction] = useState('confirm_unchanged');
  const [withdrawalPlanId, setWithdrawalPlanId] = useState('');
  const tabRefs = useRef([]);

  const sourceMap = useMemo(
    () => new Map(initialSources.map((s) => [s.id, s])),
    [initialSources],
  );
  const contactMap = useMemo(
    () => new Map(contacts.map((c) => [c.id, c])),
    [contacts],
  );

  const stateOptions = useMemo(() => {
    const map = new Map();
    for (const c of contacts) {
      if (c.stateId && !map.has(c.stateId)) {
        map.set(c.stateId, c.stateName || c.stateId);
      }
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [contacts]);

  const audit = useMemo(
    () => buildDatasetAudit(contacts, initialSources, referenceDate),
    [contacts, initialSources, referenceDate],
  );

  const filteredContacts = useMemo(() => {
    const matched = filterContacts(contacts, filters, {
      sources: initialSources,
      referenceDate,
    });
    return sortContacts(matched, sortBy, { referenceDate });
  }, [contacts, filters, sortBy, initialSources, referenceDate]);

  const unavailableSources = useMemo(
    () => initialSources.filter((s) => s.sourceStatus === 'unavailable'),
    [initialSources],
  );

  const activeWithdrawalPlan = useMemo(() => {
    if (!withdrawalPlanId) return null;
    const rec = contactMap.get(withdrawalPlanId);
    if (!rec) return null;
    const replacement = rec.supersededById
      ? contactMap.get(rec.supersededById)
      : null;
    return buildWithdrawalPlan(rec, replacement, { date: referenceDate });
  }, [withdrawalPlanId, contactMap, referenceDate]);

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleQueueReview(contactId, action = 'confirm_unchanged') {
    setPreselectedContactId(contactId);
    setPreselectedAction(action);
    setActiveTab('reviewer');
  }

  function handleApplyLocalReview(reviewEntry) {
    setContacts((prev) =>
      applyLocalReviewAction(prev, reviewEntry, referenceDate),
    );
  }

  function handleResetFilters() {
    setFilters(DEFAULT_FILTERS);
  }

  function handleRetry() {
    setRetryCount((c) => c + 1);
    setStateMode('ready');
  }

  return (
    <main className="ecrr-root">
      <div className="ecrr-container">
        <StandardPageHeader
          eyebrow="Civic Emergency Directory Governance"
          badgeText={`Reference date: ${referenceDate}`}
          badgeType="neutral"
          title="Emergency Control Room Contact Registry"
          subtitle="Maintain source-linked district and state control-room contacts across phone, SMS, web, and accessible channels. Monitor changed numbers, catch duplicate offices, and withdraw obsolete contacts quickly without test-calling or exposing staff details."
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency Control Room Contact Registry' },
          ]}
          align="left"
          maxWidth="840px"
          style={{ marginBottom: '1rem' }}
        />

        <EmergencyFallbackBanner />

        <div className="ecrr-callout" role="note">
          <strong>Scope &amp; privacy notice:</strong> {REGISTRY_META.disclaimer}{' '}
          Personal staff names, private mobiles, and officer rosters are
          intentionally excluded. Official reference entries link directly to
          verified institutional portals; synthetic <code>DEMO-*</code> entries
          have dialing disabled.
        </div>

        {audit.staleCount > 0 && stateMode === 'ready' && (
          <div className="ecrr-callout ecrr-callout--warning" role="status">
            <strong>Stale-data warning:</strong> {audit.staleCount} record(s)
            are past the {REGISTRY_META.contactStaleAfterDays}-day verification
            window as of {referenceDate}. Confirm directly on the official
            source portal before relying on them.
          </div>
        )}

        <section
          className="ecrr-summary-strip"
          aria-label="Registry validation summary"
        >
          <div className="ecrr-stat-card">
            <span className="ecrr-stat-value">{audit.totalContacts}</span>
            <span className="ecrr-stat-label">Total records</span>
          </div>
          <div className="ecrr-stat-card">
            <span className="ecrr-stat-value">{audit.verifiedCount}</span>
            <span className="ecrr-stat-label">Verified &amp; current</span>
          </div>
          <div className="ecrr-stat-card">
            <span className="ecrr-stat-value">{audit.staleCount}</span>
            <span className="ecrr-stat-label">Stale records</span>
          </div>
          <div className="ecrr-stat-card">
            <span className="ecrr-stat-value">{audit.changedAlerts.length}</span>
            <span className="ecrr-stat-label">Changed-number alerts</span>
          </div>
          <div className="ecrr-stat-card">
            <span className="ecrr-stat-value">
              {audit.duplicateGroups.length}
            </span>
            <span className="ecrr-stat-label">Duplicate office groups</span>
          </div>
          <div className="ecrr-stat-card">
            <span className="ecrr-stat-value">
              {audit.supersededCount + audit.withdrawnCount}
            </span>
            <span className="ecrr-stat-label">Superseded / withdrawn</span>
          </div>
          <div className="ecrr-stat-card">
            <span className="ecrr-stat-value">
              {audit.unavailableSourcesCount}
            </span>
            <span className="ecrr-stat-label">Unavailable sources</span>
          </div>
        </section>

        <div
          className="ecrr-state-switcher"
          role="group"
          aria-label="Preview UI reliability states"
        >
          <span>Inspect state:</span>
          {[
            ['ready', 'Live view'],
            ['loading', 'Loading'],
            ['unavailable', 'Source unavailable'],
            ['error', 'Error'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`ecrr-btn ecrr-btn--secondary ecrr-btn--sm${stateMode === key ? ' is-active' : ''}`}
              aria-pressed={stateMode === key}
              onClick={() => setStateMode(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {stateMode === 'loading' && (
          <LoadingState
            title="Loading control-room contact registry"
            message="Checking cached official source records and running duplicate-office validation..."
          />
        )}

        {stateMode === 'error' && (
          <ErrorState
            title="Unable to refresh emergency control-room registry"
            errorCode="ERR_SOURCE_REFRESH"
            message="Official contact feeds could not be refreshed right now. Rely on the recognised emergency fallback channels above (112, 1070, 1077, 108, 101)."
            onRetry={handleRetry}
            retryCount={retryCount}
            retryLabel="Return to cached registry"
          />
        )}

        {stateMode === 'unavailable' && (
          <div className="ecrr-callout ecrr-callout--danger" role="alert">
            <h2 className="ecrr-section-title" style={{ color: 'inherit' }}>
              Official source feed currently unavailable
            </h2>
            <p style={{ margin: '0.25rem 0 0.65rem' }}>
              {unavailableSources.length > 0
                ? `${unavailableSources.length} source(s) could not be reached during the last verification check. Affected contacts must not be treated as current.`
                : 'Upstream official notice feeds are temporarily unavailable.'}{' '}
              Use 112, 1070, or 1077 from the fallback panel above.
            </p>
            {unavailableSources.map((src) => (
              <p key={src.id} style={{ margin: '0.25rem 0', fontSize: '0.88rem' }}>
                <strong>{src.title}</strong> ({src.jurisdiction}) — Last
                verified {src.lastVerifiedAt}
              </p>
            ))}
            <div className="ecrr-actions">
              <button
                type="button"
                className="ecrr-btn ecrr-btn--secondary ecrr-btn--sm"
                onClick={() => {
                  setFilters({ ...DEFAULT_FILTERS, unavailableOnly: true });
                  setStateMode('ready');
                  setActiveTab('registry');
                }}
              >
                Show affected records
              </button>
              <button
                type="button"
                className="ecrr-btn ecrr-btn--sm"
                onClick={handleRetry}
              >
                Return to registry view
              </button>
            </div>
          </div>
        )}

        {stateMode === 'ready' && (
          <>
            <div
              className="ecrr-tablist"
              role="tablist"
              aria-label="Control-room registry sections"
            >
              {TABS.map((tab, index) => (
                <button
                  key={tab.id}
                  id={`ecrr-tab-${tab.id}`}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  aria-controls={`ecrr-panel-${tab.id}`}
                  tabIndex={activeTab === tab.id ? 0 : -1}
                  className={`ecrr-tab${activeTab === tab.id ? ' is-active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === 'registry' && (
              <section
                id="ecrr-panel-registry"
                role="tabpanel"
                aria-labelledby="ecrr-tab-registry"
              >
                <div className="ecrr-filter-panel">
                  <div className="ecrr-filter-grid">
                    <div className="ecrr-field">
                      <label htmlFor="ecrr-search">
                        Search office, jurisdiction, or channel
                      </label>
                      <input
                        id="ecrr-search"
                        type="search"
                        value={filters.query}
                        onChange={(e) =>
                          setFilters((f) => ({ ...f, query: e.target.value }))
                        }
                        placeholder="e.g., Odisha, 112, Alpha, DEOC"
                      />
                    </div>

                    <div className="ecrr-field">
                      <label htmlFor="ecrr-level">Office level</label>
                      <select
                        id="ecrr-level"
                        value={filters.officeLevel}
                        onChange={(e) =>
                          setFilters((f) => ({
                            ...f,
                            officeLevel: e.target.value,
                          }))
                        }
                      >
                        <option value="all">All levels</option>
                        {Object.entries(OFFICE_LEVEL_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="ecrr-field">
                      <label htmlFor="ecrr-state">State / scope</label>
                      <select
                        id="ecrr-state"
                        value={filters.stateId}
                        onChange={(e) =>
                          setFilters((f) => ({ ...f, stateId: e.target.value }))
                        }
                      >
                        <option value="all">All states &amp; demo scopes</option>
                        {stateOptions.map(([id, label]) => (
                          <option key={id} value={id}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="ecrr-field">
                      <label htmlFor="ecrr-status">Validation status</label>
                      <select
                        id="ecrr-status"
                        value={filters.status}
                        onChange={(e) =>
                          setFilters((f) => ({ ...f, status: e.target.value }))
                        }
                      >
                        <option value="all">All statuses</option>
                        {Object.entries(CONTACT_STATUS_META).map(([k, m]) => (
                          <option key={k} value={k}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="ecrr-field">
                      <label htmlFor="ecrr-freshness">Verification freshness</label>
                      <select
                        id="ecrr-freshness"
                        value={filters.freshness}
                        onChange={(e) =>
                          setFilters((f) => ({
                            ...f,
                            freshness: e.target.value,
                          }))
                        }
                      >
                        <option value="all">Any freshness</option>
                        <option value="fresh">Current (≤30 days)</option>
                        <option value="aging">Aging (31–90 days)</option>
                        <option value="stale">Stale (&gt;90 days)</option>
                        <option value="missing">Missing date</option>
                      </select>
                    </div>

                    <div className="ecrr-field">
                      <label htmlFor="ecrr-channel">Published channel</label>
                      <select
                        id="ecrr-channel"
                        value={filters.channel}
                        onChange={(e) =>
                          setFilters((f) => ({ ...f, channel: e.target.value }))
                        }
                      >
                        <option value="all">Any channel</option>
                        <option value="phone">Phone</option>
                        <option value="sms">SMS</option>
                        <option value="web">Web portal</option>
                        <option value="accessible">Accessible alternative</option>
                      </select>
                    </div>

                    <div className="ecrr-field">
                      <label htmlFor="ecrr-data-kind">Data provenance</label>
                      <select
                        id="ecrr-data-kind"
                        value={filters.dataKind}
                        onChange={(e) =>
                          setFilters((f) => ({ ...f, dataKind: e.target.value }))
                        }
                      >
                        <option value="all">Official &amp; illustrative demo</option>
                        {Object.entries(DATA_KIND_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="ecrr-field">
                      <label htmlFor="ecrr-sort">Sort order</label>
                      <select
                        id="ecrr-sort"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                      >
                        <option value="priority">Risk &amp; review priority</option>
                        <option value="oldest_verified">Oldest verified first</option>
                        <option value="newest_verified">Newest verified first</option>
                        <option value="jurisdiction">Jurisdiction</option>
                        <option value="name">Office name</option>
                      </select>
                    </div>
                  </div>

                  <div className="ecrr-checkbox-row">
                    <label className="ecrr-checkbox-label">
                      <input
                        type="checkbox"
                        checked={filters.hideObsolete}
                        onChange={(e) =>
                          setFilters((f) => ({
                            ...f,
                            hideObsolete: e.target.checked,
                          }))
                        }
                      />
                      <span>Hide superseded &amp; withdrawn entries</span>
                    </label>
                    <label className="ecrr-checkbox-label">
                      <input
                        type="checkbox"
                        checked={filters.unavailableOnly}
                        onChange={(e) =>
                          setFilters((f) => ({
                            ...f,
                            unavailableOnly: e.target.checked,
                          }))
                        }
                      />
                      <span>Show unavailable-source entries only</span>
                    </label>
                    <button
                      type="button"
                      className="ecrr-btn ecrr-btn--secondary ecrr-btn--sm"
                      onClick={handleResetFilters}
                    >
                      Clear filters
                    </button>
                  </div>
                </div>

                {activeWithdrawalPlan && (
                  <div
                    className="ecrr-callout ecrr-callout--warning"
                    role="region"
                    aria-label="Withdrawal action plan"
                  >
                    <h3 className="ecrr-card__title">
                      Withdrawal Plan: {activeWithdrawalPlan.officeName}
                    </h3>
                    <p style={{ margin: '0.3rem 0' }}>
                      Target status:{' '}
                      <strong>{activeWithdrawalPlan.nextStatus}</strong>
                      {activeWithdrawalPlan.supersededById
                        ? ` (replacement: ${activeWithdrawalPlan.supersededById})`
                        : ' (no replacement record — use 112 / 1070 / 1077)'}
                    </p>
                    <ul className="ecrr-history-list">
                      {activeWithdrawalPlan.checklist.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                    <div className="ecrr-actions">
                      <button
                        type="button"
                        className="ecrr-btn ecrr-btn--danger ecrr-btn--sm"
                        onClick={() =>
                          handleQueueReview(
                            activeWithdrawalPlan.recordId,
                            activeWithdrawalPlan.supersededById
                              ? 'mark_superseded'
                              : 'withdraw_obsolete',
                          )
                        }
                      >
                        Open in Reviewer Workflow
                      </button>
                      <button
                        type="button"
                        className="ecrr-btn ecrr-btn--secondary ecrr-btn--sm"
                        onClick={() => setWithdrawalPlanId('')}
                      >
                        Close plan
                      </button>
                    </div>
                  </div>
                )}

                <p className="ecrr-subtext" role="status" aria-live="polite">
                  Showing {filteredContacts.length} of {contacts.length} records.
                </p>

                {filteredContacts.length === 0 ? (
                  <EmptyState
                    title="No matching control-room contacts"
                    message="Try clearing search text or broadening your jurisdiction, status, or freshness filters. For immediate emergencies, use 112, 1070, or 1077 above."
                    actionLabel="Clear all filters"
                    onAction={handleResetFilters}
                    provenanceNote="Empty filter results do not mean an emergency service is unavailable."
                  />
                ) : (
                  <div className="ecrr-card-list">
                    {filteredContacts.map((rec) => {
                      const statusMeta =
                        CONTACT_STATUS_META[rec.status] ||
                        CONTACT_STATUS_META.pending_review;
                      const freshness = evaluateFreshness(
                        rec.lastVerifiedAt,
                        referenceDate,
                      );
                      const isObsolete =
                        rec.status === 'superseded' ||
                        rec.status === 'withdrawn';
                      const primarySource = sourceMap.get(rec.sourceIds?.[0]);
                      const primarySourceUrl = safeOfficialUrl(
                        primarySource?.url || '',
                      );
                      const replacement = rec.supersededById
                        ? contactMap.get(rec.supersededById)
                        : null;

                      return (
                        <article
                          key={rec.id}
                          className={`ecrr-card${isObsolete ? ' ecrr-card--obsolete' : ''}`}
                        >
                          <div className="ecrr-card__header">
                            <div>
                              <h3 className="ecrr-card__title">
                                {rec.officeName}
                              </h3>
                              <p className="ecrr-card__meta">
                                {OFFICE_LEVEL_LABELS[rec.officeLevel]} ·{' '}
                                {rec.jurisdiction} · ID: <code>{rec.id}</code> ·
                                Office key: <code>{rec.officeKey}</code>
                              </p>
                            </div>
                            <div className="ecrr-badges">
                              <span
                                className={`ecrr-badge ecrr-badge--${statusMeta.tone}`}
                              >
                                {statusMeta.label}
                              </span>
                              <span
                                className={`ecrr-badge ecrr-badge--${
                                  freshness.level === 'fresh'
                                    ? 'success'
                                    : freshness.level === 'aging'
                                      ? 'warning'
                                      : 'danger'
                                }`}
                              >
                                {freshness.label}
                              </span>
                              <span className="ecrr-badge ecrr-badge--muted">
                                {DATA_KIND_LABELS[rec.dataKind]}
                              </span>
                            </div>
                          </div>

                          <div className="ecrr-channel-grid">
                            {[
                              ['phone', 'Phone'],
                              ['sms', 'SMS'],
                              ['web', 'Web'],
                              ['accessible', 'Accessible alternative'],
                            ].map(([key, label]) => {
                              const ch = rec.channels?.[key] || {};
                              const dialHref =
                                key === 'phone' && !isObsolete
                                  ? safeOfficialDialHref(ch.value, {
                                      allowDial: Boolean(ch.allowDial),
                                    })
                                  : '';
                              const chUrl = safeOfficialUrl(ch.url || '');
                              return (
                                <div key={key} className="ecrr-channel-box">
                                  <div className="ecrr-channel-box__label">
                                    {label} ({ch.status || 'not_published'})
                                  </div>
                                  <div className="ecrr-channel-box__value">
                                    {dialHref ? (
                                      <a href={dialHref}>{ch.value}</a>
                                    ) : chUrl ? (
                                      <a
                                        href={chUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                      >
                                        {ch.value}
                                      </a>
                                    ) : (
                                      ch.value || 'Not published'
                                    )}
                                  </div>
                                  <p className="ecrr-channel-box__note">
                                    {ch.notes}
                                  </p>
                                </div>
                              );
                            })}
                          </div>

                          <p className="ecrr-card__meta">
                            Last verified:{' '}
                            <strong>{rec.lastVerifiedAt || 'Missing'}</strong> ·
                            Verified by role: {rec.verifiedByRole || 'Unassigned'}
                            {primarySource && (
                              <>
                                {' '}
                                · Source:{' '}
                                {primarySourceUrl ? (
                                  <a
                                    href={primarySourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    {primarySource.title}
                                  </a>
                                ) : (
                                  primarySource.title
                                )}
                                {primarySource.sourceStatus === 'unavailable' &&
                                  ' (Unavailable)'}
                              </>
                            )}
                          </p>

                          {replacement && (
                            <p
                              className="ecrr-callout ecrr-callout--warning"
                              style={{ margin: '0.5rem 0' }}
                            >
                              <strong>Superseded by:</strong>{' '}
                              {replacement.officeName} ({replacement.id}). Do
                              not distribute the legacy number.
                            </p>
                          )}

                          {rec.withdrawnAt && !replacement && (
                            <p
                              className="ecrr-callout ecrr-callout--danger"
                              style={{ margin: '0.5rem 0' }}
                            >
                              <strong>Withdrawn on {rec.withdrawnAt}:</strong>{' '}
                              {rec.supersededReason ||
                                'No active replacement; use 112 / 1070 / 1077.'}
                            </p>
                          )}

                          <p className="ecrr-channel-box__note" style={{ marginTop: '0.45rem' }}>
                            <strong>Uncertainty / scope note:</strong>{' '}
                            {rec.uncertaintyNote}
                          </p>

                          {Array.isArray(rec.changeLog) &&
                            rec.changeLog.length > 0 && (
                              <details style={{ marginTop: '0.55rem' }}>
                                <summary style={{ cursor: 'pointer', fontSize: '0.88rem', fontWeight: 600 }}>
                                  Change history ({rec.changeLog.length})
                                </summary>
                                <ul className="ecrr-history-list">
                                  {rec.changeLog.map((entry) => (
                                    <li key={entry.changeId || `${entry.date}-${entry.field}`}>
                                      <strong>{entry.date}</strong> [{entry.field}]:{' '}
                                      {entry.previousValue} → {entry.newValue} —{' '}
                                      {entry.summary} ({entry.status})
                                    </li>
                                  ))}
                                </ul>
                              </details>
                            )}

                          <div className="ecrr-actions">
                            <button
                              type="button"
                              className="ecrr-btn ecrr-btn--secondary ecrr-btn--sm"
                              onClick={() =>
                                handleQueueReview(rec.id, 'confirm_unchanged')
                              }
                            >
                              Queue review
                            </button>
                            {!isObsolete && (
                              <button
                                type="button"
                                className="ecrr-btn ecrr-btn--danger ecrr-btn--sm"
                                onClick={() => setWithdrawalPlanId(rec.id)}
                              >
                                Withdrawal plan
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'monitoring' && (
              <section
                id="ecrr-panel-monitoring"
                role="tabpanel"
                aria-labelledby="ecrr-tab-monitoring"
              >
                <h2 className="ecrr-section-title">
                  Changed Numbers &amp; Duplicate Office Detection
                </h2>
                <p className="ecrr-subtext">
                  Automated checks scan change histories for modified channels
                  and inspect active entries for duplicate office keys,
                  normalized name collisions, or shared active phone tokens.
                  Intentional superseded replacement chains are excluded from
                  duplicate alerts.
                </p>

                <h3 className="ecrr-card__title" style={{ marginBottom: '0.5rem' }}>
                  Changed-number alerts ({audit.changedAlerts.length})
                </h3>
                {audit.changedAlerts.length === 0 ? (
                  <div className="ecrr-card" style={{ marginBottom: '1rem' }}>
                    <p className="ecrr-subtext" style={{ marginBottom: 0 }}>
                      No changed phone, SMS, web, or accessible channel alerts
                      detected.
                    </p>
                  </div>
                ) : (
                  <div className="ecrr-card-list" style={{ marginBottom: '1.25rem' }}>
                    {audit.changedAlerts.map((alert) => (
                      <article key={alert.id} className="ecrr-card">
                        <div className="ecrr-card__header">
                          <div>
                            <h4 className="ecrr-card__title">
                              {alert.officeName}
                            </h4>
                            <p className="ecrr-card__meta">
                              {alert.jurisdiction} · Field: {alert.field} ·{' '}
                              Date: {alert.date}
                            </p>
                          </div>
                          <span
                            className={`ecrr-badge ecrr-badge--${alert.severity === 'high' ? 'danger' : 'warning'}`}
                          >
                            {alert.severity === 'high'
                              ? 'Old value still active elsewhere'
                              : 'Check withdrawal link'}
                          </span>
                        </div>
                        <p style={{ margin: '0.3rem 0', fontSize: '0.92rem' }}>
                          <code>{alert.previousValue}</code> →{' '}
                          <strong>{alert.newValue}</strong> — {alert.summary}
                        </p>
                        {alert.stillActiveElsewhereIds.length > 0 && (
                          <p className="ecrr-error-text">
                            Legacy value still appears active in:{' '}
                            {alert.stillActiveElsewhereIds.join(', ')}
                          </p>
                        )}
                        {alert.supersededRecordIds.length > 0 && (
                          <p className="ecrr-card__meta">
                            Linked superseded record(s):{' '}
                            {alert.supersededRecordIds.join(', ')}
                          </p>
                        )}
                        <div className="ecrr-actions">
                          <button
                            type="button"
                            className="ecrr-btn ecrr-btn--sm"
                            onClick={() =>
                              handleQueueReview(
                                alert.stillActiveElsewhereIds[0] ||
                                  alert.recordId,
                                alert.stillActiveElsewhereIds.length > 0
                                  ? 'withdraw_obsolete'
                                  : 'confirm_unchanged',
                              )
                            }
                          >
                            Review change
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                <h3 className="ecrr-card__title" style={{ marginBottom: '0.5rem' }}>
                  Duplicate office groups ({audit.duplicateGroups.length})
                </h3>
                {audit.duplicateGroups.length === 0 ? (
                  <div className="ecrr-card">
                    <p className="ecrr-subtext" style={{ marginBottom: 0 }}>
                      No duplicate active offices detected across office keys,
                      normalized names, or phone tokens.
                    </p>
                  </div>
                ) : (
                  <div className="ecrr-card-list">
                    {audit.duplicateGroups.map((group) => (
                      <article key={group.id} className="ecrr-card">
                        <div className="ecrr-card__header">
                          <div>
                            <h4 className="ecrr-card__title">
                              Match rule: {group.reason}
                            </h4>
                            <p className="ecrr-card__meta">
                              Key: <code>{group.matchKey}</code> ·{' '}
                              {group.records.length} active records
                            </p>
                          </div>
                          <span
                            className={`ecrr-badge ecrr-badge--${group.severity === 'high' ? 'danger' : 'warning'}`}
                          >
                            {group.severity === 'high'
                              ? 'High priority dedup'
                              : 'Review similarity'}
                          </span>
                        </div>
                        <ul className="ecrr-history-list">
                          {group.records.map((item) => (
                            <li key={item.id}>
                              <strong>{item.officeName}</strong> (
                              <code>{item.id}</code>) — {item.status} — Phone:{' '}
                              {item.phone || 'Not published'} — Last verified:{' '}
                              {item.lastVerifiedAt || 'Missing'}
                            </li>
                          ))}
                        </ul>
                        <div className="ecrr-actions">
                          <button
                            type="button"
                            className="ecrr-btn ecrr-btn--danger ecrr-btn--sm"
                            onClick={() =>
                              handleQueueReview(
                                group.records[1]?.id || group.records[0]?.id,
                                'mark_superseded',
                              )
                            }
                          >
                            Resolve duplicate in workflow
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'reviewer' && (
              <div
                id="ecrr-panel-reviewer"
                role="tabpanel"
                aria-labelledby="ecrr-tab-reviewer"
              >
                <ReviewerWorkflow
                  contacts={contacts}
                  sources={initialSources}
                  referenceDate={referenceDate}
                  preselectedContactId={preselectedContactId}
                  preselectedAction={preselectedAction}
                  onApplyReview={handleApplyLocalReview}
                />
              </div>
            )}

            {activeTab === 'sources' && (
              <section
                id="ecrr-panel-sources"
                role="tabpanel"
                aria-labelledby="ecrr-tab-sources"
              >
                <h2 className="ecrr-section-title">
                  Official Source Registry &amp; Ownership
                </h2>
                <p className="ecrr-subtext">
                  Every non-demo entry links to an authoritative institutional
                  source with jurisdiction, institutional owner role, refresh
                  cadence, availability status, and last-verified date.
                </p>
                <div className="ecrr-card-list">
                  {initialSources.map((src) => {
                    const url = safeOfficialUrl(src.url);
                    return (
                      <article key={src.id} className="ecrr-card">
                        <div className="ecrr-card__header">
                          <div>
                            <h3 className="ecrr-card__title">{src.title}</h3>
                            <p className="ecrr-card__meta">
                              {src.jurisdiction} · Owner role: {src.ownerRole}
                            </p>
                          </div>
                          <div className="ecrr-badges">
                            <span
                              className={`ecrr-badge ecrr-badge--${src.sourceStatus === 'available' ? 'success' : 'danger'}`}
                            >
                              {src.sourceStatus === 'available'
                                ? 'Available'
                                : 'Unavailable'}
                            </span>
                            <span className="ecrr-badge ecrr-badge--muted">
                              {DATA_KIND_LABELS[src.dataKind]}
                            </span>
                          </div>
                        </div>
                        <p style={{ margin: '0.3rem 0', fontSize: '0.92rem' }}>
                          {src.summary}
                        </p>
                        <p className="ecrr-card__meta">
                          Last verified: <strong>{src.lastVerifiedAt}</strong> ·
                          Refresh SLA: {src.refreshCadenceDays} days · URL:{' '}
                          {url ? (
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {url}
                            </a>
                          ) : (
                            'Invalid URL'
                          )}
                        </p>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {activeTab === 'glossary' && (
              <section
                id="ecrr-panel-glossary"
                role="tabpanel"
                aria-labelledby="ecrr-tab-glossary"
              >
                <h2 className="ecrr-section-title">
                  Plain-Language Glossary &amp; Safety Policy
                </h2>
                <div className="ecrr-card">
                  <dl style={{ margin: 0 }}>
                    {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
                      <div key={item.term} className="ecrr-glossary-item">
                        <dt>{item.term}</dt>
                        <dd>{item.meaning}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
