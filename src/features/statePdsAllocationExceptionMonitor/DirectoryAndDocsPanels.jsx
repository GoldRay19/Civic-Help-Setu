/**
 * @file DirectoryAndDocsPanels.jsx
 * @description Overview/Authority, Searchable Jurisdiction-Separated Directory
 * with Visual Summaries, and Document Provenance + Version Comparison panels (#5801).
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CATALOG_METADATA,
  CITIZEN_JOURNEYS,
  EXISTING_PDS_CROSS_LINKS,
  PARTICIPATING_DEPARTMENTS,
  RESPONSIBILITY_BOUNDARIES,
  SOURCE_DOCUMENTS,
  STATE_AUTHORITIES,
} from './catalog.js';
import {
  compareDocumentVersions,
  evaluateRecordFreshness,
  getAuthorityByState,
  getDistrictOptions,
  getMunicipalityOptions,
  getStateOptions,
  paginateItems,
  searchAndSortRecords,
  validateNoCrossJurisdictionMix,
} from './engine.js';
import { getSafeHttpsUrl } from './privacy.js';
import { COMMODITIES, DEFAULT_REFERENCE_DATE, EXCEPTION_CATEGORIES, FRESHNESS_STATES } from './schema.js';
import { GLOSSARY_TERMS } from './translations.js';
import VisualSummaries from './VisualSummaries.jsx';

function formatSlugLabel(value) {
  return String(value || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function OverviewAndAuthorityPanel({ language, plainLanguage, copy, onStartWorkflow }) {
  return (
    <div className="spds-stack">
      <section className="spds-card spds-boundary-card" aria-labelledby="spds-boundaries-heading">
        <h2 id="spds-boundaries-heading">
          {language === 'hi' ? 'Civic Help Setu क्या कर सकता है और क्या नहीं' : 'What Civic Help Setu Can & Cannot Do'}
        </h2>
        <p className="spds-muted">{CATALOG_METADATA.antiFabricationNotice}</p>
        <div className="spds-two-col">
          <div className="spds-subpanel spds-subpanel--ok">
            <h3>Can help with</h3>
            <ul>
              {RESPONSIBILITY_BOUNDARIES.canDo.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="spds-subpanel spds-subpanel--no">
            <h3>Does NOT do</h3>
            <ul>
              {RESPONSIBILITY_BOUNDARIES.cannotDo.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="spds-card" aria-labelledby="spds-journeys-heading">
        <div className="spds-section-head">
          <h2 id="spds-journeys-heading">
            {language === 'hi' ? 'मुख्य नागरिक यात्राएँ' : 'Primary Citizen Journeys'}
          </h2>
          <button type="button" className="spds-btn spds-btn--primary" onClick={onStartWorkflow}>
            {language === 'hi' ? 'अपवाद कार्यप्रवाह शुरू करें' : 'Start Exception Workflow'}
          </button>
        </div>
        <div className="spds-three-col">
          {CITIZEN_JOURNEYS.map((journey) => (
            <article key={journey.id} className="spds-subpanel">
              <h3>{language === 'hi' ? journey.titleHi : journey.titleEn}</h3>
              <p>{language === 'hi' ? journey.descriptionHi : journey.descriptionEn}</p>
              <ol className="spds-compact-list">
                {journey.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      </section>

      <section className="spds-card" aria-labelledby="spds-depts-heading">
        <h2 id="spds-depts-heading">Participating Departments & Escalation Roles</h2>
        <p className="spds-muted">
          Legal basis: {CATALOG_METADATA.legalBasis} · National Helpline:{' '}
          <strong>{CATALOG_METADATA.nationalHelpline}</strong> · ONORC Portability:{' '}
          <strong>{CATALOG_METADATA.onorcHelpline}</strong>
        </p>
        <div className="spds-table-wrap">
          <table className="spds-table">
            <caption>Participating central, state, district, and field offices</caption>
            <thead>
              <tr>
                <th scope="col">Level</th>
                <th scope="col">Department / Office</th>
                <th scope="col">Responsibility</th>
                <th scope="col">Official Link / Helpline</th>
              </tr>
            </thead>
            <tbody>
              {PARTICIPATING_DEPARTMENTS.map((dept) => {
                const safeUrl = getSafeHttpsUrl(dept.portalUrl);
                return (
                  <tr key={dept.id}>
                    <td>
                      <span className="spds-badge spds-badge--neutral">{formatSlugLabel(dept.level)}</span>
                    </td>
                    <td>{dept.name}</td>
                    <td>{dept.scope}</td>
                    <td>
                      {safeUrl ? (
                        <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                          Official portal
                        </a>
                      ) : (
                        <span className="spds-muted">Via state directory</span>
                      )}
                      <div className="spds-muted">{dept.helpline}</div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="spds-card" aria-labelledby="spds-glossary-heading">
        <h2 id="spds-glossary-heading">{copy.glossaryTitle}</h2>
        <p className="spds-muted">
          {plainLanguage
            ? 'Plain-language mode is active: specialist acronyms are explained in everyday words below.'
            : 'Toggle Plain Language in the toolbar for simplified reminders throughout the workspace.'}
        </p>
        <dl className="spds-glossary-grid">
          {GLOSSARY_TERMS.map((entry) => (
            <div key={entry.term} className="spds-subpanel">
              <dt><strong>{entry.term}</strong></dt>
              <dd>{language === 'hi' ? entry.plainHi : entry.plainEn}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="spds-card" aria-labelledby="spds-related-heading">
        <h2 id="spds-related-heading">Related Civic Help Setu PDS Tools (Reused, Not Duplicated)</h2>
        <div className="spds-three-col">
          {EXISTING_PDS_CROSS_LINKS.map((link) => (
            <article key={link.to} className="spds-subpanel">
              <h3>
                <Link to={link.to}>{link.title}</Link>
              </h3>
              <p className="spds-muted">{link.description}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function DirectoryAndSummariesPanel({
  records = [],
  copy,
  onPrefillWorkflow,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [stateCode, setStateCode] = useState('');
  const [district, setDistrict] = useState('');
  const [municipalityOrBlock, setMunicipalityOrBlock] = useState('');
  const [query, setQuery] = useState('');
  const [freshness, setFreshness] = useState('all');
  const [exceptionType, setExceptionType] = useState('all');
  const [commodity, setCommodity] = useState('all');
  const [completeness, setCompleteness] = useState('all');
  const [origin, setOrigin] = useState('all');
  const [includeArchived, setIncludeArchived] = useState(true);
  const [sortBy, setSortBy] = useState('freshness_priority');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(4);

  const stateOptions = useMemo(() => getStateOptions(), []);
  const districtOptions = useMemo(() => getDistrictOptions(stateCode, records), [stateCode, records]);
  const municipalityOptions = useMemo(
    () => getMunicipalityOptions(stateCode, district, records),
    [stateCode, district, records],
  );

  const filtered = useMemo(
    () =>
      searchAndSortRecords(records, {
        stateCode,
        district,
        municipalityOrBlock,
        query,
        freshness,
        exceptionType,
        commodity,
        completeness,
        origin,
        includeArchived,
        sortBy,
      }),
    [
      records,
      stateCode,
      district,
      municipalityOrBlock,
      query,
      freshness,
      exceptionType,
      commodity,
      completeness,
      origin,
      includeArchived,
      sortBy,
    ],
  );

  const paged = useMemo(() => paginateItems(filtered, page, pageSize), [filtered, page, pageSize]);
  const boundaryCheck = useMemo(() => validateNoCrossJurisdictionMix(filtered), [filtered]);
  const activeAuthority = stateCode ? getAuthorityByState(stateCode) : null;

  const hasConflict = filtered.some((r) => r.freshness?.status === FRESHNESS_STATES.CONFLICTING);
  const hasStale = filtered.some((r) => r.freshness?.status === FRESHNESS_STATES.STALE);
  const hasIncomplete = filtered.some((r) => !r.completeness?.isComplete);

  const updateFilter = (setter, value) => {
    setter(value);
    setPage(1);
  };

  const handleStateChange = (nextState) => {
    setStateCode(nextState);
    setDistrict('');
    setMunicipalityOrBlock('');
    setPage(1);
  };

  const handleDistrictChange = (nextDistrict) => {
    setDistrict(nextDistrict);
    setMunicipalityOrBlock('');
    setPage(1);
  };

  const resetFilters = () => {
    setStateCode('');
    setDistrict('');
    setMunicipalityOrBlock('');
    setQuery('');
    setFreshness('all');
    setExceptionType('all');
    setCommodity('all');
    setCompleteness('all');
    setOrigin('all');
    setIncludeArchived(true);
    setSortBy('freshness_priority');
    setPage(1);
  };

  const docsInScope = useMemo(
    () => (stateCode ? SOURCE_DOCUMENTS.filter((d) => d.stateCode === stateCode || d.stateCode === 'CENTRAL') : SOURCE_DOCUMENTS),
    [stateCode],
  );

  return (
    <div className="spds-stack">
      <section className="spds-card" aria-labelledby="spds-filter-heading">
        <div className="spds-section-head">
          <div>
            <h2 id="spds-filter-heading">Jurisdiction-Separated Search & Facets</h2>
            <p className="spds-muted">
              Select a State / UT to isolate one authority at a time. District and local body options cascade strictly within your chosen state.
            </p>
          </div>
          <button type="button" className="spds-btn spds-btn--ghost" onClick={resetFilters}>
            Reset All Filters
          </button>
        </div>

        <div className="spds-filter-grid">
          <div className="spds-field">
            <label htmlFor="spds-dir-state">State / UT Authority</label>
            <select id="spds-dir-state" value={stateCode} onChange={(e) => handleStateChange(e.target.value)}>
              <option value="">All authorities (view only — do not mix)</option>
              {stateOptions.map((opt) => (
                <option key={opt.stateCode} value={opt.stateCode}>
                  {opt.stateName} ({opt.stateCode})
                </option>
              ))}
            </select>
          </div>

          <div className="spds-field">
            <label htmlFor="spds-dir-district">District</label>
            <select
              id="spds-dir-district"
              value={district}
              onChange={(e) => handleDistrictChange(e.target.value)}
              disabled={!stateCode}
            >
              <option value="">{stateCode ? 'All districts in state' : 'Select state first'}</option>
              {districtOptions.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          <div className="spds-field">
            <label htmlFor="spds-dir-muni">Municipality / Block / Circle</label>
            <select
              id="spds-dir-muni"
              value={municipalityOrBlock}
              onChange={(e) => updateFilter(setMunicipalityOrBlock, e.target.value)}
              disabled={!district}
            >
              <option value="">{district ? 'All local bodies in district' : 'Select district first'}</option>
              {municipalityOptions.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          <div className="spds-field">
            <label htmlFor="spds-dir-query">Keyword Search</label>
            <input
              id="spds-dir-query"
              type="search"
              value={query}
              onChange={(e) => updateFilter(setQuery, e.target.value)}
              placeholder="FPS code, district, commodity, notice..."
            />
          </div>

          <div className="spds-field">
            <label htmlFor="spds-dir-freshness">Verification Freshness</label>
            <select id="spds-dir-freshness" value={freshness} onChange={(e) => updateFilter(setFreshness, e.target.value)}>
              <option value="all">All freshness states</option>
              {Object.values(FRESHNESS_STATES).map((st) => (
                <option key={st} value={st}>{formatSlugLabel(st)}</option>
              ))}
            </select>
          </div>

          <div className="spds-field">
            <label htmlFor="spds-dir-exception">Exception Category</label>
            <select id="spds-dir-exception" value={exceptionType} onChange={(e) => updateFilter(setExceptionType, e.target.value)}>
              <option value="all">All exception types</option>
              {EXCEPTION_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>{formatSlugLabel(cat)}</option>
              ))}
            </select>
          </div>

          <div className="spds-field">
            <label htmlFor="spds-dir-commodity">Commodity</label>
            <select id="spds-dir-commodity" value={commodity} onChange={(e) => updateFilter(setCommodity, e.target.value)}>
              <option value="all">All commodities</option>
              {COMMODITIES.map((c) => (
                <option key={c} value={c}>{formatSlugLabel(c)}</option>
              ))}
            </select>
          </div>

          <div className="spds-field">
            <label htmlFor="spds-dir-completeness">Record Completeness</label>
            <select id="spds-dir-completeness" value={completeness} onChange={(e) => updateFilter(setCompleteness, e.target.value)}>
              <option value="all">Complete & incomplete</option>
              <option value="complete">Complete only</option>
              <option value="incomplete">Incomplete / unavailable fields</option>
            </select>
          </div>

          <div className="spds-field">
            <label htmlFor="spds-dir-origin">Record Origin</label>
            <select id="spds-dir-origin" value={origin} onChange={(e) => updateFilter(setOrigin, e.target.value)}>
              <option value="all">All origins</option>
              <option value="official_notice_reference">Official Notice Reference</option>
              <option value="existing_directory_snapshot">Shared /pds-shops Snapshot</option>
              <option value="illustrative_allocation_fixture">Illustrative Fixture (Demo)</option>
            </select>
          </div>

          <div className="spds-field">
            <label htmlFor="spds-dir-sort">Sort Order</label>
            <select id="spds-dir-sort" value={sortBy} onChange={(e) => updateFilter(setSortBy, e.target.value)}>
              <option value="freshness_priority">Caution / needs review first</option>
              <option value="verified_newest">Last verified (newest)</option>
              <option value="verified_oldest">Last verified (oldest)</option>
              <option value="pub_newest">Publication date (newest)</option>
              <option value="title_asc">Title (A–Z)</option>
              <option value="state_asc">Jurisdiction (A–Z)</option>
            </select>
          </div>
        </div>

        <label className="spds-checkbox-row">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => updateFilter(setIncludeArchived, e.target.checked)}
          />
          <span>Include superseded and withdrawn notices in results</span>
        </label>

        <div className="spds-banner-stack">
          <div
            className={`spds-banner ${boundaryCheck.valid ? 'spds-banner--info' : 'spds-banner--warn'}`}
            role="status"
          >
            <strong>Authority Boundary:</strong>{' '}
            {activeAuthority
              ? `${activeAuthority.authorityName} — ${activeAuthority.boundaryNote}`
              : boundaryCheck.message}
          </div>
          {hasConflict && (
            <div className="spds-banner spds-banner--danger" role="alert">
              <strong>Conflicting Notices:</strong> {copy.conflictBanner}
            </div>
          )}
          {hasStale && (
            <div className="spds-banner spds-banner--warn" role="status">
              <strong>Stale Verification:</strong> {copy.staleBanner}
            </div>
          )}
          {hasIncomplete && (
            <div className="spds-banner spds-banner--neutral" role="status">
              <strong>Incomplete Records Shown Honestly:</strong> {copy.incompleteBanner}
            </div>
          )}
        </div>
      </section>

      <VisualSummaries records={filtered} documents={docsInScope} />

      <section className="spds-card" aria-labelledby="spds-results-heading">
        <div className="spds-section-head">
          <h3 id="spds-results-heading">
            Indexed Records ({paged.totalItems})
          </h3>
          <div className="spds-inline-controls">
            <label htmlFor="spds-page-size">Per page</label>
            <select
              id="spds-page-size"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
            >
              <option value={4}>4</option>
              <option value={6}>6</option>
              <option value={10}>10</option>
            </select>
          </div>
        </div>

        {paged.totalItems === 0 ? (
          <EmptyState
            title="No matching PDS records found"
            message="Try clearing a filter, selecting another municipality, or enabling superseded/withdrawn notices."
            actionLabel="Reset All Filters"
            onAction={resetFilters}
            provenanceNote={`Reference catalog date: ${referenceDate}. Missing entries do not imply zero stock or no active shops.`}
          />
        ) : (
          <>
            <div className="spds-record-grid">
              {paged.items.map((rec) => (
                <article key={rec.recordId} className="spds-record-card">
                  <div className="spds-record-card__top">
                    <span className={`spds-badge spds-badge--${rec.freshness?.status}`}>
                      {rec.freshness?.label}
                    </span>
                    <span className={`spds-badge spds-badge--${rec.lifecycleState}`}>
                      {formatSlugLabel(rec.lifecycleState)}
                    </span>
                    <span className="spds-badge spds-badge--neutral">
                      {formatSlugLabel(rec.recordOrigin)}
                    </span>
                  </div>
                  <h4>{rec.title}</h4>
                  <p className="spds-muted">
                    <strong>Jurisdiction:</strong> {rec.stateName} / {rec.district} / {rec.municipalityOrBlock} ·{' '}
                    <strong>FPS:</strong> {rec.fpsCode || 'Unavailable'}
                  </p>
                  <p>{rec.summary}</p>
                  <dl className="spds-mini-meta">
                    <div>
                      <dt>Allocation Month</dt>
                      <dd>{rec.allocationMonth || 'Unavailable'}</dd>
                    </div>
                    <div>
                      <dt>Allocated (qtl)</dt>
                      <dd>{rec.allocatedQuintals ?? 'Unavailable'}</dd>
                    </div>
                    <div>
                      <dt>Distributed (qtl)</dt>
                      <dd>{rec.distributedQuintals ?? 'Unavailable'}</dd>
                    </div>
                    <div>
                      <dt>Closing (qtl)</dt>
                      <dd>{rec.reportedClosingQuintals ?? 'Unavailable'}</dd>
                    </div>
                    <div>
                      <dt>Published</dt>
                      <dd>{rec.publicationDate || 'Unavailable'}</dd>
                    </div>
                    <div>
                      <dt>Last Verified</dt>
                      <dd>{rec.lastVerifiedAt ? rec.freshness?.formattedDate : 'Unavailable'}</dd>
                    </div>
                  </dl>
                  {!rec.completeness?.isComplete && (
                    <p className="spds-incomplete-note">
                      <strong>Unavailable / Missing:</strong> {rec.completeness.missingFields.join(', ')}.{' '}
                      {rec.missingFieldsNote}
                    </p>
                  )}
                  <div className="spds-record-card__actions">
                    {rec.primaryUrl ? (
                      <a href={rec.primaryUrl} target="_blank" rel="noopener noreferrer" className="spds-btn spds-btn--ghost">
                        Official Source
                      </a>
                    ) : (
                      <span className="spds-muted">Official link unavailable</span>
                    )}
                    <button
                      type="button"
                      className="spds-btn spds-btn--primary"
                      onClick={() => onPrefillWorkflow(rec)}
                    >
                      Prepare Exception Draft
                    </button>
                  </div>
                </article>
              ))}
            </div>

            <nav className="spds-pagination" aria-label="Record list pagination">
              <span className="spds-muted" aria-live="polite">
                Showing {paged.startDisplay}–{paged.endDisplay} of {paged.totalItems} records (page {paged.currentPage} of {paged.totalPages})
              </span>
              <div className="spds-inline-controls">
                <button
                  type="button"
                  className="spds-btn spds-btn--ghost"
                  disabled={!paged.hasPrev}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="spds-btn spds-btn--ghost"
                  disabled={!paged.hasNext}
                  onClick={() => setPage((p) => Math.min(paged.totalPages, p + 1))}
                >
                  Next
                </button>
              </div>
            </nav>
          </>
        )}
      </section>
    </div>
  );
}

export function DocumentsAndVersionsPanel({ referenceDate = DEFAULT_REFERENCE_DATE }) {
  const [stateFilter, setStateFilter] = useState('all');
  const [lifecycleFilter, setLifecycleFilter] = useState('all');
  const [docAId, setDocAId] = useState('doc-dl-appeal-2022');
  const [docBId, setDocBId] = useState('doc-dl-epos-2026-12');

  const docs = useMemo(
    () =>
      SOURCE_DOCUMENTS.filter((doc) => {
        if (stateFilter !== 'all' && doc.stateCode !== stateFilter) return false;
        if (lifecycleFilter !== 'all' && doc.lifecycleState !== lifecycleFilter) return false;
        return true;
      }),
    [stateFilter, lifecycleFilter],
  );

  const docA = SOURCE_DOCUMENTS.find((d) => d.documentId === docAId) || null;
  const docB = SOURCE_DOCUMENTS.find((d) => d.documentId === docBId) || null;
  const diff = useMemo(() => compareDocumentVersions(docA, docB), [docA, docB]);

  return (
    <div className="spds-stack">
      <section className="spds-card" aria-labelledby="spds-compare-heading">
        <h2 id="spds-compare-heading">Side-by-Side Notice Version Comparison</h2>
        <p className="spds-muted">
          Compare an older circular against a replacement notice to see changed dates, policies, or withdrawn statuses. Cross-authority comparisons show a clear warning.
        </p>
        <div className="spds-two-col">
          <div className="spds-field">
            <label htmlFor="spds-doc-a">Version A (baseline / older)</label>
            <select id="spds-doc-a" value={docAId} onChange={(e) => setDocAId(e.target.value)}>
              {SOURCE_DOCUMENTS.map((d) => (
                <option key={d.documentId} value={d.documentId}>
                  [{d.stateCode}] {d.version} — {d.title} ({d.lifecycleState})
                </option>
              ))}
            </select>
          </div>
          <div className="spds-field">
            <label htmlFor="spds-doc-b">Version B (newer / comparison)</label>
            <select id="spds-doc-b" value={docBId} onChange={(e) => setDocBId(e.target.value)}>
              {SOURCE_DOCUMENTS.map((d) => (
                <option key={d.documentId} value={d.documentId}>
                  [{d.stateCode}] {d.version} — {d.title} ({d.lifecycleState})
                </option>
              ))}
            </select>
          </div>
        </div>

        {diff.crossAuthorityWarning && (
          <div className="spds-banner spds-banner--warn" role="alert">
            {diff.crossAuthorityWarning}
          </div>
        )}

        {diff.valid && (
          <div className="spds-table-wrap">
            <table className="spds-table">
              <caption>
                Comparison between {docA.version} ({docA.documentId}) and {docB.version} ({docB.documentId}) — {diff.changedCount} field(s) differ
              </caption>
              <thead>
                <tr>
                  <th scope="col">Field</th>
                  <th scope="col">Version A ({docA.version})</th>
                  <th scope="col">Version B ({docB.version})</th>
                  <th scope="col">Change</th>
                </tr>
              </thead>
              <tbody>
                {diff.rows.map((row) => (
                  <tr key={row.key} className={`spds-diff-row--${row.diff}`}>
                    <th scope="row">{row.label}</th>
                    <td>{row.valA}</td>
                    <td>{row.valB}</td>
                    <td>
                      <span className={`spds-badge spds-badge--diff-${row.diff}`}>
                        {formatSlugLabel(row.diff)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="spds-card" aria-labelledby="spds-docs-heading">
        <div className="spds-section-head">
          <h2 id="spds-docs-heading">Document & Notice Provenance Ledger</h2>
          <div className="spds-inline-controls">
            <label htmlFor="spds-doc-state">State</label>
            <select id="spds-doc-state" value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
              <option value="all">All</option>
              <option value="CENTRAL">Central (NFSA)</option>
              {STATE_AUTHORITIES.map((a) => (
                <option key={a.stateCode} value={a.stateCode}>{a.stateName}</option>
              ))}
            </select>
            <label htmlFor="spds-doc-lifecycle">Lifecycle</label>
            <select id="spds-doc-lifecycle" value={lifecycleFilter} onChange={(e) => setLifecycleFilter(e.target.value)}>
              <option value="all">All states</option>
              <option value="active">Active</option>
              <option value="superseded">Superseded</option>
              <option value="withdrawn">Withdrawn</option>
            </select>
          </div>
        </div>

        <div className="spds-record-grid">
          {docs.map((doc) => {
            const freshness = evaluateRecordFreshness(doc, referenceDate);
            const safeUrl = getSafeHttpsUrl(doc.url);
            return (
              <article key={doc.documentId} className="spds-record-card">
                <div className="spds-record-card__top">
                  <span className={`spds-badge spds-badge--${doc.lifecycleState}`}>
                    {formatSlugLabel(doc.lifecycleState)}
                  </span>
                  <span className={`spds-badge spds-badge--${freshness.status}`}>{freshness.label}</span>
                  <span className="spds-badge spds-badge--neutral">{doc.stateCode} · {doc.version}</span>
                </div>
                <h3>{doc.title}</h3>
                <p className="spds-muted">{doc.publisher}</p>
                <p>{doc.summary}</p>
                {doc.lifecycleState === 'superseded' && doc.supersededById && (
                  <p className="spds-banner spds-banner--warn">
                    Superseded by <strong>{doc.supersededById}</strong>.{' '}
                    <button
                      type="button"
                      className="spds-link-btn"
                      onClick={() => {
                        setDocAId(doc.documentId);
                        setDocBId(doc.supersededById);
                      }}
                    >
                      Compare with replacement
                    </button>
                  </p>
                )}
                {doc.lifecycleState === 'withdrawn' && (
                  <p className="spds-banner spds-banner--danger" role="alert">
                    <strong>Withdrawn — do not rely on this notice:</strong> {doc.withdrawnReason}
                  </p>
                )}
                <dl className="spds-mini-meta">
                  <div>
                    <dt>Published</dt>
                    <dd>{doc.publicationDate || 'Unavailable'}</dd>
                  </div>
                  <div>
                    <dt>Effective</dt>
                    <dd>{doc.effectiveDate || 'Unavailable'}</dd>
                  </div>
                  <div>
                    <dt>Last Verified</dt>
                    <dd>{doc.lastVerifiedAt ? freshness.formattedDate : 'Unavailable'}</dd>
                  </div>
                </dl>
                {Array.isArray(doc.officialFieldsUnavailable) && doc.officialFieldsUnavailable.length > 0 && (
                  <p className="spds-incomplete-note">
                    <strong>Not published here:</strong> {doc.officialFieldsUnavailable.join('; ')}.
                  </p>
                )}
                <div className="spds-record-card__actions">
                  {safeUrl ? (
                    <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="spds-btn spds-btn--ghost">
                      Open Official Source
                    </a>
                  ) : (
                    <span className="spds-muted">No verified HTTPS link</span>
                  )}
                  <button
                    type="button"
                    className="spds-btn spds-btn--ghost"
                    onClick={() => setDocBId(doc.documentId)}
                  >
                    Load into Version B
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
