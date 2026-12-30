/**
 * @file OverviewAndDirectoryPanels.jsx
 * @description Tab 1 (Overview, citizen journeys, participating departments,
 * prioritization methodology, cross-links) and Tab 2 (Searchable asset/catchment
 * index, strict cascading jurisdiction filters, facets, sorting, pagination,
 * visual summaries, interactive transparent prioritization checker, CSV export).
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CITIZEN_JOURNEYS,
  PARTICIPATING_DEPARTMENTS,
  RELATED_WORKSPACES,
} from './catalog.js';
import {
  buildIndexCsv,
  computeCatchmentPriorityScore,
  computeSummaryMetrics,
  filterIndexRecords,
  getDistrictOptions,
  getMunicipalityOptions,
  getStateOptions,
} from './engine.js';
import { getSafeHttpsUrl } from './privacy.js';
import {
  ASSET_TYPES,
  DEFAULT_REFERENCE_DATE,
  PRIORITIZATION_MODEL_VERSION,
  PRIORITIZATION_WEIGHTS,
  PRIORITY_TIERS,
  RECORD_LAYERS,
} from './schema.js';
import VisualSummaries from './VisualSummaries.jsx';

function formatLabel(value) {
  return String(value || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

export function OverviewPanel({ language, plainLanguage, onSelectTab }) {
  return (
    <div className="msw-stack">
      <section className="msw-panel" aria-labelledby="msw-boundaries-heading">
        <h2 id="msw-boundaries-heading">
          {language === 'hi' ? 'यह टूल क्या करता है और क्या नहीं' : 'What This Workspace Covers — and What It Does Not'}
        </h2>
        <div className="msw-two-col">
          <div className="msw-card msw-card--ok">
            <h3>{language === 'hi' ? 'आप यहाँ क्या कर सकते हैं' : 'Responsible Citizen Uses'}</h3>
            <ul className="msw-list">
              <li>Browse stormwater drains, culverts, silt traps, pumping stations, and outfalls grouped strictly by authority.</li>
              <li>Inspect which catchments publish complete desilting inputs versus those marked <strong>Insufficient Data</strong>.</li>
              <li>Compare active, superseded, and withdrawn municipal notices side by side before citing dates.</li>
              <li>Prepare a privacy-safe local enquiry packet, print it, or download TXT/JSON/CSV for personal reference.</li>
            </ul>
          </div>
          <div className="msw-card msw-card--warn">
            <h3>{language === 'hi' ? 'स्पष्ट सीमाएँ' : 'Strict Boundaries'}</h3>
            <ul className="msw-list">
              <li>Does <strong>not</strong> verify government records, issue work orders, or approve applications.</li>
              <li>Does <strong>not</strong> fetch live sensor water levels, live IMD warnings, or live contractor status.</li>
              <li>Does <strong>not</strong> submit complaints or transmit personal drafts to municipal portals.</li>
              <li>Does <strong>not</strong> estimate missing budgets, silt depths, or outfall capacities.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="msw-panel" aria-labelledby="msw-journeys-heading">
        <h2 id="msw-journeys-heading">
          {language === 'hi' ? 'मुख्य नागरिक यात्राएँ' : 'Primary Citizen Journeys'}
        </h2>
        <div className="msw-card-grid">
          {CITIZEN_JOURNEYS.map((journey) => (
            <article className="msw-card" key={journey.id}>
              <h3>{language === 'hi' ? journey.titleHi : journey.titleEn}</h3>
              <p>{language === 'hi' ? journey.summaryHi : journey.summaryEn}</p>
              <button
                type="button"
                className="msw-btn msw-btn--secondary"
                onClick={() => onSelectTab(journey.targetTab)}
              >
                {language === 'hi' ? 'इस चरण पर जाएँ' : 'Open Section'}
              </button>
            </article>
          ))}
        </div>
      </section>

      <section className="msw-panel" aria-labelledby="msw-model-heading">
        <h2 id="msw-model-heading">
          {language === 'hi'
            ? 'कैचमेंट डिसिल्टिंग प्राथमिकता मॉडल कैसे काम करता है'
            : 'How the Catchment-Level Desilting Prioritization Model Works'}
        </h2>
        <p className="msw-muted">
          {plainLanguage
            ? 'Imagine ranking drains fairly before the monsoon. Our open checklist adds up 5 published facts to a score from 0 to 100. If even ONE fact is not published by the city, we stop and label it "Insufficient Data" instead of guessing.'
            : `Model version: ${PRIORITIZATION_MODEL_VERSION}. Deterministic weighted sum across five bounded inputs summing to 100%. Missing inputs never coerce to zero; records missing any required parameter return tier "insufficient_data".`}
        </p>
        <div className="msw-table-wrap">
          <table className="msw-table">
            <caption>Illustrative weighting scheme for catchment-level desilting prioritization</caption>
            <thead>
              <tr>
                <th scope="col">Published Criterion</th>
                <th scope="col">Weight</th>
                <th scope="col">Input Scale</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Flood Recurrence History</td>
                <td>{PRIORITIZATION_WEIGHTS.floodRecurrenceScore}%</td>
                <td>0–100 from chronic waterlogging record</td>
              </tr>
              <tr>
                <td>Published Siltation Ratio</td>
                <td>{PRIORITIZATION_WEIGHTS.siltationRatioPct}%</td>
                <td>0–100% channel depth silted</td>
              </tr>
              <tr>
                <td>Outfall / Tidal Bottleneck Risk</td>
                <td>{PRIORITIZATION_WEIGHTS.outfallBottleneckScore}%</td>
                <td>0 (clear) to 100 (severe / tidal lock)</td>
              </tr>
              <tr>
                <td>Critical Facility Exposure</td>
                <td>{PRIORITIZATION_WEIGHTS.criticalFacilityExposureScore}%</td>
                <td>0–100 (hospitals, schools, transit corridors)</td>
              </tr>
              <tr>
                <td>Time Since Last Verified Desilting</td>
                <td>{PRIORITIZATION_WEIGHTS.daysSinceLastDesilting}%</td>
                <td>0 days → 0, ≥365 days → 100</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="msw-panel" aria-labelledby="msw-depts-heading">
        <h2 id="msw-depts-heading">Participating Departments & Agencies</h2>
        <div className="msw-card-grid">
          {PARTICIPATING_DEPARTMENTS.map((dept) => {
            const safeUrl = getSafeHttpsUrl(dept.portalUrl, { officialOnly: true });
            return (
              <article className="msw-card" key={dept.id}>
                <span className="msw-badge msw-badge--neutral">{dept.level}</span>
                <h3>{dept.name}</h3>
                <p>{dept.responsibility}</p>
                <p className="msw-small msw-muted"><strong>Boundary:</strong> {dept.boundaryNote}</p>
                <p className="msw-small msw-muted">Last verified: {dept.lastVerifiedAt}</p>
                {safeUrl && (
                  <a className="msw-link" href={safeUrl} target="_blank" rel="noopener noreferrer">
                    Visit Official Portal ↗
                  </a>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="msw-panel" aria-labelledby="msw-crosslinks-heading">
        <h2 id="msw-crosslinks-heading">Related Civic Help Setu Stormwater Tools</h2>
        <ul className="msw-crosslink-grid">
          {RELATED_WORKSPACES.map((item) => (
            <li key={item.path} className="msw-crosslink-item">
              <Link to={item.path} className="msw-link">
                {item.label}
              </Link>
              <p className="msw-small msw-muted">{item.description}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function DirectoryAndPriorityPanel({
  records = [],
  copy,
  referenceDate = DEFAULT_REFERENCE_DATE,
  onAnnounce,
}) {
  const [query, setQuery] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [district, setDistrict] = useState('');
  const [municipality, setMunicipality] = useState('');
  const [recordLayer, setRecordLayer] = useState('');
  const [assetType, setAssetType] = useState('');
  const [priorityTier, setPriorityTier] = useState('');
  const [freshnessStatus, setFreshnessStatus] = useState('');
  const [sortBy, setSortBy] = useState('priority_desc');
  const [page, setPage] = useState(1);
  const [exportStatus, setExportStatus] = useState('');

  // Interactive what-if catchment prioritization checker (client-side only)
  const [calcInputs, setCalcInputs] = useState({
    floodRecurrenceScore: '80',
    siltationRatioPct: '65',
    outfallBottleneckScore: '70',
    criticalFacilityExposureScore: '75',
    daysSinceLastDesilting: '240',
  });

  const stateOptions = useMemo(() => getStateOptions(), []);
  const districtOptions = useMemo(() => getDistrictOptions(stateCode), [stateCode]);
  const municipalityOptions = useMemo(
    () => getMunicipalityOptions(stateCode, district),
    [stateCode, district],
  );

  const result = useMemo(
    () =>
      filterIndexRecords(records, {
        query,
        stateCode,
        district,
        municipality,
        recordLayer,
        assetType,
        priorityTier,
        freshnessStatus,
        sortBy,
        page,
        pageSize: 6,
      }),
    [records, query, stateCode, district, municipality, recordLayer, assetType, priorityTier, freshnessStatus, sortBy, page],
  );

  const summaryMetrics = useMemo(
    () => computeSummaryMetrics(result.allFiltered),
    [result.allFiltered],
  );

  const calcResult = useMemo(
    () => computeCatchmentPriorityScore(calcInputs, referenceDate),
    [calcInputs, referenceDate],
  );

  const resetFilters = () => {
    setQuery('');
    setStateCode('');
    setDistrict('');
    setMunicipality('');
    setRecordLayer('');
    setAssetType('');
    setPriorityTier('');
    setFreshnessStatus('');
    setSortBy('priority_desc');
    setPage(1);
    onAnnounce?.('All asset inventory filters cleared.');
  };

  const handleStateChange = (nextState) => {
    setStateCode(nextState);
    setDistrict('');
    setMunicipality('');
    setPage(1);
  };

  const handleDistrictChange = (nextDistrict) => {
    setDistrict(nextDistrict);
    setMunicipality('');
    setPage(1);
  };

  const handleExportCsv = () => {
    const csv = buildIndexCsv(result.allFiltered);
    const ok = downloadTextFile('stormwater-asset-inventory-filtered.csv', csv, 'text/csv;charset=utf-8');
    setExportStatus(
      ok
        ? `Exported ${result.allFiltered.length} filtered records as CSV (formula-safe).`
        : 'CSV prepared locally (download unavailable in this environment).',
    );
  };

  return (
    <div className="msw-stack">
      <section className="msw-panel" aria-labelledby="msw-filters-heading">
        <div className="msw-panel__header">
          <div>
            <h2 id="msw-filters-heading">Searchable Stormwater Asset & Catchment Index</h2>
            <p className="msw-muted msw-small">
              Filter strictly by State, District, and Municipality so records from different authorities are never mixed silently.
            </p>
          </div>
          <div className="msw-btn-row">
            <button type="button" className="msw-btn msw-btn--secondary" onClick={handleExportCsv}>
              Download Filtered CSV
            </button>
            <button type="button" className="msw-btn msw-btn--secondary" onClick={resetFilters}>
              Reset Filters
            </button>
          </div>
        </div>
        {exportStatus && (
          <p className="msw-small msw-notice msw-notice--info" role="status">
            {exportStatus}
          </p>
        )}

        <div className="msw-filter-grid">
          <div className="msw-field">
            <label htmlFor="msw-search">Search code, drain, ward, or authority</label>
            <input
              id="msw-search"
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="e.g. nalla, culvert, BMC, Ward 84..."
            />
          </div>

          <div className="msw-field">
            <label htmlFor="msw-filter-state">State / UT</label>
            <select
              id="msw-filter-state"
              value={stateCode}
              onChange={(e) => handleStateChange(e.target.value)}
            >
              <option value="">All States / UTs</option>
              {stateOptions.map((st) => (
                <option key={st.stateCode} value={st.stateCode}>
                  {st.stateName}
                </option>
              ))}
            </select>
          </div>

          <div className="msw-field">
            <label htmlFor="msw-filter-district">District</label>
            <select
              id="msw-filter-district"
              value={district}
              onChange={(e) => handleDistrictChange(e.target.value)}
              disabled={!stateCode}
            >
              <option value="">All Districts</option>
              {districtOptions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="msw-field">
            <label htmlFor="msw-filter-muni">Municipality / Authority</label>
            <select
              id="msw-filter-muni"
              value={municipality}
              onChange={(e) => {
                setMunicipality(e.target.value);
                setPage(1);
              }}
              disabled={!stateCode}
            >
              <option value="">All Authorities in State</option>
              {municipalityOptions.map((m) => (
                <option key={m.authorityId} value={m.municipality}>
                  {m.municipality}
                </option>
              ))}
            </select>
          </div>

          <div className="msw-field">
            <label htmlFor="msw-filter-layer">Record Layer</label>
            <select
              id="msw-filter-layer"
              value={recordLayer}
              onChange={(e) => {
                setRecordLayer(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Layers</option>
              {RECORD_LAYERS.map((layer) => (
                <option key={layer} value={layer}>
                  {formatLabel(layer)}
                </option>
              ))}
            </select>
          </div>

          <div className="msw-field">
            <label htmlFor="msw-filter-asset">Asset Type</label>
            <select
              id="msw-filter-asset"
              value={assetType}
              onChange={(e) => {
                setAssetType(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Asset Types</option>
              {ASSET_TYPES.map((type) => (
                <option key={type} value={type}>
                  {formatLabel(type)}
                </option>
              ))}
            </select>
          </div>

          <div className="msw-field">
            <label htmlFor="msw-filter-tier">Priority Tier</label>
            <select
              id="msw-filter-tier"
              value={priorityTier}
              onChange={(e) => {
                setPriorityTier(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Tiers</option>
              {Object.values(PRIORITY_TIERS).map((tier) => (
                <option key={tier} value={tier}>
                  {formatLabel(tier)}
                </option>
              ))}
            </select>
          </div>

          <div className="msw-field">
            <label htmlFor="msw-filter-freshness">Freshness / Integrity</label>
            <select
              id="msw-filter-freshness"
              value={freshnessStatus}
              onChange={(e) => {
                setFreshnessStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="verified">Verified (≤30d)</option>
              <option value="aging">Aging (31–180d)</option>
              <option value="stale">Stale (&gt;180d)</option>
              <option value="conflicting">Conflicting / Overlap</option>
              <option value="incomplete">Incomplete Metadata</option>
              <option value="unavailable">Unavailable Source</option>
            </select>
          </div>

          <div className="msw-field">
            <label htmlFor="msw-sort">Sort Order</label>
            <select
              id="msw-sort"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
            >
              <option value="priority_desc">Priority Score (Unranked Last)</option>
              <option value="freshness_risk">Freshness Risk First</option>
              <option value="verified_newest">Most Recently Verified</option>
              <option value="code_asc">Asset Code (A–Z)</option>
            </select>
          </div>
        </div>

        {result.mixedAuthoritiesDetected && (
          <div className="msw-alert msw-alert--warn" role="alert">
            <strong>Cross-Authority Separation Warning:</strong> {copy.noCrossMixWarning} (Active authorities:{' '}
            {result.authorityIds.join(', ')})
          </div>
        )}
      </section>

      <VisualSummaries metrics={summaryMetrics} />

      <section className="msw-panel" aria-labelledby="msw-results-heading">
        <div className="msw-panel__header">
          <h3 id="msw-results-heading">
            Matching Records ({result.totalCount}) — Page {result.page} of {result.totalPages}
          </h3>
        </div>

        {result.items.length === 0 ? (
          <EmptyState
            title="No stormwater assets match your filters"
            message="Try widening your jurisdiction, asset type, freshness status, or search text."
            actionLabel="Reset All Filters"
            onAction={resetFilters}
            provenanceNote="No records are fabricated or substituted when a search returns empty."
          />
        ) : (
          <div className="msw-card-grid">
            {result.items.map((rec) => {
              const safeUrl = getSafeHttpsUrl(rec.officialUrl, { officialOnly: true });
              return (
                <article className="msw-card msw-record-card" key={rec.recordId}>
                  <div className="msw-badge-row">
                    <span className={`msw-badge msw-badge--fresh-${rec.freshness?.status || 'incomplete'}`}>
                      {formatLabel(rec.freshness?.status)}
                    </span>
                    <span className={`msw-badge msw-badge--tier-${rec.priority?.tier || 'insufficient_data'}`}>
                      {rec.priority?.rankable
                        ? `Priority ${rec.priority.score}/100 (${formatLabel(rec.priority.tier)})`
                        : 'Insufficient Data — Not Ranked'}
                    </span>
                    <span className="msw-badge msw-badge--neutral">{formatLabel(rec.recordLayer)}</span>
                  </div>

                  <h4>{rec.title}</h4>
                  <p className="msw-small msw-muted">
                    <strong>Code:</strong> <code>{rec.assetCode}</code> · <strong>Jurisdiction:</strong>{' '}
                    <code>{rec.jurisdictionKey}</code> · <strong>Ward:</strong> {rec.ward}
                  </p>
                  <p className="msw-small">{rec.locationDescription}</p>

                  <dl className="msw-meta-grid">
                    <div>
                      <dt>Authority</dt>
                      <dd>{rec.authorityName}</dd>
                    </div>
                    <div>
                      <dt>Network Type</dt>
                      <dd>{formatLabel(rec.networkType)}</dd>
                    </div>
                    <div>
                      <dt>Length (m)</dt>
                      <dd>{rec.lengthMeters === null || rec.lengthMeters === undefined ? copy.unavailableText : `${rec.lengthMeters} m`}</dd>
                    </div>
                    <div>
                      <dt>Desilting Budget</dt>
                      <dd>
                        {rec.desiltingBudgetInrLakhs === null || rec.desiltingBudgetInrLakhs === undefined
                          ? copy.unavailableText
                          : `₹${rec.desiltingBudgetInrLakhs} Lakhs`}
                      </dd>
                    </div>
                    <div>
                      <dt>Publication Date</dt>
                      <dd>{rec.publicationDate || copy.unavailableText}</dd>
                    </div>
                    <div>
                      <dt>Last Verified</dt>
                      <dd>{rec.lastVerifiedAt || copy.unavailableText}</dd>
                    </div>
                  </dl>

                  {rec.plannedQuantityLabel && (
                    <p className="msw-small">
                      <strong>Planned vs Certified:</strong> {rec.plannedQuantityLabel}
                    </p>
                  )}

                  {!rec.priority?.rankable && (
                    <p className="msw-small msw-notice msw-notice--warn">
                      <strong>Why unranked:</strong> Missing {rec.priority?.missingInputs?.join(', ') || 'required published inputs'}.
                      Coverage: {rec.priority?.coveragePct ?? 0}%. Values are never estimated.
                    </p>
                  )}

                  {rec.hasSupersededOrWithdrawn && (
                    <p className="msw-small msw-notice msw-notice--danger" role="alert">
                      Linked notice set includes a Superseded or Withdrawn document — check Tab 4 before citing dates.
                    </p>
                  )}

                  <p className="msw-small msw-muted">{rec.notes}</p>
                  <p className="msw-small msw-muted">
                    <strong>Freshness reason:</strong> {rec.freshness?.reason}
                  </p>
                  <p className="msw-small msw-muted">
                    <strong>Origin:</strong> {formatLabel(rec.recordOrigin)}
                  </p>
                  {safeUrl ? (
                    <a className="msw-link" href={safeUrl} target="_blank" rel="noopener noreferrer">
                      Official Authority Portal ↗
                    </a>
                  ) : (
                    <span className="msw-small msw-muted">Official URL: {copy.unavailableText}</span>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {result.totalPages > 1 && (
          <nav className="msw-pagination" aria-label="Asset inventory pagination">
            <button
              type="button"
              className="msw-btn msw-btn--secondary"
              disabled={result.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous Page
            </button>
            <span className="msw-small">
              Page {result.page} of {result.totalPages}
            </span>
            <button
              type="button"
              className="msw-btn msw-btn--secondary"
              disabled={result.page >= result.totalPages}
              onClick={() => setPage((p) => Math.min(result.totalPages, p + 1))}
            >
              Next Page
            </button>
          </nav>
        )}
      </section>

      <section className="msw-panel" aria-labelledby="msw-calc-heading">
        <h3 id="msw-calc-heading">Interactive Prioritization Transparency Checker (Illustrative Only)</h3>
        <p className="msw-muted msw-small">
          Test how the open weighting model responds to published municipal inputs — clear any field to confirm that missing data blocks scoring rather than guessing zero.
        </p>
        <div className="msw-filter-grid">
          <div className="msw-field">
            <label htmlFor="msw-calc-flood">Flood Recurrence Score (0–100)</label>
            <input
              id="msw-calc-flood"
              type="number"
              min="0"
              max="100"
              value={calcInputs.floodRecurrenceScore}
              onChange={(e) => setCalcInputs((c) => ({ ...c, floodRecurrenceScore: e.target.value }))}
            />
          </div>
          <div className="msw-field">
            <label htmlFor="msw-calc-silt">Published Siltation Ratio % (0–100)</label>
            <input
              id="msw-calc-silt"
              type="number"
              min="0"
              max="100"
              value={calcInputs.siltationRatioPct}
              onChange={(e) => setCalcInputs((c) => ({ ...c, siltationRatioPct: e.target.value }))}
            />
          </div>
          <div className="msw-field">
            <label htmlFor="msw-calc-outfall">Outfall Bottleneck Score (0–100)</label>
            <input
              id="msw-calc-outfall"
              type="number"
              min="0"
              max="100"
              value={calcInputs.outfallBottleneckScore}
              onChange={(e) => setCalcInputs((c) => ({ ...c, outfallBottleneckScore: e.target.value }))}
            />
          </div>
          <div className="msw-field">
            <label htmlFor="msw-calc-facility">Critical Facility Exposure (0–100)</label>
            <input
              id="msw-calc-facility"
              type="number"
              min="0"
              max="100"
              value={calcInputs.criticalFacilityExposureScore}
              onChange={(e) => setCalcInputs((c) => ({ ...c, criticalFacilityExposureScore: e.target.value }))}
            />
          </div>
          <div className="msw-field">
            <label htmlFor="msw-calc-days">Days Since Last Verified Desilting</label>
            <input
              id="msw-calc-days"
              type="number"
              min="0"
              value={calcInputs.daysSinceLastDesilting}
              onChange={(e) => setCalcInputs((c) => ({ ...c, daysSinceLastDesilting: e.target.value }))}
            />
          </div>
        </div>

        <div className={`msw-notice ${calcResult.rankable ? 'msw-notice--info' : 'msw-notice--warn'}`} role="status" aria-live="polite">
          {calcResult.rankable ? (
            <>
              <strong>Computed Illustrative Score: {calcResult.score}/100 ({formatLabel(calcResult.tier)})</strong>
              <span className="msw-small"> — {calcResult.caveat}</span>
            </>
          ) : (
            <>
              <strong>Insufficient Data — Cannot Rank ({calcResult.coveragePct}% inputs present)</strong>
              <span className="msw-small">
                {' '}— Missing: {calcResult.missingInputs.join(', ')}. {calcResult.caveat}
              </span>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
