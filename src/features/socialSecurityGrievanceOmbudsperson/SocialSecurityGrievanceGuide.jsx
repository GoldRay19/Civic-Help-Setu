import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DISPUTE_CATEGORIES,
  SCHEMES,
  STATES,
} from './data.js';
import {
  buildPrintableRoutingSummary,
  containsSensitivePII,
  defaultSourceLoader,
  evaluateSourceFreshness,
  filterAuthorities,
  filterOrders,
  findTransitions,
  isAllowedOfficialUrl,
  isValidIsoDate,
  resolveSupportedAppeals,
  summarizeCatalogHealth,
} from './engine.js';
import './styles.css';

const TABS = [
  { id: 'authorities', label: 'Jurisdiction & Authorities' },
  { id: 'orders', label: 'Orders & Amendments' },
  { id: 'transitions', label: 'Transitions & Renamed Offices' },
  { id: 'checklist', label: 'Chronology Checklist' },
  { id: 'summary', label: 'Printable Summary & Sources' },
];

function formatDate(value) {
  return value || 'Not specified';
}

function getFreshnessBadgeClass(status) {
  if (status === 'fresh') return 'ssgo-badge ssgo-badge-fresh';
  if (status === 'stale' || status === 'aging' || status === 'future-dated' || status === 'missing' || status === 'invalid') {
    return 'ssgo-badge ssgo-badge-stale';
  }
  return 'ssgo-badge';
}

export default function SocialSecurityGrievanceGuide({
  sourceLoader = defaultSourceLoader,
  now = undefined,
  initialTab = 'authorities',
  initialCatalog = null,
} = {}) {
  const safeInitialTab = TABS.some((t) => t.id === initialTab) ? initialTab : 'authorities';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [status, setStatus] = useState(initialCatalog ? 'ready' : 'loading');
  const [catalog, setCatalog] = useState(initialCatalog);
  const [loadError, setLoadError] = useState('');

  // Authorities filters
  const [authQuery, setAuthQuery] = useState('');
  const [schemeId, setSchemeId] = useState('all');
  const [stateId, setStateId] = useState('all');
  const [categoryId, setCategoryId] = useState('all');
  const [onlyOverlaps, setOnlyOverlaps] = useState(false);
  const [selectedAuthorityId, setSelectedAuthorityId] = useState('');

  // Orders filters
  const [orderQuery, setOrderQuery] = useState('');
  const [orderAuthorityId, setOrderAuthorityId] = useState('all');
  const [orderTopic, setOrderTopic] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [includeSuperseded, setIncludeSuperseded] = useState(true);

  // Transitions filters
  const [transitionQuery, setTransitionQuery] = useState('');
  const [changeType, setChangeType] = useState('all');

  // Client-memory-only chronology checklist
  const [completedIds, setCompletedIds] = useState([]);
  const [chronologyNote, setChronologyNote] = useState('');
  const [includeCheckedInPrint, setIncludeCheckedInPrint] = useState(false);

  const tabRefs = useRef([]);

  const fetchCatalog = useCallback(async () => {
    setStatus('loading');
    setLoadError('');
    try {
      const data = await sourceLoader();
      if (!data || !Array.isArray(data.authorities) || !Array.isArray(data.sources)) {
        throw new Error('Source payload is missing required authorities or sources lists.');
      }
      setCatalog(data);
      setStatus('ready');
      setSelectedAuthorityId((prev) => prev || data.authorities[0]?.id || '');
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to retrieve published grievance sources.'
      );
      setStatus('error');
    }
  }, [sourceLoader]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title =
        'Social Security Scheme Grievance Ombudsperson Jurisdiction & Order Search | Civic Help Setu';
    }
  }, []);

  useEffect(() => {
    if (!initialCatalog) {
      fetchCatalog();
    }
  }, [fetchCatalog, initialCatalog]);

  const sourceMap = useMemo(() => {
    return new Map((catalog?.sources || []).map((s) => [s.sourceId, s]));
  }, [catalog]);

  const health = useMemo(() => {
    return summarizeCatalogHealth(catalog, now);
  }, [catalog, now]);

  const filteredAuthorities = useMemo(() => {
    return filterAuthorities(catalog?.authorities || [], {
      query: authQuery,
      schemeId,
      stateId,
      categoryId,
      onlyOverlaps,
    });
  }, [catalog, authQuery, schemeId, stateId, categoryId, onlyOverlaps]);

  const invalidDateRange = useMemo(() => {
    return (
      fromDate !== '' &&
      toDate !== '' &&
      isValidIsoDate(fromDate) &&
      isValidIsoDate(toDate) &&
      fromDate > toDate
    );
  }, [fromDate, toDate]);

  const filteredOrders = useMemo(() => {
    return filterOrders(catalog?.orders || [], {
      query: orderQuery,
      authorityId: orderAuthorityId,
      topic: orderTopic,
      fromDate,
      toDate,
      includeSuperseded,
    });
  }, [catalog, orderQuery, orderAuthorityId, orderTopic, fromDate, toDate, includeSuperseded]);

  const filteredTransitions = useMemo(() => {
    return findTransitions(catalog?.transitions || [], {
      query: transitionQuery,
      changeType,
    });
  }, [catalog, transitionQuery, changeType]);

  const selectedAuthority = useMemo(() => {
    const all = catalog?.authorities || [];
    return all.find((a) => a.id === selectedAuthorityId) || filteredAuthorities[0] || all[0] || null;
  }, [catalog, selectedAuthorityId, filteredAuthorities]);

  const noteHasPii = useMemo(() => containsSensitivePII(chronologyNote), [chronologyNote]);

  const printableSummary = useMemo(() => {
    return buildPrintableRoutingSummary({
      authority: selectedAuthority,
      sources: catalog?.sources || [],
      checklistItems: catalog?.checklistItems || [],
      completedIds,
      note: chronologyNote,
      includeCheckedState: includeCheckedInPrint,
      now,
    });
  }, [selectedAuthority, catalog, completedIds, chronologyNote, includeCheckedInPrint, now]);

  const handleTabKeyDown = (event, index) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex >= 0) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const toggleChecklistItem = (id) => {
    setCompletedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const resetAuthorityFilters = () => {
    setAuthQuery('');
    setSchemeId('all');
    setStateId('all');
    setCategoryId('all');
    setOnlyOverlaps(false);
  };

  const resetOrderFilters = () => {
    setOrderQuery('');
    setOrderAuthorityId('all');
    setOrderTopic('');
    setFromDate('');
    setToDate('');
    setIncludeSuperseded(true);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <main className="ssgo-page" aria-labelledby="ssgo-title">
      <header className="ssgo-header">
        <span className="ssgo-eyebrow">Social Security Grievance Guide</span>
        <h1 id="ssgo-title">
          Social Security Scheme Grievance Ombudsperson Jurisdiction &amp; Order Search
        </h1>
        <p className="ssgo-lead">
          Search published grievance authorities, official jurisdiction rules, statutory order
          records, scheme transitions, and escalation routes across Indian social security schemes.
        </p>

        {catalog?.metadata && (
          <div className="ssgo-meta-strip" aria-label="Source version metadata">
            <span>
              <strong>Source version:</strong> {catalog.metadata.sourceVersion}
            </span>
            <span>
              <strong>Snapshot generated:</strong> {catalog.metadata.generatedAt}
            </span>
            <span>
              <strong>Verified sources:</strong> {health.verifiedCount}/{health.totalSources}
            </span>
            <span>
              <strong>Stale threshold:</strong> {catalog.metadata.staleAfterDays} days
            </span>
          </div>
        )}

        <div className="ssgo-banner ssgo-banner-disclaimer" role="note">
          <strong>Important:</strong>{' '}
          {catalog?.metadata?.disclaimer ||
            'Informational routing guide only. Does not predict outcomes or provide case-specific legal conclusions.'}
        </div>

        {status === 'ready' && health.hasStaleData && (
          <div className="ssgo-banner ssgo-banner-warning" role="status">
            <strong>Stale-data notice:</strong> {health.staleCount} source record
            {health.staleCount === 1 ? ' has' : 's have'} not been verified within{' '}
            {catalog?.metadata?.staleAfterDays || 90} days (or has a missing/future verification
            date). Verify directly on the official portal before relying on contact details or
            timelines.
          </div>
        )}

        {status === 'ready' && health.hasUnavailableSources && (
          <div className="ssgo-banner ssgo-banner-warning" role="status">
            <strong>Unavailable-source notice:</strong> {health.unavailableCount} legacy/external
            source endpoint{health.unavailableCount === 1 ? ' is' : 's are'} currently marked
            unavailable over verified HTTPS and flagged in the Sources table.
          </div>
        )}
      </header>

      {status === 'loading' && (
        <section className="ssgo-state-box" aria-live="polite" aria-busy="true">
          <p>Loading published grievance authorities, jurisdiction rules, and order records…</p>
        </section>
      )}

      {status === 'error' && (
        <section className="ssgo-banner ssgo-banner-error" role="alert">
          <h2>Source retrieval failed</h2>
          <p>{loadError || 'Could not load social security grievance records.'}</p>
          <p>No cached or unverified government rules are substituted during an outage.</p>
          <div className="ssgo-actions-row">
            <button type="button" className="ssgo-btn ssgo-btn-primary" onClick={fetchCatalog}>
              Retry loading sources
            </button>
          </div>
        </section>
      )}

      {status === 'ready' && catalog && (
        <>
          <div className="ssgo-tablist" role="tablist" aria-label="Guide sections">
            {TABS.map((tab, idx) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`ssgo-tab-${tab.id}`}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  className="ssgo-tab"
                  aria-selected={selected}
                  aria-controls={`ssgo-panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <section
            id="ssgo-panel-authorities"
            role="tabpanel"
            aria-labelledby="ssgo-tab-authorities"
            hidden={activeTab !== 'authorities'}
          >
            <h2 className="ssgo-sr-only">Jurisdiction and grievance authorities</h2>
            <form
              className="ssgo-controls"
              onSubmit={(e) => e.preventDefault()}
              aria-label="Filter grievance authorities"
            >
              <div className="ssgo-field">
                <label htmlFor="ssgo-auth-query">Search authority, former name, or topic</label>
                <input
                  id="ssgo-auth-query"
                  className="ssgo-input"
                  type="search"
                  value={authQuery}
                  onChange={(e) => setAuthQuery(e.target.value)}
                  placeholder="e.g. EPFiGMS, DBT, NSDL, APY, pension"
                />
              </div>
              <div className="ssgo-field">
                <label htmlFor="ssgo-scheme-filter">Scheme</label>
                <select
                  id="ssgo-scheme-filter"
                  className="ssgo-select"
                  value={schemeId}
                  onChange={(e) => setSchemeId(e.target.value)}
                >
                  <option value="all">All schemes</option>
                  {SCHEMES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ssgo-field">
                <label htmlFor="ssgo-state-filter">State / Jurisdiction</label>
                <select
                  id="ssgo-state-filter"
                  className="ssgo-select"
                  value={stateId}
                  onChange={(e) => setStateId(e.target.value)}
                >
                  <option value="all">All states &amp; central</option>
                  {STATES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ssgo-field">
                <label htmlFor="ssgo-category-filter">Complaint category</label>
                <select
                  id="ssgo-category-filter"
                  className="ssgo-select"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  <option value="all">All dispute categories</option>
                  {DISPUTE_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ssgo-field">
                <label className="ssgo-checkbox-row" htmlFor="ssgo-overlap-only">
                  <input
                    id="ssgo-overlap-only"
                    type="checkbox"
                    checked={onlyOverlaps}
                    onChange={(e) => setOnlyOverlaps(e.target.checked)}
                  />
                  <span>Only show flagged jurisdiction overlaps</span>
                </label>
                <button type="button" className="ssgo-btn" onClick={resetAuthorityFilters}>
                  Reset filters
                </button>
              </div>
            </form>

            <p aria-live="polite" className="ssgo-lead">
              Showing {filteredAuthorities.length} of {catalog.authorities.length} authorities.
            </p>

            {filteredAuthorities.length === 0 ? (
              <div className="ssgo-state-box">
                <h3>No matching grievance authorities</h3>
                <p>Try clearing filters or broadening your search term.</p>
                <button type="button" className="ssgo-btn" onClick={resetAuthorityFilters}>
                  Show all authorities
                </button>
              </div>
            ) : (
              <div className="ssgo-grid">
                {filteredAuthorities.map((auth) => {
                  const freshness = evaluateSourceFreshness(auth.lastVerifiedDate, { now });
                  const appeals = resolveSupportedAppeals(auth, sourceMap);
                  const authSources = (auth.sourceIds || [])
                    .map((id) => sourceMap.get(id))
                    .filter(Boolean);
                  const isSelected = selectedAuthority?.id === auth.id;

                  return (
                    <article key={auth.id} className="ssgo-card">
                      <div className="ssgo-badges">
                        <span className="ssgo-badge">{auth.jurisdiction}</span>
                        <span className={getFreshnessBadgeClass(freshness.status)}>
                          {freshness.label}
                        </span>
                        {(auth.overlapFlags || []).some((f) => f.severity === 'warning') && (
                          <span className="ssgo-badge ssgo-badge-warning">
                            Overlap / Editorial Review
                          </span>
                        )}
                      </div>

                      <h3>{auth.name}</h3>
                      {auth.formerNames?.length > 0 && (
                        <p>
                          <strong>Formerly / replaces:</strong> {auth.formerNames.join('; ')}
                        </p>
                      )}
                      <p>{auth.handlesSummary}</p>

                      <div className="ssgo-detail-box">
                        <h4>Handled dispute categories</h4>
                        <div className="ssgo-badges">
                          {(auth.categories || []).map((cid) => {
                            const meta = DISPUTE_CATEGORIES.find((c) => c.id === cid);
                            return (
                              <span key={cid} className="ssgo-badge">
                                {meta ? meta.label : cid}
                              </span>
                            );
                          })}
                        </div>
                      </div>

                      <div className="ssgo-detail-box">
                        <h4>Published contact &amp; filing methods</h4>
                        <ul className="ssgo-list">
                          <li>
                            <strong>Helpline:</strong>{' '}
                            {auth.contact?.helpline || 'Not independently verified — check portal'}
                          </li>
                          <li>
                            <strong>Email:</strong>{' '}
                            {auth.contact?.email || 'Not independently verified — check portal'}
                          </li>
                          <li>
                            <strong>Office:</strong>{' '}
                            {auth.contact?.officeAddress || 'Verify regional/nodal address on official portal'}
                          </li>
                        </ul>
                        <ul className="ssgo-list">
                          {(auth.filingMethods || []).map((method, idx) => (
                            <li key={idx}>{method}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="ssgo-detail-box">
                        <h4>Supported appeal / review routes</h4>
                        {appeals.length === 0 ? (
                          <p>
                            No generalized statutory appeal route listed — verify scheme-specific
                            rules on the official portal.
                          </p>
                        ) : (
                          <ul className="ssgo-list">
                            {appeals.map((route, idx) => (
                              <li key={idx}>
                                <strong>{route.tier}:</strong> {route.trigger}. {route.channel}.{' '}
                                {route.effectiveDate && (
                                  <span>(Effective: {route.effectiveDate}) </span>
                                )}
                                {route.sourceUrl ? (
                                  <a href={route.sourceUrl} target="_blank" rel="noopener noreferrer">
                                    Official source
                                  </a>
                                ) : (
                                  <span>(Source link unavailable)</span>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      {auth.overlapFlags?.length > 0 && (
                        <div className="ssgo-detail-box">
                          <h4>Jurisdiction overlap &amp; editorial flags</h4>
                          <ul className="ssgo-list">
                            {auth.overlapFlags.map((flag, idx) => (
                              <li key={idx}>
                                <strong>{flag.topic}</strong> ({flag.editorialReviewStatus}):{' '}
                                {flag.explanation}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="ssgo-detail-box">
                        <h4>Dates &amp; official sources</h4>
                        <p>
                          Publication: {formatDate(auth.publicationDate)} · Effective:{' '}
                          {formatDate(auth.effectiveDate)} · Last verified:{' '}
                          {formatDate(auth.lastVerifiedDate)} · Version: {auth.sourceVersion}
                        </p>
                        <ul className="ssgo-list">
                          {authSources.map((src) => (
                            <li key={src.sourceId}>
                              {src.status !== 'unavailable' && isAllowedOfficialUrl(src.url) ? (
                                <a href={src.url} target="_blank" rel="noopener noreferrer">
                                  {src.title}
                                </a>
                              ) : (
                                <span>
                                  {src.title} — <em>source unavailable via verified HTTPS</em>
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="ssgo-actions-row">
                        <button
                          type="button"
                          className={`ssgo-btn ${isSelected ? 'ssgo-btn-primary' : ''}`}
                          onClick={() => {
                            setSelectedAuthorityId(auth.id);
                            setActiveTab('summary');
                          }}
                        >
                          {isSelected ? 'Selected for print summary' : 'Prepare printable summary'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section
            id="ssgo-panel-orders"
            role="tabpanel"
            aria-labelledby="ssgo-tab-orders"
            hidden={activeTab !== 'orders'}
          >
            <h2>Published orders, notifications &amp; amendments</h2>
            <p className="ssgo-lead">
              Public regulatory notifications, office memorandums, and statutory orders are tracked
              strictly separately from private beneficiary records.
            </p>

            <form
              className="ssgo-controls"
              onSubmit={(e) => e.preventDefault()}
              aria-label="Search published orders"
            >
              <div className="ssgo-field">
                <label htmlFor="ssgo-order-query">Search reference, title, or summary</label>
                <input
                  id="ssgo-order-query"
                  className="ssgo-input"
                  type="search"
                  value={orderQuery}
                  onChange={(e) => setOrderQuery(e.target.value)}
                  placeholder="e.g. S.O. 5319(E), 21 days, RB-IOS"
                />
              </div>
              <div className="ssgo-field">
                <label htmlFor="ssgo-order-authority">Authority</label>
                <select
                  id="ssgo-order-authority"
                  className="ssgo-select"
                  value={orderAuthorityId}
                  onChange={(e) => setOrderAuthorityId(e.target.value)}
                >
                  <option value="all">All authorities</option>
                  {catalog.authorities.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ssgo-field">
                <label htmlFor="ssgo-order-topic">Topic</label>
                <input
                  id="ssgo-order-topic"
                  className="ssgo-input"
                  type="text"
                  value={orderTopic}
                  onChange={(e) => setOrderTopic(e.target.value)}
                  placeholder="e.g. CGIT, CPGRAMS, Ombudsman"
                />
              </div>
              <div className="ssgo-field">
                <label htmlFor="ssgo-order-from">Published from</label>
                <input
                  id="ssgo-order-from"
                  className="ssgo-input"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                />
              </div>
              <div className="ssgo-field">
                <label htmlFor="ssgo-order-to">Published to</label>
                <input
                  id="ssgo-order-to"
                  className="ssgo-input"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                />
              </div>
              <div className="ssgo-field">
                <label className="ssgo-checkbox-row" htmlFor="ssgo-include-superseded">
                  <input
                    id="ssgo-include-superseded"
                    type="checkbox"
                    checked={includeSuperseded}
                    onChange={(e) => setIncludeSuperseded(e.target.checked)}
                  />
                  <span>Include superseded/historical versions</span>
                </label>
                <button type="button" className="ssgo-btn" onClick={resetOrderFilters}>
                  Reset order filters
                </button>
              </div>
            </form>

            {invalidDateRange && (
              <div className="ssgo-banner ssgo-banner-warning" role="alert">
                The start date is after the end date. Adjust the publication period to view matching
                orders.
              </div>
            )}

            <p aria-live="polite" className="ssgo-lead">
              Showing {filteredOrders.length} published record
              {filteredOrders.length === 1 ? '' : 's'}.
            </p>

            {filteredOrders.length === 0 ? (
              <div className="ssgo-state-box">
                <h3>No matching order records</h3>
                <p>No published records matched your authority, topic, or publication period.</p>
                <button type="button" className="ssgo-btn" onClick={resetOrderFilters}>
                  Clear order filters
                </button>
              </div>
            ) : (
              <div className="ssgo-grid">
                {filteredOrders.map((order) => {
                  const src = sourceMap.get(order.sourceId);
                  const freshness = evaluateSourceFreshness(order.lastVerifiedDate, { now });
                  return (
                    <article key={order.orderId} className="ssgo-card">
                      <div className="ssgo-badges">
                        <span
                          className={`ssgo-badge ${
                            order.status === 'superseded'
                              ? 'ssgo-badge-superseded'
                              : order.status === 'amended'
                                ? 'ssgo-badge-warning'
                                : 'ssgo-badge-fresh'
                          }`}
                        >
                          {order.status} (v{order.version})
                        </span>
                        <span className="ssgo-badge">{order.orderType}</span>
                        <span className="ssgo-badge">Public only · No PII</span>
                        <span className={getFreshnessBadgeClass(freshness.status)}>
                          {freshness.label}
                        </span>
                      </div>

                      <h3>{order.title}</h3>
                      <p>
                        <strong>Case / Notification ref:</strong> {order.caseReference}
                      </p>
                      <p>
                        <strong>Authority:</strong> {order.authorityName} ({order.jurisdiction})
                      </p>
                      <p>{order.summary}</p>
                      {order.amendmentNote && (
                        <div className="ssgo-detail-box">
                          <strong>Amendment / supersession note:</strong> {order.amendmentNote}
                        </div>
                      )}
                      <div className="ssgo-detail-box">
                        <p>
                          Publication: {formatDate(order.publicationDate)} · Effective:{' '}
                          {formatDate(order.effectiveDate)} · Last verified:{' '}
                          {formatDate(order.lastVerifiedDate)}
                        </p>
                        {src && isAllowedOfficialUrl(src.url) && src.status !== 'unavailable' ? (
                          <a href={src.url} target="_blank" rel="noopener noreferrer">
                            {src.title}
                          </a>
                        ) : (
                          <span>Official source link unavailable</span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section
            id="ssgo-panel-transitions"
            role="tabpanel"
            aria-labelledby="ssgo-tab-transitions"
            hidden={activeTab !== 'transitions'}
          >
            <h2>Scheme transitions, renamed offices &amp; escalation rule changes</h2>
            <form
              className="ssgo-controls"
              onSubmit={(e) => e.preventDefault()}
              aria-label="Filter transitions and rule changes"
            >
              <div className="ssgo-field">
                <label htmlFor="ssgo-transition-query">Search transitions or former names</label>
                <input
                  id="ssgo-transition-query"
                  className="ssgo-input"
                  type="search"
                  value={transitionQuery}
                  onChange={(e) => setTransitionQuery(e.target.value)}
                  placeholder="e.g. EPFAT, NSDL, 21 days, S.O. 5319(E)"
                />
              </div>
              <div className="ssgo-field">
                <label htmlFor="ssgo-transition-type">Change type</label>
                <select
                  id="ssgo-transition-type"
                  className="ssgo-select"
                  value={changeType}
                  onChange={(e) => setChangeType(e.target.value)}
                >
                  <option value="all">All changes</option>
                  <option value="scheme-transition">Scheme transitions</option>
                  <option value="renamed-office">Renamed / merged offices</option>
                  <option value="escalation-rule-change">Changed escalation rules</option>
                </select>
              </div>
            </form>

            {filteredTransitions.length === 0 ? (
              <div className="ssgo-state-box">
                <h3>No matching transitions</h3>
                <p>Adjust your search term or change type filter.</p>
              </div>
            ) : (
              <div className="ssgo-grid">
                {filteredTransitions.map((item) => {
                  const src = sourceMap.get(item.sourceId);
                  return (
                    <article key={item.id} className="ssgo-card">
                      <div className="ssgo-badges">
                        <span className="ssgo-badge ssgo-badge-warning">{item.changeType}</span>
                        <span className="ssgo-badge">{item.jurisdiction}</span>
                      </div>
                      <h3>{item.title}</h3>
                      <p>
                        <strong>Previous:</strong> {item.previousState}
                      </p>
                      <p>
                        <strong>Current:</strong> {item.currentState}
                      </p>
                      <p>{item.impactSummary}</p>
                      <div className="ssgo-detail-box">
                        <p>
                          <strong>Notification:</strong> {item.notificationRef} · Publication:{' '}
                          {formatDate(item.publicationDate)} · Effective:{' '}
                          {formatDate(item.effectiveDate)}
                        </p>
                        {src && isAllowedOfficialUrl(src.url) ? (
                          <a href={src.url} target="_blank" rel="noopener noreferrer">
                            {src.title}
                          </a>
                        ) : (
                          <span>Official source link unavailable</span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section
            id="ssgo-panel-checklist"
            role="tabpanel"
            aria-labelledby="ssgo-tab-checklist"
            hidden={activeTab !== 'checklist'}
          >
            <h2>Grievance chronology &amp; acknowledgement checklist</h2>
            <div className="ssgo-banner ssgo-banner-disclaimer" role="note">
              <strong>Privacy safeguard:</strong> {catalog.metadata.privacyNotice}
            </div>

            <p aria-live="polite" className="ssgo-lead">
              Completed {completedIds.length} of {(catalog.checklistItems || []).length} preparation
              steps (stored in memory only).
            </p>

            <ul className="ssgo-checklist">
              {(catalog.checklistItems || []).map((item) => {
                const checked = completedIds.includes(item.id);
                return (
                  <li key={item.id} className="ssgo-checklist-item">
                    <label htmlFor={`ssgo-chk-${item.id}`}>
                      <input
                        id={`ssgo-chk-${item.id}`}
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleChecklistItem(item.id)}
                      />
                      <span>{item.label}</span>
                    </label>
                    <p className="ssgo-checklist-hint">{item.hint}</p>
                  </li>
                );
              })}
            </ul>

            <div className="ssgo-field" style={{ marginTop: '1rem' }}>
              <label htmlFor="ssgo-chronology-note">
                Personal chronology notes (dates &amp; public acknowledgement references only)
              </label>
              <textarea
                id="ssgo-chronology-note"
                className="ssgo-textarea"
                rows={4}
                value={chronologyNote}
                onChange={(e) => setChronologyNote(e.target.value)}
                placeholder="Example: 2026-11-02 filed grievance; 2026-11-24 no response after 21 days."
              />
            </div>

            {noteHasPii && (
              <div className="ssgo-banner ssgo-banner-warning" role="alert">
                <strong>Sensitive identifier detected:</strong> Your note appears to contain a phone
                number, email, PAN, bank account, or 12-digit ID. Remove it or note that printable
                summaries automatically redact detected identifiers.
              </div>
            )}
          </section>

          <section
            id="ssgo-panel-summary"
            role="tabpanel"
            aria-labelledby="ssgo-tab-summary"
            hidden={activeTab !== 'summary'}
          >
            <h2>Printable grievance routing summary &amp; source registry</h2>

            <div className="ssgo-controls ssgo-no-print">
              <div className="ssgo-field">
                <label htmlFor="ssgo-summary-authority">Select authority for summary</label>
                <select
                  id="ssgo-summary-authority"
                  className="ssgo-select"
                  value={selectedAuthority?.id || ''}
                  onChange={(e) => setSelectedAuthorityId(e.target.value)}
                >
                  {catalog.authorities.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ssgo-field">
                <label className="ssgo-checkbox-row" htmlFor="ssgo-print-checked">
                  <input
                    id="ssgo-print-checked"
                    type="checkbox"
                    checked={includeCheckedInPrint}
                    onChange={(e) => setIncludeCheckedInPrint(e.target.checked)}
                  />
                  <span>Include my checked progress on printed sheet</span>
                </label>
                <button
                  type="button"
                  className="ssgo-btn ssgo-btn-primary"
                  onClick={handlePrint}
                >
                  Print routing summary
                </button>
              </div>
            </div>

            <article className="ssgo-print-sheet" aria-label="Printable grievance routing summary">
              <h3>{printableSummary.authority?.name || 'No authority selected'}</h3>
              <p>
                <strong>Jurisdiction:</strong> {printableSummary.authority?.jurisdiction || 'N/A'} ·{' '}
                <strong>Generated:</strong> {printableSummary.generatedDate} ·{' '}
                <strong>Source version:</strong> {printableSummary.sourceVersion}
              </p>
              <p>{printableSummary.disclaimer}</p>

              {printableSummary.authority && (
                <>
                  <div>
                    <h4>Contact &amp; filing methods</h4>
                    <ul className="ssgo-list">
                      <li>
                        <strong>Helpline:</strong>{' '}
                        {printableSummary.authority.contact?.helpline || 'Not independently verified'}
                      </li>
                      <li>
                        <strong>Email:</strong>{' '}
                        {printableSummary.authority.contact?.email || 'Not independently verified'}
                      </li>
                      {(printableSummary.authority.filingMethods || []).map((m, i) => (
                        <li key={i}>{m}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4>Supported appeal / review routes</h4>
                    {printableSummary.supportedAppeals.length === 0 ? (
                      <p>None generalized — verify scheme-specific official rules.</p>
                    ) : (
                      <ul className="ssgo-list">
                        {printableSummary.supportedAppeals.map((route, i) => (
                          <li key={i}>
                            <strong>{route.tier}:</strong> {route.channel} ({route.trigger})
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              )}

              <div>
                <h4>Preparation checklist</h4>
                <ul className="ssgo-list">
                  {printableSummary.checklist.map((item) => (
                    <li key={item.id}>
                      [{item.checked ? 'x' : ' '}] {item.label}
                    </li>
                  ))}
                </ul>
              </div>

              {printableSummary.sanitizedNote && (
                <div>
                  <h4>Sanitized chronology notes</h4>
                  {printableSummary.piiWasRedacted && (
                    <p>
                      <em>Note: One or more detected sensitive identifiers were redacted.</em>
                    </p>
                  )}
                  <p>{printableSummary.sanitizedNote}</p>
                </div>
              )}

              <div>
                <h4>Cited official sources</h4>
                <ul className="ssgo-list">
                  {printableSummary.linkedSources.map((src) => (
                    <li key={src.sourceId}>
                      {src.title} (v{src.version}, last verified: {formatDate(src.lastVerifiedDate)}
                      {src.url ? `, ${src.url}` : ', source unavailable via HTTPS'})
                    </li>
                  ))}
                </ul>
              </div>
            </article>

            <h3 style={{ marginTop: '1.5rem' }}>Complete source provenance registry</h3>
            <div className="ssgo-table-wrap">
              <table className="ssgo-table">
                <thead>
                  <tr>
                    <th scope="col">Source</th>
                    <th scope="col">Version</th>
                    <th scope="col">Publication / Effective</th>
                    <th scope="col">Last Verified</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {catalog.sources.map((src) => {
                    const freshness = evaluateSourceFreshness(src.lastVerifiedDate, { now });
                    return (
                      <tr key={src.sourceId}>
                        <td>
                          {src.status !== 'unavailable' && isAllowedOfficialUrl(src.url) ? (
                            <a href={src.url} target="_blank" rel="noopener noreferrer">
                              {src.title}
                            </a>
                          ) : (
                            <span>{src.title}</span>
                          )}
                          <div style={{ fontSize: '0.8rem', opacity: 0.85 }}>
                            {src.publisher} — {src.availabilityNote}
                          </div>
                        </td>
                        <td>{src.version}</td>
                        <td>
                          Pub: {formatDate(src.publicationDate)}
                          <br />
                          Eff: {formatDate(src.effectiveDate)}
                        </td>
                        <td>{formatDate(src.lastVerifiedDate)}</td>
                        <td>
                          <span
                            className={`ssgo-badge ${
                              src.status === 'unavailable'
                                ? 'ssgo-badge-unavailable'
                                : freshness.status === 'stale'
                                  ? 'ssgo-badge-stale'
                                  : 'ssgo-badge-fresh'
                            }`}
                          >
                            {src.status === 'unavailable' ? 'unavailable' : freshness.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
