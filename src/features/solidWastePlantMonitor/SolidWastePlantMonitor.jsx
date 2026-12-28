/**
 * @file SolidWastePlantMonitor.jsx
 * @description Main responsive, accessible workspace for the District Solid Waste
 * Processing Plant Capacity, Legacy Waste and Remediation Monitor (#6477).
 *
 * Reuses StandardPageHeader and AsyncStatePanel (LoadingState, EmptyState, ErrorState).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DEFAULT_AS_OF_DATE,
  DEMO_FACILITY_RECORDS,
  FACILITY_TYPES,
  JURISDICTION_RULES,
  JURISDICTION_TIERS,
  OFFICIAL_SOURCE_REFERENCES,
  STALE_AFTER_DAYS,
  STATE_OPTIONS,
  VERIFICATION_STATUSES,
} from './catalog.js';
import {
  computeFacilityMetrics,
  filterRecords,
  groupRulesByJurisdiction,
  summarizeMonitorHealth,
} from './engine.js';
import { safeHttpUrl } from './privacy.js';
import { getCopy, SUPPORTED_LOCALES, SWM_GLOSSARY } from './translations.js';
import AuthorityAndStepsGuide from './AuthorityAndStepsGuide.jsx';
import './workspace.css';

const TAB_KEYS = ['monitor', 'inspections', 'authority', 'rules', 'sources', 'glossary'];

const INITIAL_FILTERS = {
  query: '',
  state: 'all',
  district: 'all',
  facilityType: 'all',
  verificationStatus: 'all',
  onlyFlagged: false,
};

function statusBadgeClass(status) {
  if (status === 'verified' || status === 'closed' || status === 'completed') {
    return 'swm-badge swm-badge--verified';
  }
  if (status === 'unavailable' || status === 'conflicting' || status === 'open' || status === 'delayed' || status === 'high') {
    return 'swm-badge swm-badge--danger';
  }
  if (status === 'superseded') {
    return 'swm-badge swm-badge--superseded';
  }
  return 'swm-badge swm-badge--warning';
}

function statusPrefix(status) {
  if (status === 'verified' || status === 'closed' || status === 'completed') return '✓ ';
  if (status === 'unavailable' || status === 'conflicting' || status === 'open' || status === 'delayed') return '! ';
  if (status === 'superseded') return '↺ ';
  return '△ ';
}

function formatNumber(val, suffix = '') {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 'Not disclosed';
  return `${val.toLocaleString('en-IN')}${suffix ? ` ${suffix}` : ''}`;
}

function facilityTypeLabel(typeId) {
  return FACILITY_TYPES.find((t) => t.id === typeId)?.label || typeId;
}

export default function SolidWastePlantMonitor({
  initialLoadState = 'ready',
  asOfDate = DEFAULT_AS_OF_DATE,
  initialDraftState = null,
}) {
  const [locale, setLocale] = useState('en');
  const [activeTab, setActiveTab] = useState('monitor');
  const [loadState, setLoadState] = useState(initialLoadState);
  const [retryCount, setRetryCount] = useState(0);
  const [simulateOffline, setSimulateOffline] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [ruleStateFilter, setRuleStateFilter] = useState('all');
  const tabRefs = useRef([]);

  const copy = useMemo(() => getCopy(locale), [locale]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const offlineActive = simulateOffline || !isOnline;

  const districtOptions = useMemo(() => {
    if (filters.state === 'all') {
      return [...new Set(DEMO_FACILITY_RECORDS.map((r) => r.district))];
    }
    return [...new Set(DEMO_FACILITY_RECORDS.filter((r) => r.state === filters.state).map((r) => r.district))];
  }, [filters.state]);

  const filteredRecords = useMemo(
    () => filterRecords(DEMO_FACILITY_RECORDS, filters, asOfDate),
    [filters, asOfDate],
  );

  const health = useMemo(
    () => summarizeMonitorHealth(DEMO_FACILITY_RECORDS, asOfDate),
    [asOfDate],
  );

  const inspectionRows = useMemo(
    () =>
      filteredRecords.flatMap((rec) =>
        (rec.inspections || []).map((insp) => ({
          ...insp,
          facilityName: rec.facilityName,
          state: rec.state,
          district: rec.district,
          verificationStatus: rec.verificationStatus,
          sourceUrl: rec.regulatorSourceUrl || rec.sourceUrl,
          lastVerifiedAt: rec.lastVerifiedAt,
        })),
      ),
    [filteredRecords],
  );

  const groupedRules = useMemo(
    () => groupRulesByJurisdiction(JURISDICTION_RULES, ruleStateFilter),
    [ruleStateFilter],
  );

  const handleFilterChange = (field, value) => {
    setFilters((prev) => {
      if (field === 'state') return { ...prev, state: value, district: 'all' };
      return { ...prev, [field]: value };
    });
  };

  const handleResetFilters = () => setFilters(INITIAL_FILTERS);

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setLoadState('ready');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(TAB_KEYS[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <main className="swm-page" data-testid="solid-waste-plant-monitor">
      <div className="swm-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          title={copy.title}
          subtitle={copy.subtitle}
          align="left"
          maxWidth="920px"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Solid Waste Plant & Remediation Monitor' },
          ]}
        >
          <div className="swm-toolbar">
            <label className="swm-inline-control" htmlFor="swm-locale">
              <span>{copy.languageLabel}</span>
              <select
                id="swm-locale"
                value={locale}
                onChange={(e) => setLocale(e.target.value)}
              >
                {SUPPORTED_LOCALES.map((loc) => (
                  <option key={loc.code} value={loc.code}>
                    {loc.label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className="swm-btn"
              aria-pressed={simulateOffline}
              onClick={() => setSimulateOffline((v) => !v)}
            >
              {copy.simulateOffline}: {simulateOffline ? 'On' : 'Off'}
            </button>

            <button
              type="button"
              className="swm-btn"
              onClick={() => {
                if (typeof window !== 'undefined' && typeof window.print === 'function') {
                  window.print();
                }
              }}
            >
              {copy.printSummary}
            </button>
          </div>
        </StandardPageHeader>

        <section className="swm-banner swm-banner--info" role="note" aria-label={copy.disclaimerTitle}>
          <strong>{copy.disclaimerTitle}: </strong>
          {copy.disclaimerBody}
          <div className="swm-banner-meta">
            <span>Reference date: {asOfDate}</span>
            <span>Stale threshold: &gt;{STALE_AFTER_DAYS} days</span>
            <span>Data kind: illustrative_demo + official_reference</span>
          </div>
        </section>

        {offlineActive && (
          <div className="swm-banner swm-banner--warning" role="status" aria-live="polite">
            {copy.offlineBanner}
          </div>
        )}

        <section className="swm-metrics-grid" aria-label="Active dataset summary">
          <div className="swm-metric-card">
            <span className="swm-metric-label">{copy.metrics.activeRecords}</span>
            <strong className="swm-metric-value">{health.activeRecords}</strong>
            <span className="swm-metric-sub">{health.supersededRecords} superseded excluded</span>
          </div>
          <div className="swm-metric-card">
            <span className="swm-metric-label">{copy.metrics.designCapacity}</span>
            <strong className="swm-metric-value">{formatNumber(health.designCapacityTpd, 'TPD')}</strong>
            <span className="swm-metric-sub">Sum of non-superseded demo plants</span>
          </div>
          <div className="swm-metric-card">
            <span className="swm-metric-label">{copy.metrics.legacyRemediated}</span>
            <strong className="swm-metric-value">{formatNumber(health.legacyRemediatedMt, 'MT')}</strong>
            <span className="swm-metric-sub">
              of {formatNumber(health.legacyBaselineMt, 'MT')} reported baseline
            </span>
          </div>
          <div className="swm-metric-card">
            <span className="swm-metric-label">{copy.metrics.attentionNeeded}</span>
            <strong className="swm-metric-value">{health.attentionCount}</strong>
            <span className="swm-metric-sub">{health.openInspections} open inspection note(s)</span>
          </div>
        </section>

        <div className="swm-tabs" role="tablist" aria-label="Solid waste monitor sections">
          {TAB_KEYS.map((key, index) => {
            const selected = activeTab === key;
            return (
              <button
                key={key}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`swm-tab-${key}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`swm-panel-${key}`}
                tabIndex={selected ? 0 : -1}
                className={`swm-tab${selected ? ' swm-tab--active' : ''}`}
                onClick={() => setActiveTab(key)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {copy.tabs[key]}
              </button>
            );
          })}
        </div>

        <section
          id={`swm-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`swm-tab-${activeTab}`}
        >
          {loadState === 'loading' ? (
            <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
          ) : loadState === 'error' ? (
            <ErrorState
              title={copy.errorTitle}
              message={copy.errorMessage}
              errorCode="SWM_LOCAL_DATA_ERR"
              onRetry={handleRetry}
              retryLabel={copy.retry}
              retryCount={retryCount}
            />
          ) : activeTab === 'monitor' ? (
            <div className="swm-stack">
              <section className="swm-card" aria-label="Filter facilities">
                <div className="swm-filter-grid">
                  <div className="swm-field">
                    <label htmlFor="swm-search">{copy.filters.search}</label>
                    <input
                      id="swm-search"
                      type="search"
                      value={filters.query}
                      onChange={(e) => handleFilterChange('query', e.target.value)}
                      placeholder="Pune, compost, legacy, Form IV..."
                    />
                  </div>
                  <div className="swm-field">
                    <label htmlFor="swm-filter-state">{copy.filters.state}</label>
                    <select
                      id="swm-filter-state"
                      value={filters.state}
                      onChange={(e) => handleFilterChange('state', e.target.value)}
                    >
                      <option value="all">{copy.filters.all}</option>
                      {STATE_OPTIONS.map((s) => (
                        <option key={s.name} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="swm-field">
                    <label htmlFor="swm-filter-district">{copy.filters.district}</label>
                    <select
                      id="swm-filter-district"
                      value={filters.district}
                      onChange={(e) => handleFilterChange('district', e.target.value)}
                    >
                      <option value="all">{copy.filters.all}</option>
                      {districtOptions.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="swm-field">
                    <label htmlFor="swm-filter-type">{copy.filters.facilityType}</label>
                    <select
                      id="swm-filter-type"
                      value={filters.facilityType}
                      onChange={(e) => handleFilterChange('facilityType', e.target.value)}
                    >
                      <option value="all">{copy.filters.all}</option>
                      {FACILITY_TYPES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="swm-field">
                    <label htmlFor="swm-filter-status">{copy.filters.verificationStatus}</label>
                    <select
                      id="swm-filter-status"
                      value={filters.verificationStatus}
                      onChange={(e) => handleFilterChange('verificationStatus', e.target.value)}
                    >
                      <option value="all">{copy.filters.all}</option>
                      {VERIFICATION_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="swm-filter-actions">
                  <label className="swm-checkbox">
                    <input
                      type="checkbox"
                      checked={filters.onlyFlagged}
                      onChange={(e) => handleFilterChange('onlyFlagged', e.target.checked)}
                    />
                    <span>{copy.filters.onlyFlagged}</span>
                  </label>
                  <button type="button" className="swm-btn" onClick={handleResetFilters}>
                    {copy.filters.reset}
                  </button>
                </div>
              </section>

              {filteredRecords.length === 0 ? (
                <EmptyState
                  title={copy.emptyTitle}
                  message={copy.emptyMessage}
                  actionLabel={copy.filters.reset}
                  onAction={handleResetFilters}
                  provenanceNote="Showing illustrative sample dataset (no live government feed connected)."
                />
              ) : (
                <div className="swm-records-list">
                  {filteredRecords.map((rec) => {
                    const metrics = computeFacilityMetrics(rec, asOfDate);
                    const primaryHref = safeHttpUrl(rec.sourceUrl);
                    const regulatorHref = safeHttpUrl(rec.regulatorSourceUrl);
                    const cap = rec.capacity || {};
                    const leg = rec.legacyWaste || {};

                    return (
                      <article key={rec.id} className="swm-card swm-record-card">
                        <header className="swm-record-header">
                          <div>
                            <div className="swm-badge-row">
                              <span className={statusBadgeClass(rec.verificationStatus)}>
                                {statusPrefix(rec.verificationStatus)}
                                {rec.verificationStatus}
                              </span>
                              <span className="swm-badge swm-badge--neutral">
                                {rec.dataKind} · {rec.version}
                              </span>
                              {metrics.freshness.status === 'stale' && (
                                <span className="swm-badge swm-badge--warning">
                                  △ stale ({metrics.freshness.ageDays}d)
                                </span>
                              )}
                            </div>
                            <h2 className="swm-record-title">{rec.facilityName}</h2>
                            <p className="swm-muted">
                              {rec.state} · {rec.district} · {rec.zoneOrWard} — {facilityTypeLabel(rec.facilityType)}
                            </p>
                          </div>
                          <div className="swm-record-meta">
                            <div>
                              <strong>{copy.reportingPeriod}:</strong> {rec.reportingPeriod}
                            </div>
                            <div>
                              <strong>{copy.sourceLastVerified}:</strong> {rec.lastVerifiedAt || copy.notDisclosed}
                            </div>
                          </div>
                        </header>

                        <p>{rec.plainLanguageNote}</p>

                        {rec.conflictNote && (
                          <div className="swm-banner swm-banner--danger" role="note">
                            <strong>Conflicting disclosure notice: </strong>
                            {rec.conflictNote}
                          </div>
                        )}

                        {rec.missingFieldsNote && (
                          <div className="swm-banner swm-banner--warning" role="note">
                            <strong>Missing / incomplete data: </strong>
                            {rec.missingFieldsNote}
                          </div>
                        )}

                        <div className="swm-detail-grid">
                          <div className="swm-subcard">
                            <h3>Capacity, Intake &amp; Outcomes</h3>
                            <dl className="swm-dl">
                              <div>
                                <dt>Design capacity</dt>
                                <dd>{formatNumber(cap.designCapacityTpd, 'TPD')}</dd>
                              </div>
                              <div>
                                <dt>Waste received</dt>
                                <dd>
                                  {formatNumber(cap.wasteReceivedTpd, 'TPD')}
                                  {metrics.utilizationPct !== null && (
                                    <span className="swm-muted"> ({metrics.utilizationPct}%)</span>
                                  )}
                                </dd>
                              </div>
                              <div>
                                <dt>Total processed</dt>
                                <dd>{formatNumber(cap.processedTpd, 'TPD')}</dd>
                              </div>
                              <div>
                                <dt>Rejects / inerts to landfill</dt>
                                <dd>{formatNumber(cap.rejectsToLandfillTpd, 'TPD')}</dd>
                              </div>
                              <div>
                                <dt>Compost / RDF / Recyclables</dt>
                                <dd>
                                  {formatNumber(cap.compostOutputTpd)} / {formatNumber(cap.rdfOutputTpd)} /{' '}
                                  {formatNumber(cap.recyclablesOutputTpd)} TPD
                                </dd>
                              </div>
                              <div>
                                <dt>Mass-balance check</dt>
                                <dd>
                                  {metrics.massBalanceStatus === 'balanced' && '✓ Balanced within 5%'}
                                  {metrics.massBalanceStatus === 'unaccounted_gap' &&
                                    `△ Gap: ${metrics.massBalanceGapTpd} TPD (${metrics.massBalanceGapPct}%)`}
                                  {metrics.massBalanceStatus === 'over_reported' &&
                                    `! Over-reported by ${Math.abs(metrics.massBalanceGapTpd)} TPD`}
                                  {metrics.massBalanceStatus === 'incomplete' && '△ Incomplete (missing data)'}
                                </dd>
                              </div>
                            </dl>
                            {metrics.utilizationPct !== null && (
                              <div
                                className="swm-bar"
                                role="img"
                                aria-label={`Capacity utilization ${metrics.utilizationPct} percent`}
                              >
                                <div
                                  className={`swm-bar-fill${metrics.overCapacity ? ' swm-bar-fill--danger' : ''}`}
                                  style={{ width: `${Math.min(100, Math.max(0, metrics.utilizationPct))}%` }}
                                />
                              </div>
                            )}
                            {cap.unitNote && <p className="swm-small-note">{cap.unitNote}</p>}
                          </div>

                          <div className="swm-subcard">
                            <h3>Legacy Waste &amp; Remediation</h3>
                            <p className="swm-small-note">
                              <strong>Site:</strong> {leg.siteLabel || copy.notDisclosed} ·{' '}
                              <strong>Survey date:</strong> {leg.surveyDate || copy.notDisclosed}
                            </p>
                            <dl className="swm-dl">
                              <div>
                                <dt>Baseline quantity</dt>
                                <dd>{formatNumber(leg.baselineQuantityMt, leg.measurementUnit || 'MT')}</dd>
                              </div>
                              <div>
                                <dt>Remediated / cleared</dt>
                                <dd>
                                  {formatNumber(leg.remediatedQuantityMt, leg.measurementUnit || 'MT')}
                                  {metrics.legacyProgressPct !== null && (
                                    <span className="swm-muted"> ({metrics.legacyProgressPct}%)</span>
                                  )}
                                </dd>
                              </div>
                              <div>
                                <dt>Balance remaining</dt>
                                <dd>{formatNumber(metrics.legacyBalanceMt, leg.measurementUnit || 'MT')}</dd>
                              </div>
                              <div>
                                <dt>Land reclaimed</dt>
                                <dd>
                                  {formatNumber(leg.reclaimedAreaAcres, 'acres')} /{' '}
                                  {formatNumber(leg.totalAreaAcres, 'acres')}
                                </dd>
                              </div>
                              <div>
                                <dt>Target completion</dt>
                                <dd>{leg.targetCompletionPeriod || copy.notDisclosed}</dd>
                              </div>
                            </dl>
                            {metrics.legacyProgressPct !== null && (
                              <div
                                className="swm-bar"
                                role="img"
                                aria-label={`Legacy remediation progress ${metrics.legacyProgressPct} percent`}
                              >
                                <div
                                  className="swm-bar-fill swm-bar-fill--verified"
                                  style={{ width: `${Math.min(100, Math.max(0, metrics.legacyProgressPct))}%` }}
                                />
                              </div>
                            )}
                            {Array.isArray(leg.milestones) && leg.milestones.length > 0 && (
                              <ul className="swm-milestone-list">
                                {leg.milestones.map((m) => (
                                  <li key={m.id}>
                                    <span className={statusBadgeClass(m.status)}>
                                      {statusPrefix(m.status)}
                                      {m.status}
                                    </span>{' '}
                                    <span>{m.label}</span>{' '}
                                    <span className="swm-muted">({m.duePeriod})</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>

                        {metrics.flags.length > 0 && (
                          <ul className="swm-flag-list" aria-label="Data quality flags">
                            {metrics.flags.map((f) => (
                              <li key={f.code} className={`swm-flag swm-flag--${f.severity}`}>
                                {f.message}
                              </li>
                            ))}
                          </ul>
                        )}

                        <footer className="swm-record-footer">
                          <span>
                            <strong>Authority:</strong> {rec.ulbName} · {rec.department}
                          </span>
                          <div className="swm-link-row">
                            {primaryHref ? (
                              <a href={primaryHref} target="_blank" rel="noopener noreferrer" className="swm-link">
                                ULB / Source portal ↗
                              </a>
                            ) : (
                              <span className="swm-badge swm-badge--danger">! {copy.noSourceLink}</span>
                            )}
                            {regulatorHref && (
                              <a href={regulatorHref} target="_blank" rel="noopener noreferrer" className="swm-link">
                                {rec.regulatorName} ↗
                              </a>
                            )}
                          </div>
                        </footer>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          ) : activeTab === 'inspections' ? (
            <section className="swm-card" aria-labelledby="swm-inspections-heading">
              <h2 id="swm-inspections-heading" className="swm-section-title">
                Published Inspection Findings (Illustrative Summaries)
              </h2>
              <p className="swm-muted">
                These summaries illustrate how inspection dates, corrective actions, and follow-up dates are tracked without issuing legal compliance verdicts.
              </p>
              {inspectionRows.length === 0 ? (
                <EmptyState
                  title="No inspection findings match your current filters"
                  message="Reset filters on the Plants & Legacy Data tab to see all illustrative inspection summaries."
                  actionLabel={copy.filters.reset}
                  onAction={handleResetFilters}
                />
              ) : (
                <div className="swm-table-wrap">
                  <table className="swm-table">
                    <thead>
                      <tr>
                        <th scope="col">Facility &amp; District</th>
                        <th scope="col">Inspecting Body / Date</th>
                        <th scope="col">Observation Summary</th>
                        <th scope="col">Corrective Status</th>
                        <th scope="col">Follow-up Due</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inspectionRows.map((row) => {
                        const href = safeHttpUrl(row.sourceUrl);
                        return (
                          <tr key={row.id}>
                            <td>
                              <strong>{row.facilityName}</strong>
                              <div className="swm-muted">
                                {row.district}, {row.state}
                              </div>
                            </td>
                            <td>
                              <div>{row.inspectingBody}</div>
                              <div className="swm-muted">{row.inspectedAt}</div>
                            </td>
                            <td>
                              <div>{row.summary}</div>
                              {href && (
                                <a href={href} target="_blank" rel="noopener noreferrer" className="swm-link">
                                  Regulator portal ↗
                                </a>
                              )}
                            </td>
                            <td>
                              <span className={statusBadgeClass(row.correctiveStatus)}>
                                {statusPrefix(row.correctiveStatus)}
                                {row.correctiveStatus}
                              </span>
                            </td>
                            <td>{row.followUpDue || 'Not disclosed'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ) : activeTab === 'authority' ? (
            <AuthorityAndStepsGuide
              copy={copy}
              asOfDate={asOfDate}
              initialDraftState={initialDraftState}
            />
          ) : activeTab === 'rules' ? (
            <div className="swm-stack">
              <section className="swm-card">
                <div className="swm-filter-actions">
                  <h2 className="swm-section-title">State, District &amp; Department Variations</h2>
                  <label className="swm-inline-control" htmlFor="swm-rule-state">
                    <span>Filter by state</span>
                    <select
                      id="swm-rule-state"
                      value={ruleStateFilter}
                      onChange={(e) => setRuleStateFilter(e.target.value)}
                    >
                      <option value="all">All states</option>
                      {STATE_OPTIONS.map((s) => (
                        <option key={s.name} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </section>
              {JURISDICTION_TIERS.map((tier) => {
                const items = groupedRules[tier.id] || [];
                if (items.length === 0) return null;
                return (
                  <section key={tier.id} className="swm-card">
                    <h3 className="swm-section-title">{tier.label}</h3>
                    <div className="swm-rules-grid">
                      {items.map((rule) => {
                        const href = safeHttpUrl(rule.sourceUrl);
                        return (
                          <article key={rule.id} className="swm-subcard">
                            <span className="swm-badge swm-badge--neutral">{rule.state}</span>
                            <h4>{rule.title}</h4>
                            <p>{rule.summary}</p>
                            <div className="swm-small-note">
                              {rule.authority} · {copy.sourceLastVerified}: {rule.lastVerifiedAt}
                            </div>
                            {href && (
                              <a href={href} target="_blank" rel="noopener noreferrer" className="swm-link">
                                Official source ↗
                              </a>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : activeTab === 'sources' ? (
            <section className="swm-card" aria-labelledby="swm-sources-heading">
              <h2 id="swm-sources-heading" className="swm-section-title">
                Verified Official Government Source Directory
              </h2>
              <p className="swm-muted">
                All external links below point to official Indian government or statutory portals (`official_reference`). Always verify the latest amendment, circular, or tender notice directly on the issuing portal.
              </p>
              <div className="swm-sources-grid">
                {OFFICIAL_SOURCE_REFERENCES.map((src) => {
                  const href = safeHttpUrl(src.url);
                  return (
                    <article key={src.id} className="swm-subcard">
                      <div className="swm-badge-row">
                        <span className="swm-badge swm-badge--verified">✓ official_reference</span>
                        <span className="swm-badge swm-badge--neutral">{src.jurisdiction}</span>
                      </div>
                      <h3>{src.title}</h3>
                      <p>{src.description}</p>
                      <div className="swm-small-note">
                        <strong>{src.authority}</strong> · {copy.sourceLastVerified}: {src.lastVerifiedAt}
                      </div>
                      {href && (
                        <a href={href} target="_blank" rel="noopener noreferrer" className="swm-link">
                          {href} ↗
                        </a>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ) : (
            <section className="swm-card" aria-labelledby="swm-glossary-heading">
              <h2 id="swm-glossary-heading" className="swm-section-title">
                Plain-Language Solid Waste Glossary
              </h2>
              <dl className="swm-glossary-grid">
                {SWM_GLOSSARY.map((entry) => (
                  <div key={entry.term} className="swm-subcard">
                    <dt>
                      <strong>{entry.term}</strong>
                    </dt>
                    <dd>{entry.plain}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </section>
      </div>
    </main>
  );
}
