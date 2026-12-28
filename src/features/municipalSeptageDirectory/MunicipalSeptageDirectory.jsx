/**
 * @file MunicipalSeptageDirectory.jsx
 * @description Main responsive, accessible workspace for Municipal Septage
 * Treatment Facility Service Area and Disposal Receipt Verification (#6476).
 *
 * Reuses StandardPageHeader and AsyncStatePanel (LoadingState, EmptyState, ErrorState).
 */

import { useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DEFAULT_AS_OF_DATE,
  DEMO_FACILITY_RECORDS,
  FACILITY_TYPES,
  OFFICIAL_SOURCE_REFERENCES,
  STALE_AFTER_DAYS,
  STATE_OPTIONS,
  VERIFICATION_STATUSES,
  WASTE_CATEGORIES,
} from './catalog.js';
import {
  evaluateSourceFreshness,
  filterFacilityRecords,
  getDistrictOptions,
  resolveEffectiveStatus,
  summarizeDataHealth,
} from './engine.js';
import { safeHttpUrl } from './privacy.js';
import {
  AuthorityAndProceduresPanel,
  OperatorEscalationPanel,
  ReceiptVerificationPanel,
} from './SeptageGuidancePanels.jsx';
import { getCopy, SEPTAGE_GLOSSARY, SUPPORTED_LOCALES } from './translations.js';
import './workspace.css';

const TAB_KEYS = ['directory', 'authority', 'receipt', 'report', 'sources', 'glossary'];

const INITIAL_FILTERS = {
  query: '',
  state: 'all',
  district: 'all',
  facilityType: 'all',
  wasteCategory: 'all',
  verificationStatus: 'all',
};

function badgeClass(status) {
  if (status === 'verified') return 'msd-badge msd-badge--verified';
  if (status === 'unavailable' || status === 'conflicting') return 'msd-badge msd-badge--danger';
  if (status === 'superseded') return 'msd-badge msd-badge--superseded';
  return 'msd-badge msd-badge--warning';
}

function facilityTypeLabel(id) {
  return FACILITY_TYPES.find((item) => item.id === id)?.label || id;
}

function wasteLabel(id) {
  return WASTE_CATEGORIES.find((item) => item.id === id)?.label || id;
}

export default function MunicipalSeptageDirectory({
  initialRecords = DEMO_FACILITY_RECORDS,
  asOfDate = DEFAULT_AS_OF_DATE,
  initialViewState = 'ready',
  initialTab = 'directory',
}) {
  const [locale, setLocale] = useState('en');
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'directory'
  );
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [viewState, setViewState] = useState(initialViewState);
  const tabRefs = useRef([]);

  const copy = useMemo(() => getCopy(locale), [locale]);
  const districtOptions = useMemo(
    () => getDistrictOptions(initialRecords, filters.state),
    [initialRecords, filters.state]
  );
  const filteredRecords = useMemo(
    () => filterFacilityRecords(initialRecords, filters, asOfDate),
    [initialRecords, filters, asOfDate]
  );
  const stats = useMemo(
    () => summarizeDataHealth(initialRecords, asOfDate),
    [initialRecords, asOfDate]
  );

  function updateFilter(key, value) {
    setFilters((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'state') next.district = 'all';
      return next;
    });
  }

  function resetFilters() {
    setFilters(INITIAL_FILTERS);
  }

  function handleTabKeyDown(event, index) {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const nextIndex = (index + 1) % TAB_KEYS.length;
      setActiveTab(TAB_KEYS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
      setActiveTab(TAB_KEYS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <main className="msd-page" aria-label={copy.title}>
      <div className="msd-container">
        <div className="msd-topbar">
          <p className="msd-meta">
            Reference review date: <strong>{asOfDate}</strong> · Stale threshold: {STALE_AFTER_DAYS} days
          </p>
          <div className="msd-lang-wrap">
            <label htmlFor="msd-locale-select">{copy.languageLabel}</label>
            <select
              id="msd-locale-select"
              value={locale}
              onChange={(e) => setLocale(e.target.value)}
            >
              {SUPPORTED_LOCALES.map((loc) => (
                <option key={loc.id} value={loc.id}>{loc.label}</option>
              ))}
            </select>
          </div>
        </div>

        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          title={copy.title}
          subtitle={copy.subtitle}
          align="left"
          maxWidth="840px"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Municipal Septage Directory' },
          ]}
        />

        <div className="msd-notices">
          <div className="msd-alert msd-alert--info" role="note">
            <strong>{copy.disclosureTitle}:</strong> {copy.disclosureBody}
          </div>
          <div className="msd-alert msd-alert--danger" role="note">
            <strong>{copy.safetyTitle}:</strong> {copy.safetyBody}
          </div>
        </div>

        <div className="msd-tabs" role="tablist" aria-label="Septage directory sections">
          {TAB_KEYS.map((key, index) => (
            <button
              key={key}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`msd-tab-${key}`}
              type="button"
              role="tab"
              aria-selected={activeTab === key}
              aria-controls={`msd-panel-${key}`}
              tabIndex={activeTab === key ? 0 : -1}
              className={`msd-tab${activeTab === key ? ' is-active' : ''}`}
              onClick={() => setActiveTab(key)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {copy.tabs[key]}
            </button>
          ))}
        </div>

        {activeTab === 'directory' && (
          <section
            id="msd-panel-directory"
            role="tabpanel"
            aria-labelledby="msd-tab-directory"
            className="msd-stack"
          >
            <div className="msd-stats" aria-label="Directory data freshness summary">
              <div className="msd-stat">
                <span className="msd-stat-val">{stats.total}</span>
                <span className="msd-stat-lbl">{copy.stats.total}</span>
              </div>
              <div className="msd-stat">
                <span className="msd-stat-val">{stats.verified}</span>
                <span className="msd-stat-lbl">{copy.stats.verified}</span>
              </div>
              <div className="msd-stat">
                <span className="msd-stat-val">{stats.needsReview}</span>
                <span className="msd-stat-lbl">{copy.stats.needsReview}</span>
              </div>
              <div className="msd-stat">
                <span className="msd-stat-val">{stats.unavailable}</span>
                <span className="msd-stat-lbl">{copy.stats.unavailable}</span>
              </div>
            </div>

            <div className="msd-alert msd-alert--sample" role="note">
              {copy.sampleBanner}
            </div>

            <section className="msd-card" aria-labelledby="msd-filter-heading">
              <div className="msd-row-between">
                <h2 id="msd-filter-heading">{copy.filters.heading}</h2>
                <div className="msd-actions-compact">
                  <button
                    type="button"
                    className="msd-btn msd-btn--ghost"
                    onClick={() => setViewState(viewState === 'loading' ? 'ready' : 'loading')}
                  >
                    {viewState === 'loading' ? copy.filters.restoreView : copy.filters.simulateLoading}
                  </button>
                  <button
                    type="button"
                    className="msd-btn msd-btn--ghost"
                    onClick={() => setViewState(viewState === 'error' ? 'ready' : 'error')}
                  >
                    {viewState === 'error' ? copy.filters.restoreView : copy.filters.simulateError}
                  </button>
                  <button type="button" className="msd-btn msd-btn--secondary" onClick={resetFilters}>
                    {copy.filters.reset}
                  </button>
                </div>
              </div>

              <div className="msd-filter-grid">
                <div className="msd-field msd-field--span2">
                  <label htmlFor="msd-filter-query">{copy.filters.search}</label>
                  <input
                    id="msd-filter-query"
                    type="search"
                    value={filters.query}
                    onChange={(e) => updateFilter('query', e.target.value)}
                    placeholder="e.g., FSTP, co-treatment, Ward 1"
                  />
                </div>
                <div className="msd-field">
                  <label htmlFor="msd-filter-state">{copy.filters.state}</label>
                  <select
                    id="msd-filter-state"
                    value={filters.state}
                    onChange={(e) => updateFilter('state', e.target.value)}
                  >
                    <option value="all">All States / UTs</option>
                    {STATE_OPTIONS.filter((opt) => opt !== 'All India').map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>
                <div className="msd-field">
                  <label htmlFor="msd-filter-district">{copy.filters.district}</label>
                  <select
                    id="msd-filter-district"
                    value={filters.district}
                    onChange={(e) => updateFilter('district', e.target.value)}
                  >
                    <option value="all">All Districts / Zones</option>
                    {districtOptions.map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>
                <div className="msd-field">
                  <label htmlFor="msd-filter-type">{copy.filters.facilityType}</label>
                  <select
                    id="msd-filter-type"
                    value={filters.facilityType}
                    onChange={(e) => updateFilter('facilityType', e.target.value)}
                  >
                    <option value="all">All Facility Types</option>
                    {FACILITY_TYPES.map((opt) => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div className="msd-field">
                  <label htmlFor="msd-filter-waste">{copy.filters.wasteCategory}</label>
                  <select
                    id="msd-filter-waste"
                    value={filters.wasteCategory}
                    onChange={(e) => updateFilter('wasteCategory', e.target.value)}
                  >
                    <option value="all">All Waste Categories</option>
                    {WASTE_CATEGORIES.filter((w) => w.acceptance !== 'prohibited').map((opt) => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div className="msd-field">
                  <label htmlFor="msd-filter-status">{copy.filters.status}</label>
                  <select
                    id="msd-filter-status"
                    value={filters.verificationStatus}
                    onChange={(e) => updateFilter('verificationStatus', e.target.value)}
                  >
                    <option value="all">All Statuses</option>
                    {Object.values(VERIFICATION_STATUSES).map((opt) => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {viewState === 'loading' ? (
              <LoadingState
                title="Loading facility directory"
                message="Refreshing local illustrative septage treatment facility entries..."
              />
            ) : viewState === 'error' ? (
              <ErrorState
                title="Official facility feed unavailable"
                message="No live municipal FSTP registry feed is currently connected. Use the official state/national portals in the Official Sources tab or retry restoring the sample directory."
                errorCode="SOURCE_UNAVAILABLE"
                onRetry={() => setViewState('ready')}
                retryLabel="Restore illustrative directory"
              />
            ) : filteredRecords.length === 0 ? (
              <EmptyState
                title="No matching facility entries"
                message="Try broadening your state, facility type, waste category, or search filter."
                actionLabel="Clear all filters"
                onAction={resetFilters}
                provenanceNote="Note: An empty result does not mean no authorized plant exists in your area. Confirm directly with your municipal body."
              />
            ) : (
              <div className="msd-grid-2" aria-live="polite">
                {filteredRecords.map((rec) => {
                  const status = resolveEffectiveStatus(rec, asOfDate);
                  const statusMeta = VERIFICATION_STATUSES[status] || VERIFICATION_STATUSES.unavailable;
                  const freshness = evaluateSourceFreshness(rec.lastVerifiedAt, asOfDate);
                  const safeUrl = safeHttpUrl(rec.sourceUrl);
                  return (
                    <article key={rec.id} className="msd-card msd-facility-card">
                      <div className="msd-badge-row">
                        <span className={badgeClass(status)}>
                          {statusMeta.symbol} {statusMeta.label}
                        </span>
                        <span className="msd-badge msd-badge--sample">Illustrative Sample</span>
                      </div>
                      <h3>{rec.name}</h3>
                      <p className="msd-muted">
                        {facilityTypeLabel(rec.facilityType)} · {rec.state} · {rec.district}
                      </p>
                      <dl className="msd-dl">
                        <div>
                          <dt>Authority</dt>
                          <dd>{rec.ulbOrAuthority}</dd>
                        </div>
                        <div>
                          <dt>Service area</dt>
                          <dd>{rec.serviceArea}</dd>
                        </div>
                        <div>
                          <dt>Accepted waste (illustrative)</dt>
                          <dd>{rec.acceptedWaste.map(wasteLabel).join(', ')}</dd>
                        </div>
                        <div>
                          <dt>Prohibited waste</dt>
                          <dd>{rec.prohibitedWaste.map(wasteLabel).join(', ')}</dd>
                        </div>
                        <div>
                          <dt>Expected disposal receipt</dt>
                          <dd>{rec.receiptFormat}</dd>
                        </div>
                        <div>
                          <dt>Dates &amp; freshness</dt>
                          <dd>
                            Published: {rec.publishedAt || 'Unavailable'} · Last verified:{' '}
                            {rec.lastVerifiedAt || 'Unavailable'} ({freshness.label})
                          </dd>
                        </div>
                      </dl>
                      <p className="msd-note">{rec.operatingNote}</p>
                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="msd-link"
                        >
                          Check official state/municipal portal ↗
                        </a>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'authority' && (
          <section id="msd-panel-authority" role="tabpanel" aria-labelledby="msd-tab-authority">
            <AuthorityAndProceduresPanel asOfDate={asOfDate} />
          </section>
        )}

        {activeTab === 'receipt' && (
          <section id="msd-panel-receipt" role="tabpanel" aria-labelledby="msd-tab-receipt">
            <ReceiptVerificationPanel />
          </section>
        )}

        {activeTab === 'report' && (
          <section id="msd-panel-report" role="tabpanel" aria-labelledby="msd-tab-report">
            <OperatorEscalationPanel />
          </section>
        )}

        {activeTab === 'sources' && (
          <section
            id="msd-panel-sources"
            role="tabpanel"
            aria-labelledby="msd-tab-sources"
            className="msd-card"
          >
            <h2>Official government sources &amp; provenance</h2>
            <p className="msd-muted">
              Every time-sensitive policy, safety standard, or grievance link below points to an official
              government or mission portal with visible jurisdiction and review date.
            </p>
            <div className="msd-table-wrap">
              <table className="msd-table">
                <thead>
                  <tr>
                    <th scope="col">Source</th>
                    <th scope="col">Authority &amp; Jurisdiction</th>
                    <th scope="col">Category</th>
                    <th scope="col">Last Verified</th>
                    <th scope="col">Link</th>
                  </tr>
                </thead>
                <tbody>
                  {OFFICIAL_SOURCE_REFERENCES.map((src) => {
                    const safeUrl = safeHttpUrl(src.url);
                    const freshness = evaluateSourceFreshness(src.lastVerifiedAt, asOfDate);
                    return (
                      <tr key={src.id}>
                        <td>
                          <strong>{src.title}</strong>
                          <div className="msd-muted">{src.summary}</div>
                        </td>
                        <td>
                          {src.authority}
                          <div className="msd-muted">{src.jurisdiction} ({src.tier})</div>
                        </td>
                        <td>{src.category}</td>
                        <td>
                          {src.lastVerifiedAt || 'Unavailable'}
                          <div className="msd-muted">{freshness.label}</div>
                        </td>
                        <td>
                          {safeUrl ? (
                            <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="msd-link">
                              Open ↗
                            </a>
                          ) : (
                            'Unavailable'
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'glossary' && (
          <section
            id="msd-panel-glossary"
            role="tabpanel"
            aria-labelledby="msd-tab-glossary"
            className="msd-card"
          >
            <h2>Plain-language glossary</h2>
            <p className="msd-muted">Key septage management and municipal sanitation terms explained simply.</p>
            <dl className="msd-glossary">
              {SEPTAGE_GLOSSARY.map((item) => (
                <div key={item.term} className="msd-subcard">
                  <dt>{item.term}</dt>
                  <dd className="msd-muted">{item.meaning}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </main>
  );
}
