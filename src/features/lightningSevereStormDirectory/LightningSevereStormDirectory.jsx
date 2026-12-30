/**
 * @file LightningSevereStormDirectory.jsx
 * @description Main page for Issue #8098: Lightning and severe storm public safety advisory directory.
 * Integrates Civic Help Setu reusable UI patterns (StandardPageHeader, AsyncStatePanel) with
 * strict source/timestamp validation, alert expiry handling, revised warning histories,
 * missing district coverage handling, low-bandwidth access, and screen-reader accessibility.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  evaluateAdvisoryStatus,
  filterAdvisories,
  validateCatalog,
} from './directoryEngine.js';
import {
  AdvisoryCard,
  CorrectionDraftPanel,
  DistrictCoveragePanel,
  LowBandwidthSummaryPanel,
  PublicFacilitiesPanel,
} from './DirectoryPanels.jsx';
import {
  CATALOG_VERSION,
  EMERGENCY_CALLOUT,
  HAZARD_TYPES,
  NON_FORECAST_NOTICE,
  STATUS_META,
} from './schema.js';
import './directory.css';

const loadDefaultCatalog = async () => (await import('./catalog.js')).default;

function detectSaveDataPreference() {
  if (typeof navigator === 'undefined') return false;
  return Boolean(navigator.connection && navigator.connection.saveData);
}

export default function LightningSevereStormDirectory({
  load = loadDefaultCatalog,
  referenceNow,
  initialLowBandwidth = undefined,
}) {
  const [clockNow] = useState(() => new Date().toISOString().slice(0, 10));
  const effectiveNow = referenceNow ?? clockNow;
  const [loadState, setLoadState] = useState({ status: 'loading', catalog: null, error: '' });
  const [attempt, setAttempt] = useState(0);
  const [plainLanguage, setPlainLanguage] = useState(true);
  const [lowBandwidth, setLowBandwidth] = useState(() =>
    initialLowBandwidth !== undefined ? Boolean(initialLowBandwidth) : detectSaveDataPreference()
  );

  // Advisory filters
  const [hazardFilter, setHazardFilter] = useState('');
  const [advisoryStateFilter, setAdvisoryStateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [query, setQuery] = useState('');
  const [includeExpired, setIncludeExpired] = useState(true);

  // District contacts state
  const [contactStateCode, setContactStateCode] = useState('');
  const [districtQuery, setDistrictQuery] = useState('');

  // Correction draft target entry
  const [correctionEntryId, setCorrectionEntryId] = useState('');
  const correctionHeadingRef = useRef(null);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => load())
      .then((raw) => validateCatalog(raw))
      .then((validated) => {
        if (active) {
          setLoadState({ status: 'ready', catalog: validated, error: '' });
        }
      })
      .catch((err) => {
        if (active) {
          setLoadState({
            status: 'error',
            catalog: null,
            error: err?.message || 'Directory catalog could not be loaded or failed verification.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [load, attempt]);

  const handleRetry = useCallback(() => {
    setLoadState({ status: 'loading', catalog: null, error: '' });
    setAttempt((prev) => prev + 1);
  }, []);

  const handleSuggestCorrection = useCallback((entryId) => {
    setCorrectionEntryId(entryId);
    const el = document.getElementById('correction-draft');
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'auto' });
    }
    if (correctionHeadingRef.current) {
      correctionHeadingRef.current.focus();
    }
  }, []);

  const referenceDateLabel =
    typeof effectiveNow === 'string'
      ? effectiveNow
      : new Date(effectiveNow).toISOString();

  const evaluatedAdvisories = useMemo(() => {
    if (!loadState.catalog) return [];
    return filterAdvisories(
      loadState.catalog.advisories,
      {
        hazard: hazardFilter,
        stateCode: advisoryStateFilter,
        query,
        includeExpired,
        statusFilter,
      },
      effectiveNow
    );
  }, [
    loadState.catalog,
    hazardFilter,
    advisoryStateFilter,
    query,
    includeExpired,
    statusFilter,
    effectiveNow,
  ]);

  const staleCount = useMemo(() => {
    if (!loadState.catalog) return 0;
    return loadState.catalog.advisories.filter(
      (record) => evaluateAdvisoryStatus(record, effectiveNow).isStale
    ).length;
  }, [loadState.catalog, effectiveNow]);

  const unavailableCount = useMemo(() => {
    if (!loadState.catalog) return 0;
    return loadState.catalog.advisories.filter(
      (record) => evaluateAdvisoryStatus(record, effectiveNow).isUnavailable
    ).length;
  }, [loadState.catalog, effectiveNow]);

  const resetFilters = () => {
    setHazardFilter('');
    setAdvisoryStateFilter('');
    setStatusFilter('');
    setQuery('');
    setIncludeExpired(true);
  };

  return (
    <div className={`storm-dir${lowBandwidth ? ' storm-dir--low-bw' : ''}`}>
      <div className="storm-dir__inner">
        <StandardPageHeader
          eyebrow="Public Safety Directory"
          badgeText="Not a live forecast"
          badgeType="warning"
          align="left"
          maxWidth="68ch"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Lightning & severe storm directory' },
          ]}
          title="Lightning and severe storm public safety advisory directory"
          subtitle="Verified official sources for lightning, thunderstorm, hail, and severe-weather guidance, district disaster-management portals, and public shelter safety criteria."
        />

        <nav aria-label="Page sections">
          <ul className="storm-dir__skip-list">
            <li><a href="#advisories">Advisories</a></li>
            <li><a href="#district-contacts">District contacts</a></li>
            <li><a href="#public-facilities">Public facilities</a></li>
            <li><a href="#low-bandwidth-summary">Low-bandwidth text</a></li>
            <li><a href="#correction-draft">Flag update</a></li>
          </ul>
        </nav>

        <section className="storm-dir__banner storm-dir__banner--emergency" aria-label="Non-forecast and emergency notice">
          <strong>Not a live forecast or dispatch service</strong>
          <p>{NON_FORECAST_NOTICE}</p>
          <p>{EMERGENCY_CALLOUT}</p>
          <p>
            Official live alert portals:{' '}
            <a href="https://mausam.imd.gov.in/" target="_blank" rel="noopener noreferrer">
              IMD Mausam
              <span className="storm-dir__sr-only"> (opens in a new tab)</span>
            </a>{' '}
            ·{' '}
            <a href="https://sachet.ndma.gov.in/" target="_blank" rel="noopener noreferrer">
              NDMA SACHET
              <span className="storm-dir__sr-only"> (opens in a new tab)</span>
            </a>{' '}
            ·{' '}
            <a href="https://112.gov.in/" target="_blank" rel="noopener noreferrer">
              ERSS 112
              <span className="storm-dir__sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        </section>

        <div className="storm-dir__toolbar" role="region" aria-label="Reading and bandwidth preferences">
          <label className="storm-dir__toggle">
            <input
              type="checkbox"
              checked={plainLanguage}
              onChange={(e) => setPlainLanguage(e.target.checked)}
            />
            Plain-language summaries
          </label>
          <label className="storm-dir__toggle">
            <input
              type="checkbox"
              checked={lowBandwidth}
              onChange={(e) => setLowBandwidth(e.target.checked)}
            />
            Low-bandwidth mode
          </label>
          <button
            type="button"
            className="storm-dir__btn"
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
          >
            Print summary
          </button>
          <span className="storm-dir__status-line" style={{ margin: 0 }}>
            Catalog {CATALOG_VERSION} · Reference date: {referenceDateLabel}
          </span>
        </div>

        {loadState.status === 'loading' && (
          <LoadingState
            title="Loading verified advisory directory"
            message="Checking source links, timestamps, and revision chains..."
          />
        )}

        {loadState.status === 'error' && (
          <ErrorState
            title="Advisory directory unavailable"
            message={loadState.error}
            onRetry={handleRetry}
            retryLabel="Retry loading directory"
            retryCount={attempt}
            maxRetries={3}
            fallbackContent={
              <p className="storm-dir__uncertainty">
                Use official live channels directly:{' '}
                <a href="https://mausam.imd.gov.in/" target="_blank" rel="noopener noreferrer">
                  IMD (mausam.imd.gov.in)
                </a>
                ,{' '}
                <a href="https://sachet.ndma.gov.in/" target="_blank" rel="noopener noreferrer">
                  SACHET (sachet.ndma.gov.in)
                </a>
                , or dial 112 in an emergency.
              </p>
            }
          />
        )}

        {loadState.status === 'ready' && loadState.catalog && (
          <>
            {staleCount > 0 && (
              <section
                className="storm-dir__banner storm-dir__banner--stale"
                role="status"
                aria-live="polite"
                aria-labelledby="stale-banner-heading"
              >
                <strong id="stale-banner-heading">
                  Stale-data warning: {staleCount} director{staleCount === 1 ? 'y entry needs' : 'y entries need'} re-verification
                </strong>
                <p>
                  One or more records have passed the 30-day review window or carry a future review timestamp relative to {referenceDateLabel}. Confirm directly on the official portal before relying on them.
                </p>
              </section>
            )}

            {unavailableCount > 0 && (
              <section
                className="storm-dir__banner"
                role="status"
                aria-live="polite"
                aria-labelledby="unavailable-banner-heading"
              >
                <strong id="unavailable-banner-heading">
                  Unavailable sources: {unavailableCount} entr{unavailableCount === 1 ? 'y has' : 'ies have'} no verified HTTPS link
                </strong>
                <p>
                  Broken or unconfirmed links are intentionally withheld rather than linking to unverified sites.
                </p>
              </section>
            )}

            <section id="advisories" className="storm-dir__section" aria-labelledby="advisories-heading">
              <h2 id="advisories-heading">Official advisories and guidance</h2>
              <p className="storm-dir__lead">
                An entry is labeled <strong>[ACTIVE]</strong> only when it has a verified official HTTPS link, valid issued and expiry timestamps, and a fresh review date.
              </p>

              <div className="storm-dir__filters">
                <label className="storm-dir__field">
                  Hazard
                  <select value={hazardFilter} onChange={(e) => setHazardFilter(e.target.value)}>
                    <option value="">All hazards</option>
                    {HAZARD_TYPES.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="storm-dir__field">
                  Jurisdiction
                  <select
                    value={advisoryStateFilter}
                    onChange={(e) => setAdvisoryStateFilter(e.target.value)}
                  >
                    <option value="">All jurisdictions</option>
                    {loadState.catalog.states.map((st) => (
                      <option key={st.code} value={st.code}>
                        {st.name} (includes national)
                      </option>
                    ))}
                  </select>
                </label>

                <label className="storm-dir__field">
                  Advisory status
                  <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                    <option value="">All statuses</option>
                    {Object.entries(STATUS_META).map(([code, meta]) => (
                      <option key={code} value={code}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="storm-dir__field">
                  Search advisories
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Lightning, hail, SACHET, norms..."
                  />
                </label>
              </div>

              <div className="storm-dir__filter-actions">
                <label className="storm-dir__toggle">
                  <input
                    type="checkbox"
                    checked={includeExpired}
                    onChange={(e) => setIncludeExpired(e.target.checked)}
                  />
                  Show expired, superseded, and cancelled entries
                </label>
                <button type="button" className="storm-dir__btn" onClick={resetFilters}>
                  Reset filters
                </button>
              </div>

              <p className="storm-dir__status-line" role="status" aria-live="polite">
                Showing {evaluatedAdvisories.length} of {loadState.catalog.advisories.length} advisories
                {plainLanguage ? ' · plain-language summaries' : ' · technical summaries'}
              </p>

              {evaluatedAdvisories.length === 0 ? (
                <EmptyState
                  title="No matching advisories"
                  message="No records match your current filters. An empty result does not mean weather conditions are safe."
                  provenanceNote="Always check mausam.imd.gov.in and sachet.ndma.gov.in for live severe-weather warnings."
                  actionLabel="Reset advisory filters"
                  onAction={resetFilters}
                />
              ) : (
                <ul className="storm-dir__list" aria-label="Advisory directory entries">
                  {evaluatedAdvisories.map(({ record, evaluation }) => (
                    <AdvisoryCard
                      key={record.id}
                      record={record}
                      evaluation={evaluation}
                      plainLanguage={plainLanguage}
                      lowBandwidth={lowBandwidth}
                      referenceNow={effectiveNow}
                      onSuggestCorrection={handleSuggestCorrection}
                    />
                  ))}
                </ul>
              )}
            </section>

            <DistrictCoveragePanel
              catalog={loadState.catalog}
              selectedStateCode={contactStateCode}
              onStateChange={setContactStateCode}
              districtQuery={districtQuery}
              onDistrictQueryChange={setDistrictQuery}
            />

            <PublicFacilitiesPanel catalog={loadState.catalog} />

            {lowBandwidth && (
              <LowBandwidthSummaryPanel
                evaluatedAdvisories={evaluatedAdvisories}
                referenceDateLabel={referenceDateLabel}
              />
            )}

            <div tabIndex={-1} ref={correctionHeadingRef}>
              <CorrectionDraftPanel
                entryId={correctionEntryId}
                onEntryIdChange={setCorrectionEntryId}
              />
            </div>
          </>
        )}

        <aside className="storm-dir__crosslink" aria-label="Related Civic Help Setu tools">
          <p>
            Need to check a forwarded school closure or reopening message? Visit{' '}
            <Link to="/learn/lightning-notices">
              Lightning safety and school notice verification
            </Link>
            . Or browse <Link to="/learn">all civic learning tools</Link>.
          </p>
        </aside>
      </div>
    </div>
  );
}
