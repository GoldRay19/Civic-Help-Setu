import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  COMPONENT_TYPES,
  DISASTER_TYPES,
  GOVERNMENT_ORDERS,
  JURISDICTION_LEVELS,
  LANGUAGE_VALIDATION_META,
  OFFICIAL_GRIEVANCE_ROUTES,
  SUPPORTED_LANGUAGES,
} from './orders.js';
import {
  buildCitationCsv,
  buildCitationJson,
  buildOrderIndex,
  buildPlainTextSummary,
  compareOrdersAcrossFY,
  detectSensitiveData,
  filterOrders,
  findOverlappingCategories,
  formatCitation,
  getAmendmentChain,
  getEffectiveStatus,
  getOrderFreshness,
  redactSensitiveNotes,
  retrieveOrdersWithStatus,
} from './engine.js';
import './orders.css';

const DETAIL_TABS = [
  { id: 'categories', label: 'Categories & ceilings' },
  { id: 'eligibility', label: 'Eligibility & evidence' },
  { id: 'amendments', label: 'Amendments & history' },
  { id: 'steps', label: 'How to apply & grievances' },
  { id: 'compare', label: 'FY comparison' },
];

const EFFECTIVE_FILTER_OPTIONS = [
  { id: 'all', label: 'All periods' },
  { id: 'active', label: 'Active' },
  { id: 'retrospective', label: 'Retrospective' },
  { id: 'superseded', label: 'Superseded (historical)' },
  { id: 'expired_period', label: 'Ended period' },
];

function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function defaultLoader() {
  return Promise.resolve(GOVERNMENT_ORDERS);
}

export default function DisasterOrdersExplorer({
  asOfDate = '2026-12-26',
  loadOrders = defaultLoader,
}) {
  const [fetchState, setFetchState] = useState('loading');
  const [orders, setOrders] = useState([]);
  const [errorMessage, setErrorMessage] = useState(null);
  const [staleCount, setStaleCount] = useState(0);
  const [unavailableCount, setUnavailableCount] = useState(0);

  const [query, setQuery] = useState('');
  const [jurisdictionLevel, setJurisdictionLevel] = useState('all');
  const [stateCode, setStateCode] = useState('all');
  const [disasterType, setDisasterType] = useState('all');
  const [authority, setAuthority] = useState('all');
  const [financialYear, setFinancialYear] = useState('all');
  const [effectiveStatus, setEffectiveStatus] = useState('all');
  const [effectiveOnDate, setEffectiveOnDate] = useState('');
  const [onlyFlagged, setOnlyFlagged] = useState(false);

  const [selectedId, setSelectedId] = useState(null);
  const [compareBaseId, setCompareBaseId] = useState('mha-sdrf-2015');
  const [compareTargetId, setCompareTargetId] = useState('mha-sdrf-2022');
  const [activeTab, setActiveTab] = useState('categories');
  const [language, setLanguage] = useState('en');
  const [prepNotes, setPrepNotes] = useState('');
  const [announcement, setAnnouncement] = useState('');

  const tabRefs = useRef({});

  const loadData = useCallback(async () => {
    setFetchState('loading');
    setErrorMessage(null);
    const result = await retrieveOrdersWithStatus(loadOrders, asOfDate);
    setFetchState(result.state);
    setOrders(result.orders);
    setErrorMessage(result.error);
    setStaleCount(result.staleCount);
    setUnavailableCount(result.unavailableCount);
    if (result.orders.length > 0) {
      setSelectedId((prev) =>
        prev && result.orders.some((o) => o.id === prev) ? prev : result.orders[0].id
      );
      setCompareBaseId((prev) =>
        prev && result.orders.some((o) => o.id === prev)
          ? prev
          : result.orders.find((o) => o.status === 'superseded')?.id || result.orders[0].id
      );
      setCompareTargetId((prev) =>
        prev && result.orders.some((o) => o.id === prev)
          ? prev
          : result.orders.find((o) => o.status === 'active')?.id || result.orders[0].id
      );
    }
  }, [loadOrders, asOfDate]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const result = await retrieveOrdersWithStatus(loadOrders, asOfDate);
      if (cancelled) return;
      setFetchState(result.state);
      setOrders(result.orders);
      setErrorMessage(result.error);
      setStaleCount(result.staleCount);
      setUnavailableCount(result.unavailableCount);
      if (result.orders.length > 0) {
        setSelectedId(result.orders[0].id);
        setCompareBaseId(
          result.orders.find((o) => o.status === 'superseded')?.id || result.orders[0].id
        );
        setCompareTargetId(
          result.orders.find((o) => o.status === 'active')?.id || result.orders[0].id
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadOrders, asOfDate]);

  const index = useMemo(() => buildOrderIndex(orders), [orders]);

  const filteredOrders = useMemo(
    () =>
      filterOrders(
        orders,
        {
          query,
          jurisdictionLevel,
          stateCode,
          disasterType,
          authority,
          financialYear,
          effectiveStatus,
          effectiveOnDate,
          onlyFlagged,
        },
        asOfDate
      ),
    [
      orders,
      query,
      jurisdictionLevel,
      stateCode,
      disasterType,
      authority,
      financialYear,
      effectiveStatus,
      effectiveOnDate,
      onlyFlagged,
      asOfDate,
    ]
  );

  const selectedOrder = useMemo(() => {
    if (filteredOrders.some((o) => o.id === selectedId)) {
      return filteredOrders.find((o) => o.id === selectedId);
    }
    return filteredOrders[0] || orders.find((o) => o.id === selectedId) || null;
  }, [filteredOrders, orders, selectedId]);

  const selectedFreshness = useMemo(
    () => (selectedOrder ? getOrderFreshness(selectedOrder, asOfDate) : null),
    [selectedOrder, asOfDate]
  );

  const selectedEffectiveStatus = useMemo(
    () => (selectedOrder ? getEffectiveStatus(selectedOrder, asOfDate) : 'unknown'),
    [selectedOrder, asOfDate]
  );

  const amendmentChain = useMemo(
    () => (selectedOrder ? getAmendmentChain(selectedOrder.id, orders) : null),
    [selectedOrder, orders]
  );

  const overlaps = useMemo(
    () => (selectedOrder ? findOverlappingCategories(selectedOrder) : []),
    [selectedOrder]
  );

  const comparison = useMemo(() => {
    const base = orders.find((o) => o.id === compareBaseId) || null;
    const target = orders.find((o) => o.id === compareTargetId) || null;
    return compareOrdersAcrossFY(base, target);
  }, [orders, compareBaseId, compareTargetId]);

  const sensitiveMatches = useMemo(() => detectSensitiveData(prepNotes), [prepNotes]);

  const resetFilters = () => {
    setQuery('');
    setJurisdictionLevel('all');
    setStateCode('all');
    setDisasterType('all');
    setAuthority('all');
    setFinancialYear('all');
    setEffectiveStatus('all');
    setEffectiveOnDate('');
    setOnlyFlagged(false);
    setAnnouncement('All filters cleared.');
  };

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % DETAIL_TABS.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (currentIndex - 1 + DETAIL_TABS.length) % DETAIL_TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = DETAIL_TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = DETAIL_TABS[nextIndex];
      setActiveTab(nextTab.id);
      tabRefs.current[nextTab.id]?.focus();
    }
  };

  const handleExportJson = () => {
    const target = filteredOrders.length ? filteredOrders : orders;
    triggerDownload(
      'disaster-compensation-citations.json',
      buildCitationJson(target, asOfDate),
      'application/json'
    );
    setAnnouncement(`Downloaded ${target.length} citation(s) as JSON.`);
  };

  const handleExportCsv = () => {
    const target = filteredOrders.length ? filteredOrders : orders;
    triggerDownload(
      'disaster-compensation-citations.csv',
      buildCitationCsv(target, asOfDate),
      'text/csv'
    );
    setAnnouncement(`Downloaded ${target.length} citation(s) as CSV.`);
  };

  const handleExportSummary = () => {
    if (!selectedOrder) return;
    let content = buildPlainTextSummary(selectedOrder, asOfDate, language);
    if (prepNotes.trim()) {
      content += `\n\nPERSONAL PREPARATION NOTES (REDACTED FOR SAFETY)\n${redactSensitiveNotes(prepNotes)}`;
    }
    triggerDownload(
      `${selectedOrder.id}-summary.txt`,
      content,
      'text/plain'
    );
    setAnnouncement(`Downloaded plain-text summary for ${selectedOrder.orderNumber}.`);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const summaryEntry =
    selectedOrder?.localLanguageSummaries?.[language] ||
    selectedOrder?.localLanguageSummaries?.en ||
    null;

  const langValidationMeta = summaryEntry
    ? LANGUAGE_VALIDATION_META[summaryEntry.validationStatus] ||
      LANGUAGE_VALIDATION_META.pending_human_review
    : null;

  return (
    <main className="dco-page" aria-labelledby="dco-heading">
      <header className="dco-header">
        <Link to="/learn" className="dco-back-link dco-no-print">
          ← Back to learning tools
        </Link>
        <p className="dco-eyebrow">NSOC26 · Issue #6240 · Official-Source Reference Explorer</p>
        <h1 id="dco-heading">
          Disaster Compensation Government Order &amp; Beneficiary Category Explorer
        </h1>
        <p className="dco-lead">
          Explore official central and state disaster relief norms, compare revisions across
          financial years without mixing nominal amounts, review overlapping assistance rules, and
          check official grievance routes.
        </p>
      </header>

      <section className="dco-banner dco-banner--warn" aria-label="Important legal disclaimer">
        <strong>No guarantee of eligibility or payment</strong>
        <p>
          This explorer summarises publicly referenced official frameworks and portals for civic
          information only. It never determines eligibility, predicts payouts, or replaces the
          signed government order (GO) issued for your state and disaster event. Always verify
          rules, effective dates, and contact details on the linked official portal.
        </p>
      </section>

      <section
        className="dco-status-strip"
        aria-label="Source freshness and retrieval status"
        role="status"
        aria-live="polite"
      >
        <div className="dco-badges">
          <span className="dco-badge dco-badge--info">As-of date: {asOfDate}</span>
          {fetchState === 'loading' && <span className="dco-badge">Loading orders…</span>}
          {fetchState === 'ready' && (
            <>
              <span className="dco-badge dco-badge--fresh">{orders.length} order(s) indexed</span>
              {staleCount > 0 && (
                <span className="dco-badge dco-badge--stale">
                  {staleCount} stale source(s) need re-verification
                </span>
              )}
              {unavailableCount > 0 && (
                <span className="dco-badge dco-badge--unavailable">
                  {unavailableCount} live source unavailable
                </span>
              )}
            </>
          )}
          {fetchState === 'error' && (
            <span className="dco-badge dco-badge--unavailable">Source retrieval failed</span>
          )}
          {fetchState === 'empty' && (
            <span className="dco-badge dco-badge--warn">No orders available</span>
          )}
        </div>
        <div className="dco-actions dco-no-print" style={{ marginTop: 0 }}>
          <button type="button" className="dco-btn" onClick={handleExportJson} disabled={!orders.length}>
            Download JSON citations
          </button>
          <button type="button" className="dco-btn" onClick={handleExportCsv} disabled={!orders.length}>
            Download CSV citations
          </button>
          <button type="button" className="dco-btn" onClick={handlePrint} disabled={!selectedOrder}>
            Print summary
          </button>
        </div>
      </section>

      <p className="dco-muted" aria-live="polite" role="status">
        {announcement}
      </p>

      {fetchState === 'loading' && (
        <section className="dco-card" aria-busy="true">
          <h2>Loading government order records…</h2>
          <p className="dco-muted">Validating schema, dates, source URLs, and freshness status.</p>
        </section>
      )}

      {fetchState === 'error' && (
        <section className="dco-card dco-banner--danger" role="alert">
          <h2>Unable to retrieve official order index</h2>
          <p>{errorMessage || 'An unexpected error occurred while loading source records.'}</p>
          <div className="dco-actions">
            <button type="button" className="dco-btn dco-btn--primary" onClick={loadData}>
              Retry source retrieval
            </button>
          </div>
          <p className="dco-muted">
            You can check official norms directly at{' '}
            <a href="https://ndmindia.mha.gov.in/" target="_blank" rel="noreferrer">
              MHA Disaster Management Division
            </a>
            .
          </p>
        </section>
      )}

      {fetchState === 'empty' && (
        <section className="dco-card dco-empty">
          <h2>No government orders indexed yet</h2>
          <p className="dco-muted">
            The source returned zero records. Maintainers can add validated orders following the
            documentation in <code>docs/disaster-compensation-orders.md</code>.
          </p>
          <button type="button" className="dco-btn dco-btn--primary" onClick={loadData}>
            Reload source
          </button>
        </section>
      )}

      {fetchState === 'ready' && (
        <>
          <section className="dco-card dco-no-print" aria-labelledby="dco-filter-heading">
            <h2 id="dco-filter-heading">Filter &amp; index orders</h2>
            <div className="dco-filters">
              <div className="dco-field">
                <label htmlFor="dco-search">Search order, category, or ref</label>
                <input
                  id="dco-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g. crop, pucca, 33-03/2020"
                />
              </div>
              <div className="dco-field">
                <label htmlFor="dco-level">Jurisdiction level</label>
                <select
                  id="dco-level"
                  value={jurisdictionLevel}
                  onChange={(e) => setJurisdictionLevel(e.target.value)}
                >
                  {JURISDICTION_LEVELS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="dco-field">
                <label htmlFor="dco-state">State / scope</label>
                <select
                  id="dco-state"
                  value={stateCode}
                  onChange={(e) => setStateCode(e.target.value)}
                >
                  <option value="all">All states / Union</option>
                  {index.stateCodes.map((code) => (
                    <option key={code} value={code}>
                      {code === 'IN' ? 'IN — All India / Central' : code}
                    </option>
                  ))}
                </select>
              </div>
              <div className="dco-field">
                <label htmlFor="dco-disaster">Disaster type</label>
                <select
                  id="dco-disaster"
                  value={disasterType}
                  onChange={(e) => setDisasterType(e.target.value)}
                >
                  {DISASTER_TYPES.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="dco-field">
                <label htmlFor="dco-authority">Issuing authority</label>
                <select
                  id="dco-authority"
                  value={authority}
                  onChange={(e) => setAuthority(e.target.value)}
                >
                  <option value="all">All authorities</option>
                  {index.authorities.map((auth) => (
                    <option key={auth} value={auth}>
                      {auth}
                    </option>
                  ))}
                </select>
              </div>
              <div className="dco-field">
                <label htmlFor="dco-fy">Financial year</label>
                <select
                  id="dco-fy"
                  value={financialYear}
                  onChange={(e) => setFinancialYear(e.target.value)}
                >
                  <option value="all">All financial years</option>
                  {index.financialYears.map((fy) => (
                    <option key={fy} value={fy}>
                      {fy}
                    </option>
                  ))}
                </select>
              </div>
              <div className="dco-field">
                <label htmlFor="dco-status">Order status / period</label>
                <select
                  id="dco-status"
                  value={effectiveStatus}
                  onChange={(e) => setEffectiveStatus(e.target.value)}
                >
                  {EFFECTIVE_FILTER_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="dco-field">
                <label htmlFor="dco-effective-date">Effective on date</label>
                <input
                  id="dco-effective-date"
                  type="date"
                  value={effectiveOnDate}
                  onChange={(e) => setEffectiveOnDate(e.target.value)}
                />
              </div>
            </div>
            <label className="dco-checkbox-label">
              <input
                type="checkbox"
                checked={onlyFlagged}
                onChange={(e) => setOnlyFlagged(e.target.checked)}
              />
              Show only orders with clauses flagged for editorial review
            </label>
            <div className="dco-actions">
              <button type="button" className="dco-btn" onClick={resetFilters}>
                Clear filters
              </button>
              <span className="dco-muted" style={{ alignSelf: 'center' }}>
                Showing {filteredOrders.length} of {orders.length} order(s)
              </span>
            </div>
          </section>

          <div className="dco-layout">
            <aside className="dco-card dco-no-print" aria-labelledby="dco-list-heading">
              <h2 id="dco-list-heading">Order index ({filteredOrders.length})</h2>
              {filteredOrders.length === 0 ? (
                <div className="dco-empty">
                  <p>No orders match your current filters.</p>
                  <button type="button" className="dco-btn dco-btn--primary" onClick={resetFilters}>
                    Reset filters
                  </button>
                </div>
              ) : (
                <ul className="dco-order-list">
                  {filteredOrders.map((order) => {
                    const fresh = getOrderFreshness(order, asOfDate);
                    const effStatus = getEffectiveStatus(order, asOfDate);
                    const isSelected = selectedOrder?.id === order.id;
                    return (
                      <li key={order.id}>
                        <button
                          type="button"
                          className="dco-order-item"
                          aria-pressed={isSelected}
                          onClick={() => {
                            setSelectedId(order.id);
                            setAnnouncement(`Selected ${order.shortTitle}.`);
                          }}
                        >
                          <strong>{order.shortTitle}</strong>
                          <span className="dco-muted">
                            {order.orderNumber} · {order.financialYear}
                          </span>
                          <span className="dco-muted">{order.jurisdictionLabel}</span>
                          <span className="dco-badges">
                            <span
                              className={`dco-badge ${
                                effStatus === 'superseded'
                                  ? 'dco-badge--superseded'
                                  : effStatus === 'retrospective_active'
                                    ? 'dco-badge--warn'
                                    : 'dco-badge--info'
                              }`}
                            >
                              {effStatus === 'superseded'
                                ? 'Superseded'
                                : effStatus === 'retrospective_active'
                                  ? 'Retrospective'
                                  : effStatus === 'expired_period'
                                    ? 'Period ended'
                                    : 'Active'}
                            </span>
                            <span
                              className={`dco-badge ${
                                fresh.status === 'fresh'
                                  ? 'dco-badge--fresh'
                                  : fresh.status === 'stale'
                                    ? 'dco-badge--stale'
                                    : 'dco-badge--unavailable'
                              }`}
                            >
                              {fresh.status === 'fresh'
                                ? 'Verified'
                                : fresh.status === 'stale'
                                  ? 'Stale'
                                  : 'Unavailable'}
                            </span>
                            {order.ambiguityFlags?.length > 0 && (
                              <span className="dco-badge dco-badge--warn">
                                {order.ambiguityFlags.length} editorial flag(s)
                              </span>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </aside>

            <section className="dco-card" aria-labelledby="dco-detail-heading">
              {!selectedOrder ? (
                <p>Select an order from the index to inspect its clauses and sources.</p>
              ) : (
                <>
                  <h2 id="dco-detail-heading">{selectedOrder.title}</h2>
                  <div className="dco-badges" style={{ marginBottom: '0.6rem' }}>
                    <span className="dco-badge dco-badge--info">
                      {selectedOrder.jurisdictionLevel.toUpperCase()}
                    </span>
                    <span className="dco-badge">{selectedOrder.financialYear}</span>
                    <span
                      className={`dco-badge ${
                        selectedEffectiveStatus === 'superseded'
                          ? 'dco-badge--superseded'
                          : 'dco-badge--fresh'
                      }`}
                    >
                      Status: {selectedEffectiveStatus.replaceAll('_', ' ')}
                    </span>
                    <span
                      className={`dco-badge ${
                        selectedFreshness?.status === 'fresh'
                          ? 'dco-badge--fresh'
                          : selectedFreshness?.status === 'stale'
                            ? 'dco-badge--stale'
                            : 'dco-badge--unavailable'
                      }`}
                    >
                      {selectedFreshness?.label}
                    </span>
                  </div>

                  {selectedFreshness?.status === 'stale' && (
                    <div className="dco-banner dco-banner--warn" role="alert">
                      <strong>Stale source verification warning</strong>
                      <p>
                        This record was last verified on {selectedOrder.lastVerifiedDate}. Re-check
                        the official portal before citing it for an active claim.
                      </p>
                    </div>
                  )}

                  {selectedFreshness?.status === 'unavailable' && (
                    <div className="dco-banner dco-banner--danger" role="alert">
                      <strong>Live source unavailable</strong>
                      <p>
                        Local/live office schedules and contact numbers are not connected here. This
                        tool refuses to invent availability or phone numbers — verify directly on
                        your official district portal or dial 112 for emergencies.
                      </p>
                    </div>
                  )}

                  {selectedOrder.isRetrospective && selectedOrder.retrospectiveNote && (
                    <div className="dco-banner dco-banner--warn">
                      <strong>Retrospective boundary notice</strong>
                      <p>{selectedOrder.retrospectiveNote}</p>
                    </div>
                  )}

                  {selectedOrder.status === 'superseded' && selectedOrder.supersededById && (
                    <div className="dco-banner dco-banner--danger">
                      <strong>Superseded historical order</strong>
                      <p>
                        Retained for financial-year comparison and pre-revision claims only.{' '}
                        <button
                          type="button"
                          className="dco-btn"
                          onClick={() => setSelectedId(selectedOrder.supersededById)}
                        >
                          Open superseding order
                        </button>
                      </p>
                    </div>
                  )}

                  <dl className="dco-meta-grid">
                    <div>
                      <dt>Order / reference number</dt>
                      <dd>{selectedOrder.orderNumber}</dd>
                    </div>
                    <div>
                      <dt>Issuing authority</dt>
                      <dd>{selectedOrder.issuingAuthority}</dd>
                    </div>
                    <div>
                      <dt>Jurisdiction</dt>
                      <dd>{selectedOrder.jurisdictionLabel}</dd>
                    </div>
                    <div>
                      <dt>Publication date</dt>
                      <dd>{selectedOrder.publicationDate}</dd>
                    </div>
                    <div>
                      <dt>Effective period</dt>
                      <dd>
                        {selectedOrder.effectiveDate}
                        {selectedOrder.effectiveEndDate
                          ? ` to ${selectedOrder.effectiveEndDate}`
                          : ' onwards'}
                      </dd>
                    </div>
                    <div>
                      <dt>Last verified date</dt>
                      <dd>{selectedOrder.lastVerifiedDate}</dd>
                    </div>
                    <div>
                      <dt>Official source URL</dt>
                      <dd>
                        <a href={selectedOrder.sourceUrl} target="_blank" rel="noreferrer">
                          {selectedOrder.sourcePortalName}
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt>Nominal basis</dt>
                      <dd>{selectedOrder.nominalBasis}</dd>
                    </div>
                  </dl>

                  <section aria-label="Plain-language local language summary" className="dco-banner">
                    <div className="dco-lang-bar dco-no-print">
                      <label htmlFor="dco-lang-select">
                        <strong>Plain-language summary language:</strong>
                      </label>
                      <select
                        id="dco-lang-select"
                        value={language}
                        onChange={(e) => setLanguage(e.target.value)}
                      >
                        {SUPPORTED_LANGUAGES.map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.nativeLabel} ({lang.label})
                          </option>
                        ))}
                      </select>
                      {langValidationMeta && (
                        <span
                          className={`dco-badge ${
                            summaryEntry?.validationStatus === 'verified_editorial'
                              ? 'dco-badge--fresh'
                              : 'dco-badge--warn'
                          }`}
                        >
                          {langValidationMeta.label}
                        </span>
                      )}
                    </div>
                    {summaryEntry && (
                      <>
                        <p style={{ color: 'var(--text-primary)' }}>{summaryEntry.text}</p>
                        <p className="dco-muted">
                          Translation status: {langValidationMeta?.description}{' '}
                          {summaryEntry.reviewerNote}
                        </p>
                      </>
                    )}
                  </section>

                  <div className="dco-tabs dco-no-print" role="tablist" aria-label="Order details">
                    {DETAIL_TABS.map((tab, idx) => (
                      <button
                        key={tab.id}
                        ref={(el) => {
                          tabRefs.current[tab.id] = el;
                        }}
                        type="button"
                        role="tab"
                        id={`dco-tab-${tab.id}`}
                        aria-selected={activeTab === tab.id}
                        aria-controls={`dco-panel-${tab.id}`}
                        tabIndex={activeTab === tab.id ? 0 : -1}
                        className="dco-tab"
                        onClick={() => setActiveTab(tab.id)}
                        onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {activeTab === 'categories' && (
                    <div
                      id="dco-panel-categories"
                      role="tabpanel"
                      aria-labelledby="dco-tab-categories"
                    >
                      <h3>Beneficiary categories &amp; assistance ceilings</h3>
                      <div className="dco-table-wrap">
                        <table className="dco-table">
                          <caption>
                            Exact source-referenced ceilings ({selectedOrder.financialYear})
                          </caption>
                          <thead>
                            <tr>
                              <th scope="col">Category</th>
                              <th scope="col">Beneficiary group</th>
                              <th scope="col">Ceiling / basis</th>
                              <th scope="col">Component</th>
                              <th scope="col">Exact source reference</th>
                            </tr>
                          </thead>
                          <tbody>
                            {selectedOrder.categories.map((cat) => (
                              <tr key={cat.id}>
                                <td>
                                  <strong>{cat.label}</strong>
                                </td>
                                <td>{cat.beneficiaryGroup}</td>
                                <td>
                                  <div>{cat.amountDisplay}</div>
                                  <div className="dco-muted">{cat.unit}</div>
                                </td>
                                <td>{cat.component}</td>
                                <td>
                                  <div>{cat.sourceRef}</div>
                                  <a
                                    href={selectedOrder.sourceUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    Verify source
                                  </a>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <h3>Central, State &amp; Local assistance component breakdown</h3>
                      <div className="dco-components-grid">
                        {Object.entries(COMPONENT_TYPES).map(([key, meta]) => (
                          <article key={key} className="dco-component-box">
                            <h4>{meta.label}</h4>
                            <p className="dco-muted">{meta.description}</p>
                            <p>{selectedOrder.components?.[key] || 'Confirm in official order.'}</p>
                          </article>
                        ))}
                      </div>

                      {overlaps.length > 0 && (
                        <>
                          <h3>Overlapping assistance category warnings</h3>
                          {overlaps.map((rule) => (
                            <article
                              key={rule.id}
                              className={`dco-banner ${
                                rule.severity === 'warning' ? 'dco-banner--warn' : ''
                              }`}
                            >
                              <strong>{rule.title}</strong>
                              <p>{rule.summary}</p>
                              <p className="dco-muted">
                                Ref: {rule.sourceRef} ·{' '}
                                <a href={rule.sourceUrl} target="_blank" rel="noreferrer">
                                  Official portal
                                </a>
                              </p>
                            </article>
                          ))}
                        </>
                      )}
                    </div>
                  )}

                  {activeTab === 'eligibility' && (
                    <div
                      id="dco-panel-eligibility"
                      role="tabpanel"
                      aria-labelledby="dco-tab-eligibility"
                    >
                      <h3>Eligibility conditions from order</h3>
                      <ul>
                        {selectedOrder.eligibilityConditions.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                      <h3>Required evidence &amp; verification records</h3>
                      <ul>
                        {selectedOrder.requiredEvidence.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                      {selectedOrder.ambiguityFlags?.length > 0 && (
                        <>
                          <h3>Ambiguous clauses flagged for expert editorial review</h3>
                          {selectedOrder.ambiguityFlags.map((flag) => (
                            <article key={flag.id} className="dco-banner dco-banner--warn">
                              <strong>{flag.clause}</strong>
                              <p>{flag.reason}</p>
                              <p className="dco-muted">
                                Flagged: {flag.flaggedDate} · Status: {flag.status}
                              </p>
                            </article>
                          ))}
                        </>
                      )}
                    </div>
                  )}

                  {activeTab === 'amendments' && amendmentChain && (
                    <div
                      id="dco-panel-amendments"
                      role="tabpanel"
                      aria-labelledby="dco-tab-amendments"
                    >
                      <h3>Supersession &amp; amendment chain (tracked separately)</h3>
                      <div className="dco-chain">
                        {amendmentChain.predecessors.map((ord) => (
                          <article key={ord.id} className="dco-chain-item">
                            <span className="dco-badge dco-badge--superseded">Earlier order</span>{' '}
                            <strong>{ord.shortTitle}</strong> ({ord.orderNumber}, {ord.effectiveDate})
                            <div>
                              <button
                                type="button"
                                className="dco-btn"
                                style={{ marginTop: '0.4rem' }}
                                onClick={() => setSelectedId(ord.id)}
                              >
                                View earlier order
                              </button>
                            </div>
                          </article>
                        ))}
                        <article className="dco-chain-item" style={{ borderColor: 'var(--accent-main)' }}>
                          <span className="dco-badge dco-badge--info">Selected order</span>{' '}
                          <strong>{selectedOrder.shortTitle}</strong> ({selectedOrder.orderNumber},{' '}
                          {selectedOrder.effectiveDate})
                        </article>
                        {amendmentChain.amendments.map((ord) => (
                          <article key={ord.id} className="dco-chain-item">
                            <span className="dco-badge dco-badge--warn">
                              Companion / amending window
                            </span>{' '}
                            <strong>{ord.shortTitle}</strong> ({ord.orderNumber}, {ord.effectiveDate})
                            <div>
                              <button
                                type="button"
                                className="dco-btn"
                                style={{ marginTop: '0.4rem' }}
                                onClick={() => setSelectedId(ord.id)}
                              >
                                View amending circular
                              </button>
                            </div>
                          </article>
                        ))}
                        {amendmentChain.successors.map((ord) => (
                          <article key={ord.id} className="dco-chain-item">
                            <span className="dco-badge dco-badge--fresh">Superseding order</span>{' '}
                            <strong>{ord.shortTitle}</strong> ({ord.orderNumber}, {ord.effectiveDate})
                            <div>
                              <button
                                type="button"
                                className="dco-btn"
                                style={{ marginTop: '0.4rem' }}
                                onClick={() => setSelectedId(ord.id)}
                              >
                                View superseding order
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>

                      <h3>Correction &amp; editorial history</h3>
                      <ul>
                        {selectedOrder.correctionHistory.map((entry, idx) => (
                          <li key={`${entry.date}-${idx}`}>
                            <strong>{entry.date}</strong> [{entry.type}]: {entry.note}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {activeTab === 'steps' && (
                    <div id="dco-panel-steps" role="tabpanel" aria-labelledby="dco-tab-steps">
                      <h3>Plain-language application &amp; verification steps</h3>
                      <ol>
                        {selectedOrder.applicationSteps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>

                      <h3>Official contact &amp; grievance routes (delayed or rejected claims)</h3>
                      <div className="dco-chain">
                        {OFFICIAL_GRIEVANCE_ROUTES.filter((r) =>
                          (selectedOrder.contactRoutes || []).includes(r.id)
                        ).map((route) => (
                          <article key={route.id} className="dco-chain-item">
                            <span className="dco-badge dco-badge--info">{route.level}</span>{' '}
                            <strong>{route.authority}</strong>
                            <p style={{ margin: '0.35rem 0' }}>{route.purpose}</p>
                            <p className="dco-muted" style={{ margin: '0.25rem 0' }}>
                              {route.note}
                            </p>
                            <a href={route.url} target="_blank" rel="noreferrer">
                              {route.url}
                            </a>
                          </article>
                        ))}
                      </div>

                      <h3>Optional private preparation notes (stay in browser memory)</h3>
                      <div className="dco-field">
                        <label htmlFor="dco-prep-notes">
                          Personal notes (never enter Aadhaar, PAN, bank account numbers, OTPs, or phone numbers)
                        </label>
                        <textarea
                          id="dco-prep-notes"
                          rows={3}
                          value={prepNotes}
                          onChange={(e) => setPrepNotes(e.target.value)}
                          placeholder="e.g. Confirm whether panchnama acknowledgement was issued for our survey date."
                        />
                      </div>
                      {sensitiveMatches.length > 0 && (
                        <div className="dco-banner dco-banner--danger" role="alert" style={{ marginTop: '0.6rem' }}>
                          <strong>Sensitive identifier detected: {sensitiveMatches.join(', ')}</strong>
                          <p>
                            Remove personal identifiers immediately. Any downloaded summary
                            automatically redacts these patterns.
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === 'compare' && (
                    <div id="dco-panel-compare" role="tabpanel" aria-labelledby="dco-tab-compare">
                      <h3>Compare revised rates across financial years</h3>
                      <div className="dco-filters dco-no-print">
                        <div className="dco-field">
                          <label htmlFor="dco-compare-base">Baseline / earlier order</label>
                          <select
                            id="dco-compare-base"
                            value={compareBaseId}
                            onChange={(e) => setCompareBaseId(e.target.value)}
                          >
                            {orders.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.shortTitle} ({o.financialYear})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="dco-field">
                          <label htmlFor="dco-compare-target">Revised / compared order</label>
                          <select
                            id="dco-compare-target"
                            value={compareTargetId}
                            onChange={(e) => setCompareTargetId(e.target.value)}
                          >
                            {orders.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.shortTitle} ({o.financialYear})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {comparison.ok && (
                        <>
                          <div
                            className={`dco-banner ${
                              comparison.mixingBlocked ? 'dco-banner--warn' : ''
                            }`}
                            style={{ marginTop: '0.8rem' }}
                          >
                            <strong>
                              {comparison.mixingBlocked
                                ? 'Nominal amounts separated by financial year'
                                : 'Same financial year comparison'}
                            </strong>
                            <p>{comparison.nominalWarning}</p>
                          </div>
                          <div className="dco-table-wrap">
                            <table className="dco-table">
                              <caption>
                                {comparison.baseMeta.financialYear} vs.{' '}
                                {comparison.revisedMeta.financialYear} (no cross-year sums)
                              </caption>
                              <thead>
                                <tr>
                                  <th scope="col">Category</th>
                                  <th scope="col">Unit</th>
                                  <th scope="col">
                                    {comparison.baseMeta.shortTitle} ({comparison.baseMeta.financialYear})
                                  </th>
                                  <th scope="col">
                                    {comparison.revisedMeta.shortTitle} ({comparison.revisedMeta.financialYear})
                                  </th>
                                  <th scope="col">Revision note (nominal only)</th>
                                </tr>
                              </thead>
                              <tbody>
                                {comparison.rows.map((row) => (
                                  <tr key={row.categoryId}>
                                    <td>{row.label}</td>
                                    <td>{row.unit}</td>
                                    <td>
                                      {row.base ? (
                                        <>
                                          <div>{row.base.display}</div>
                                          <div className="dco-muted">{row.base.sourceRef}</div>
                                        </>
                                      ) : (
                                        'Not listed'
                                      )}
                                    </td>
                                    <td>
                                      {row.revised ? (
                                        <>
                                          <div>{row.revised.display}</div>
                                          <div className="dco-muted">{row.revised.sourceRef}</div>
                                        </>
                                      ) : (
                                        'Not listed'
                                      )}
                                    </td>
                                    <td>{row.changeLabel}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  <section className="dco-card" style={{ marginTop: '1rem', marginBottom: 0 }}>
                    <h3>Citation &amp; printable summary</h3>
                    <p>{formatCitation(selectedOrder, asOfDate)}</p>
                    <div className="dco-actions dco-no-print">
                      <button type="button" className="dco-btn dco-btn--primary" onClick={handleExportSummary}>
                        Download text summary
                      </button>
                      <button type="button" className="dco-btn" onClick={handlePrint}>
                        Print this order
                      </button>
                    </div>
                  </section>
                </>
              )}
            </section>
          </div>
        </>
      )}
    </main>
  );
}
