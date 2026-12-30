/**
 * @file ExplorerPanels.jsx
 * @description Accessible UI panels for the Public Government School Recognition
 * Renewal and Inspection Record Version Explorer (#5620).
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import { formatVerificationDate } from '../../services/sourceVerificationService.js';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  DATA_STATES,
  DATA_STATE_LABELS,
  DOCUMENT_TYPES,
  DOCUMENT_TYPE_LABELS,
  EDITORIAL_STATE_LABELS,
  EDITORIAL_TRANSITIONS,
  EDITORIAL_TRIGGER_LABELS,
  RECOGNITION_STATUSES,
  RECOGNITION_STATUS_LABELS,
} from './schemas.js';
import {
  INGESTION_PRESETS,
  MODULE_META,
  RELATED_CIVIC_GUIDES,
} from './catalog.js';
import {
  buildEvidenceBundle,
  buildRecordsCsv,
  compareDocumentVersions,
  computeExplorerSummary,
  getJurisdictionFilterOptions,
} from './engine.js';
import { evaluateDocumentIngestion } from './ingestion.js';
import { inspectLegalAmbiguity, inspectSensitiveContent } from './privacy.js';

function formatDateSafe(value) {
  if (!value) return 'Unavailable';
  return formatVerificationDate(value) || value;
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function StateBadge({ state }) {
  const safeState = DATA_STATE_LABELS[state] ? state : DATA_STATES.INCOMPLETE;
  return (
    <span className={`sre-badge sre-badge--${safeState}`}>
      {DATA_STATE_LABELS[safeState]}
    </span>
  );
}

export function OverviewPanel({ authorities, plainLanguage }) {
  const schemaEntities = [
    {
      name: 'Authority',
      purpose: 'Government department, board, or district desk publishing orders and inspections.',
      keyFields: 'id, name, tier, jurisdictionId, portalUrl, reviewedAt',
    },
    {
      name: 'Jurisdiction',
      purpose: 'Strict cascading boundary (Union → State → District → Block/Zone) preventing silent mixing.',
      keyFields: 'id, level, stateCode, stateName, districtName, blockOrZoneName, parentJurisdictionId',
    },
    {
      name: 'Programme / Facility',
      purpose: 'Masked public school or programme record linked across orders and inspections.',
      keyFields: 'id, maskedCode, displayName, facilityType, programmes, authorityId, jurisdictionId',
    },
    {
      name: 'Document',
      purpose: 'Versioned recognition order, renewal conditions notice, inspection summary, or status change.',
      keyFields: 'lineageId, version, supersedesId, effectiveFrom, effectiveTo, sourceUrl, retrievedAt, reviewedAt, contentHash',
    },
    {
      name: 'Status',
      purpose: 'Current or historical status explicitly anchored to a published document, source URL, and review date.',
      keyFields: 'documentId, statusCode, explicitState, isCurrent, sourceUrl, reviewedAt, explanation',
    },
  ];

  return (
    <div className="sre-stack">
      <div className="sre-grid">
        <section className="sre-card" aria-labelledby="sre-does-heading">
          <h2 id="sre-does-heading">What this explorer helps you do</h2>
          <ul className="sre-list">
            <li>Distinguish current recognition orders from superseded historical versions.</li>
            <li>Link every displayed rule or status to an official source URL, retrieval timestamp, and review date.</li>
            <li>Flag conflicting, stale, unavailable, withdrawn, incomplete, and missing-update records explicitly.</li>
            <li>Compare document versions side by side and export sanitized JSON/CSV evidence bundles.</li>
            <li>Keep user-submitted observations strictly separated from authority-published records.</li>
          </ul>
        </section>

        <section className="sre-card" aria-labelledby="sre-never-heading">
          <h2 id="sre-never-heading">Out of scope (never done here)</h2>
          <ul className="sre-list">
            <li>Does <strong>not</strong> decide legal rights or resolve statutory disputes automatically.</li>
            <li>Does <strong>not</strong> certify school compliance, safety, or accreditation.</li>
            <li>Does <strong>not</strong> submit official recognition or renewal applications.</li>
            <li>Does <strong>not</strong> infer missing renewal orders, unpublished scores, or live portal status.</li>
            <li>Does <strong>not</strong> collect student, parent, teacher, or official personal records.</li>
          </ul>
        </section>
      </div>

      <section className="sre-card" aria-labelledby="sre-schemas-heading">
        <h2 id="sre-schemas-heading">Reusable Data Model (Schema v{MODULE_META.schemaVersion})</h2>
        <p className="sre-muted">
          {plainLanguage
            ? 'Every record follows five simple building blocks so orders, conditions, and inspections stay linked over time.'
            : `${MODULE_META.reviewCadence} Reference evaluation date: ${MODULE_META.referenceDate}.`}
        </p>
        <div className="sre-table-wrap">
          <table className="sre-table">
            <caption>Core reusable schemas for school recognition tracking</caption>
            <thead>
              <tr>
                <th scope="col">Entity</th>
                <th scope="col">Purpose</th>
                <th scope="col">Core Fields</th>
              </tr>
            </thead>
            <tbody>
              {schemaEntities.map((entity) => (
                <tr key={entity.name}>
                  <th scope="row">{entity.name}</th>
                  <td>{entity.purpose}</td>
                  <td><code>{entity.keyFields}</code></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="sre-card" aria-labelledby="sre-states-heading">
        <h2 id="sre-states-heading">Explicit Record &amp; Freshness States</h2>
        <div className="sre-badge-row">
          {Object.values(DATA_STATES).map((state) => (
            <StateBadge key={state} state={state} />
          ))}
        </div>
        <p className="sre-muted" style={{ marginTop: '0.65rem' }}>
          Explicit states (<code>conflicting</code>, <code>unavailable</code>, <code>withdrawn</code>,{' '}
          <code>missing_update</code>, <code>incomplete</code>, <code>historical_superseded</code>) always override
          calendar-age thresholds (<code>91–180d</code> aging, <code>&gt;180d</code> stale).
        </p>
      </section>

      <section className="sre-card" aria-labelledby="sre-authorities-heading">
        <h2 id="sre-authorities-heading">Participating Statutory Portals &amp; Authorities</h2>
        <div className="sre-table-wrap">
          <table className="sre-table">
            <caption>Official education authorities linked to reference records</caption>
            <thead>
              <tr>
                <th scope="col">Authority</th>
                <th scope="col">Tier</th>
                <th scope="col">Statutory Role</th>
                <th scope="col">Official Portal</th>
                <th scope="col">Reviewed</th>
              </tr>
            </thead>
            <tbody>
              {authorities.map((auth) => {
                const href = safeHttpUrl(auth.portalUrl);
                return (
                  <tr key={auth.id}>
                    <th scope="row">{auth.name}</th>
                    <td>{auth.tier}</td>
                    <td>{auth.statutoryRole}</td>
                    <td>
                      {href ? (
                        <a href={href} className="sre-link" target="_blank" rel="noopener noreferrer">
                          {href}
                        </a>
                      ) : (
                        'Unavailable'
                      )}
                    </td>
                    <td>{formatDateSafe(auth.reviewedAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="sre-card" aria-labelledby="sre-crosslinks-heading">
        <h2 id="sre-crosslinks-heading">Related Civic Help Setu School Guides</h2>
        <div className="sre-grid">
          {RELATED_CIVIC_GUIDES.map((guide) => (
            <article key={guide.to} className="sre-kpi">
              <Link to={guide.to} className="sre-link" style={{ fontWeight: 700 }}>
                {guide.title}
              </Link>
              <p className="sre-muted" style={{ margin: '0.35rem 0 0' }}>{guide.summary}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function TimelineExplorerPanel({
  records,
  separateObservations,
  crossAuthority,
  jurisdictions,
  authorities,
  facilities,
  editorialQueue,
  filters,
  onFiltersChange,
  onResetFilters,
  onSelectForComparison,
  copy,
}) {
  const filterOptions = useMemo(
    () => getJurisdictionFilterOptions(jurisdictions, authorities, filters),
    [jurisdictions, authorities, filters],
  );

  const summary = useMemo(
    () => computeExplorerSummary(records.map((item) => item.record), editorialQueue),
    [records, editorialQueue],
  );

  const distributionRows = useMemo(
    () =>
      Object.values(DATA_STATES)
        .map((state) => ({
          state,
          label: DATA_STATE_LABELS[state],
          count: summary.countsByState[state] || 0,
        }))
        .filter((row) => row.count > 0),
    [summary],
  );

  const maxBar = Math.max(1, ...distributionRows.map((r) => r.count));

  const updateFilter = (key, value) => {
    const next = { ...filters, [key]: value };
    if (key === 'stateName') {
      next.districtName = '';
      next.blockOrZoneName = '';
      next.authorityId = '';
    } else if (key === 'districtName') {
      next.blockOrZoneName = '';
      next.authorityId = '';
    } else if (key === 'blockOrZoneName') {
      next.authorityId = '';
    }
    onFiltersChange(next);
  };

  return (
    <div className="sre-stack">
      <section className="sre-card" aria-labelledby="sre-filters-heading">
        <div className="sre-actions-row" style={{ justifyContent: 'space-between', marginBottom: '0.75rem' }}>
          <h2 id="sre-filters-heading" style={{ margin: 0 }}>Search &amp; Strict Jurisdiction Filters</h2>
          <button type="button" className="sre-btn sre-btn--sm" onClick={onResetFilters}>
            Reset Filters
          </button>
        </div>

        <div className="sre-grid--filters">
          <div className="sre-field">
            <label htmlFor="sre-search">Search orders, rules, or schools</label>
            <input
              id="sre-search"
              type="search"
              className="sre-input"
              value={filters.search}
              placeholder="e.g., RTE, fire NOC, SCH-MH-PUN-01..."
              onChange={(e) => updateFilter('search', e.target.value)}
            />
          </div>

          <div className="sre-field">
            <label htmlFor="sre-state-filter">State / UT</label>
            <select
              id="sre-state-filter"
              className="sre-select"
              value={filters.stateName}
              onChange={(e) => updateFilter('stateName', e.target.value)}
            >
              <option value="">All States / UTs</option>
              {filterOptions.states.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          <div className="sre-field">
            <label htmlFor="sre-district-filter">District</label>
            <select
              id="sre-district-filter"
              className="sre-select"
              value={filters.districtName}
              onChange={(e) => updateFilter('districtName', e.target.value)}
            >
              <option value="">All Districts</option>
              {filterOptions.districts.map((dist) => (
                <option key={dist} value={dist}>{dist}</option>
              ))}
            </select>
          </div>

          <div className="sre-field">
            <label htmlFor="sre-block-filter">Block / Zone</label>
            <select
              id="sre-block-filter"
              className="sre-select"
              value={filters.blockOrZoneName}
              onChange={(e) => updateFilter('blockOrZoneName', e.target.value)}
            >
              <option value="">All Blocks / Zones</option>
              {filterOptions.blocks.map((blk) => (
                <option key={blk} value={blk}>{blk}</option>
              ))}
            </select>
          </div>

          <div className="sre-field">
            <label htmlFor="sre-authority-filter">Issuing Authority</label>
            <select
              id="sre-authority-filter"
              className="sre-select"
              value={filters.authorityId}
              onChange={(e) => updateFilter('authorityId', e.target.value)}
            >
              <option value="">All Authorities</option>
              {filterOptions.authorities.map((auth) => (
                <option key={auth.id} value={auth.id}>{auth.shortName}</option>
              ))}
            </select>
          </div>

          <div className="sre-field">
            <label htmlFor="sre-facility-filter">School / Facility</label>
            <select
              id="sre-facility-filter"
              className="sre-select"
              value={filters.facilityId}
              onChange={(e) => updateFilter('facilityId', e.target.value)}
            >
              <option value="">All Facilities</option>
              {facilities.map((fac) => (
                <option key={fac.id} value={fac.id}>{fac.maskedCode} — {fac.displayName}</option>
              ))}
            </select>
          </div>

          <div className="sre-field">
            <label htmlFor="sre-doctype-filter">Document Type</label>
            <select
              id="sre-doctype-filter"
              className="sre-select"
              value={filters.documentType}
              onChange={(e) => updateFilter('documentType', e.target.value)}
            >
              <option value="">All Document Types</option>
              {Object.values(DOCUMENT_TYPES).map((dt) => (
                <option key={dt} value={dt}>{DOCUMENT_TYPE_LABELS[dt]}</option>
              ))}
            </select>
          </div>

          <div className="sre-field">
            <label htmlFor="sre-scope-filter">Current vs Historical</label>
            <select
              id="sre-scope-filter"
              className="sre-select"
              value={filters.recordScope}
              onChange={(e) => updateFilter('recordScope', e.target.value)}
            >
              <option value="all">All Versions (Current + Historical)</option>
              <option value="current">Current Applicable Only</option>
              <option value="historical">Historical / Superseded Only</option>
            </select>
          </div>

          <div className="sre-field">
            <label htmlFor="sre-datastate-filter">Data / Freshness State</label>
            <select
              id="sre-datastate-filter"
              className="sre-select"
              value={filters.dataState}
              onChange={(e) => updateFilter('dataState', e.target.value)}
            >
              <option value="">All States</option>
              {Object.values(DATA_STATES).map((st) => (
                <option key={st} value={st}>{DATA_STATE_LABELS[st]}</option>
              ))}
            </select>
          </div>

          <div className="sre-field">
            <label htmlFor="sre-statuscode-filter">Recognition Status</label>
            <select
              id="sre-statuscode-filter"
              className="sre-select"
              value={filters.statusCode}
              onChange={(e) => updateFilter('statusCode', e.target.value)}
            >
              <option value="">All Statuses</option>
              {Object.values(RECOGNITION_STATUSES).map((sc) => (
                <option key={sc} value={sc}>{RECOGNITION_STATUS_LABELS[sc]}</option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {crossAuthority.hasMultipleAuthorities && (
        <div className="sre-banner sre-banner--warning" role="alert">
          <strong>Cross-Authority Boundary Notice ({crossAuthority.authorityCount} authorities shown):</strong>{' '}
          {copy.crossAuthorityWarning}
        </div>
      )}

      <section aria-label="Explorer Summary Metrics" className="sre-grid--kpi">
        <div className="sre-kpi">
          <span className="sre-kpi__value">{summary.totalRecords}</span>
          <span className="sre-kpi__label">Matching Official Records</span>
        </div>
        <div className="sre-kpi">
          <span className="sre-kpi__value">{summary.currentCount}</span>
          <span className="sre-kpi__label">Current Orders</span>
        </div>
        <div className="sre-kpi">
          <span className="sre-kpi__value">{summary.historicalCount}</span>
          <span className="sre-kpi__label">Historical / Superseded</span>
        </div>
        <div className="sre-kpi">
          <span className="sre-kpi__value">{summary.conflictCount}</span>
          <span className="sre-kpi__label">Conflicting Records</span>
        </div>
        <div className="sre-kpi">
          <span className="sre-kpi__value">{summary.staleCount}</span>
          <span className="sre-kpi__label">Stale (&gt;180d)</span>
        </div>
        <div className="sre-kpi">
          <span className="sre-kpi__value">{summary.missingUpdateCount}</span>
          <span className="sre-kpi__label">Missing Updates</span>
        </div>
        <div className="sre-kpi">
          <span className="sre-kpi__value">{summary.unavailableCount}</span>
          <span className="sre-kpi__label">Unavailable Sources</span>
        </div>
        <div className="sre-kpi">
          <span className="sre-kpi__value">{summary.openActionItemsKnownTotal}</span>
          <span className="sre-kpi__label">
            Open Action Items (across {summary.openActionItemsKnownRecords} known; {summary.openActionItemsUnavailableCount} unavailable excluded)
          </span>
        </div>
      </section>

      {distributionRows.length > 0 && (
        <section className="sre-card" aria-labelledby="sre-chart-heading">
          <h2 id="sre-chart-heading">Record Health &amp; Freshness Breakdown</h2>
          <div
            className="sre-bar-list"
            role="img"
            aria-label={`Record distribution: ${distributionRows.map((r) => `${r.label} ${r.count}`).join(', ')}`}
          >
            {distributionRows.map((row) => (
              <div key={row.state} className="sre-bar-item">
                <span>{row.label}</span>
                <div className="sre-bar-track">
                  <div
                    className="sre-bar-fill"
                    style={{ width: `${Math.round((row.count / maxBar) * 100)}%` }}
                  />
                </div>
                <strong style={{ textAlign: 'right' }}>{row.count}</strong>
              </div>
            ))}
          </div>
          <details style={{ marginTop: '0.75rem' }}>
            <summary className="sre-link" style={{ cursor: 'pointer' }}>
              View accessible count table
            </summary>
            <div className="sre-table-wrap" style={{ marginTop: '0.5rem' }}>
              <table className="sre-table" style={{ minWidth: 320 }}>
                <caption>Counts of matching official records by data state</caption>
                <thead>
                  <tr>
                    <th scope="col">State</th>
                    <th scope="col">Count</th>
                  </tr>
                </thead>
                <tbody>
                  {distributionRows.map((row) => (
                    <tr key={row.state}>
                      <td>{row.label}</td>
                      <td>{row.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      )}

      {records.length === 0 ? (
        <EmptyState
          title="No official records match these filters"
          message="Try clearing a jurisdiction or status filter to view bundled illustrative records."
          actionLabel="Reset Filters"
          onAction={onResetFilters}
        />
      ) : (
        <>
          <section className="sre-card" aria-labelledby="sre-table-heading">
            <h2 id="sre-table-heading">Accessible Authority-Published Records Table</h2>
            <div className="sre-table-wrap">
              <table className="sre-table">
                <caption>
                  Authority-published school recognition orders, renewal conditions, inspection summaries, and status changes ({records.length} shown)
                </caption>
                <thead>
                  <tr>
                    <th scope="col">School / Authority</th>
                    <th scope="col">Document &amp; Version</th>
                    <th scope="col">Current / State</th>
                    <th scope="col">Recognition Status &amp; Rules</th>
                    <th scope="col">Effective Period</th>
                    <th scope="col">Source &amp; Review Date</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((item) => {
                    const href = safeHttpUrl(item.sourceUrl);
                    return (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.facilityCode}</strong>
                          <div className="sre-muted">{item.authorityName}</div>
                          <div className="sre-muted">{item.jurisdictionName}</div>
                        </td>
                        <td>
                          <div><strong>{item.title}</strong></div>
                          <div className="sre-muted">
                            {item.documentTypeLabel} · v{item.version}
                            {item.orderNumber ? ` · ${item.orderNumber}` : ''}
                          </div>
                        </td>
                        <td>
                          <div className="sre-badge-row">
                            <span className={`sre-badge ${item.isCurrent ? 'sre-badge--current' : 'sre-badge--historical_superseded'}`}>
                              {item.isCurrent ? 'Current' : 'Historical'}
                            </span>
                            <StateBadge state={item.dataState} />
                          </div>
                        </td>
                        <td>
                          <div>{item.statusLabel}</div>
                          <div className="sre-muted">
                            {(item.record.rulesReferenced || []).length > 0
                              ? item.record.rulesReferenced.join('; ')
                              : 'No rule reference published'}
                          </div>
                          {item.withdrawnReason && (
                            <div className="sre-muted"><strong>Withdrawn:</strong> {item.withdrawnReason}</div>
                          )}
                        </td>
                        <td>
                          <div>{item.effectiveFrom || 'Unavailable'}</div>
                          <div className="sre-muted">to {item.effectiveTo || 'Unavailable'}</div>
                        </td>
                        <td>
                          {href ? (
                            <a href={href} className="sre-link" target="_blank" rel="noopener noreferrer">
                              Official Source
                            </a>
                          ) : (
                            <span className="sre-muted">Unavailable</span>
                          )}
                          <div className="sre-muted">Reviewed: {formatDateSafe(item.reviewedAt)}</div>
                          <div className="sre-muted">Retrieved: {item.retrievedAt || 'Unavailable'}</div>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="sre-btn sre-btn--sm"
                            onClick={() => onSelectForComparison(item.id)}
                          >
                            Compare
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="sre-card" aria-labelledby="sre-timeline-heading">
            <h2 id="sre-timeline-heading">Searchable Version Timeline (Official Records Only)</h2>
            <ol className="sre-timeline">
              {records.map((item) => {
                const href = safeHttpUrl(item.sourceUrl);
                return (
                  <li key={item.id} className="sre-timeline__item">
                    <div className="sre-badge-row">
                      <span className={`sre-badge ${item.isCurrent ? 'sre-badge--current' : 'sre-badge--historical_superseded'}`}>
                        {item.isCurrent ? 'Current Order' : 'Historical / Superseded'}
                      </span>
                      <StateBadge state={item.dataState} />
                      <span className="sre-badge sre-badge--neutral">v{item.version}</span>
                      <span className="sre-badge sre-badge--neutral">{item.facilityCode}</span>
                    </div>
                    <h3 style={{ margin: '0.45rem 0 0.25rem' }}>{item.title}</h3>
                    <p style={{ margin: 0 }}>{item.record.summary}</p>
                    <p className="sre-timeline__meta">
                      <strong>Effective:</strong> {item.effectiveFrom || 'Unavailable'} → {item.effectiveTo || 'Unavailable'} ·{' '}
                      <strong>Authority:</strong> {item.authorityName} ·{' '}
                      <strong>Reviewed:</strong> {formatDateSafe(item.reviewedAt)} ·{' '}
                      {href ? (
                        <a href={href} className="sre-link" target="_blank" rel="noopener noreferrer">
                          View Source
                        </a>
                      ) : (
                        <span>Source Unavailable</span>
                      )}
                    </p>
                    {item.record.supersededById && (
                      <p className="sre-timeline__meta">
                        Superseded by newer document: <code>{item.record.supersededById}</code>
                      </p>
                    )}
                    {item.record.freshnessReasons && item.record.freshnessReasons.length > 0 && (
                      <p className="sre-timeline__meta">
                        <strong>State note:</strong> {item.record.freshnessReasons[0]}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        </>
      )}

      <section
        className="sre-card sre-card--separated"
        aria-labelledby="sre-separate-obs-heading"
      >
        <h2 id="sre-separate-obs-heading">{copy.observationsBanner}</h2>
        <p className="sre-muted">
          These community observations are displayed separately and never change an official recognition status.
        </p>
        {separateObservations.length === 0 ? (
          <p className="sre-muted">No user observations match the current filter.</p>
        ) : (
          <ul className="sre-list">
            {separateObservations.map((obs) => (
              <li key={obs.id} style={{ marginBottom: '0.6rem' }}>
                <strong>{obs.facilityCode}</strong> — <span className="sre-badge sre-badge--neutral">{obs.observationType}</span>{' '}
                <span className="sre-badge sre-badge--aging">Unverified User Observation</span>
                <div>{obs.summary}</div>
                <div className="sre-muted">
                  Submitted: {formatDateSafe(obs.submittedAt)} · Editorial status: {EDITORIAL_STATE_LABELS[obs.editorialStatus] || obs.editorialStatus}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function CompareExportPanel({
  enrichedDocuments,
  statuses,
  userObservations,
  editorialQueue,
  facilities,
  docAId,
  docBId,
  onDocAChange,
  onDocBChange,
  onAnnounce,
}) {
  const [bundleScopeId, setBundleScopeId] = useState('');
  const [bundlePreview, setBundlePreview] = useState(null);

  const docA = enrichedDocuments.find((d) => d.id === docAId) || enrichedDocuments[0];
  const docB = enrichedDocuments.find((d) => d.id === docBId) || enrichedDocuments[1] || enrichedDocuments[0];

  const comparison = useMemo(() => compareDocumentVersions(docA, docB), [docA, docB]);

  const applyQuickPair = (idA, idB, label) => {
    if (enrichedDocuments.some((d) => d.id === idA) && enrichedDocuments.some((d) => d.id === idB)) {
      onDocAChange(idA);
      onDocBChange(idB);
      onAnnounce(`Loaded comparison: ${label}.`);
    }
  };

  const buildCurrentBundle = () => {
    const facility = facilities.find((f) => f.id === bundleScopeId) || null;
    const bundle = buildEvidenceBundle({
      facility,
      officialRecords: enrichedDocuments,
      statuses,
      userObservations,
      editorialFlags: editorialQueue,
    });
    setBundlePreview(bundle);
    return bundle;
  };

  const handleExportJson = () => {
    const bundle = buildCurrentBundle();
    triggerDownload(
      `school-recognition-evidence-${bundleScopeId || 'all'}.json`,
      JSON.stringify(bundle, null, 2),
      'application/json;charset=utf-8',
    );
    onAnnounce('Exported sanitized JSON evidence bundle.');
  };

  const handleExportCsv = () => {
    const scoped = bundleScopeId
      ? enrichedDocuments.filter((d) => d.facilityId === bundleScopeId)
      : enrichedDocuments;
    const csv = buildRecordsCsv(scoped);
    triggerDownload(
      `school-recognition-records-${bundleScopeId || 'all'}.csv`,
      csv,
      'text/csv;charset=utf-8',
    );
    onAnnounce('Exported formula-safe CSV records table.');
  };

  return (
    <div className="sre-stack">
      <section className="sre-card" aria-labelledby="sre-compare-heading">
        <h2 id="sre-compare-heading">Side-by-Side Version Comparison</h2>
        <div className="sre-actions-row" style={{ marginBottom: '0.85rem' }}>
          <button
            type="button"
            className="sre-btn sre-btn--sm"
            onClick={() => applyQuickPair('doc-mh-rec-v2', 'doc-mh-rec-v3', 'Maharashtra v2.0 vs v3.0')}
          >
            MH Order v2.0 vs v3.0
          </button>
          <button
            type="button"
            className="sre-btn sre-btn--sm"
            onClick={() => applyQuickPair('doc-mh-cond-v1', 'doc-mh-cond-v2', 'Maharashtra Conditions v1.0 vs v2.0')}
          >
            MH Conditions v1.0 vs v2.0
          </button>
          <button
            type="button"
            className="sre-btn sre-btn--sm"
            onClick={() => applyQuickPair('doc-ka-rec-state', 'doc-ka-rec-deo', 'Karnataka State vs DEO Conflict')}
          >
            KA State vs DEO Conflict
          </button>
        </div>

        <div className="sre-grid" style={{ marginBottom: '1rem' }}>
          <div className="sre-field">
            <label htmlFor="sre-doc-a">Version A (Baseline)</label>
            <select
              id="sre-doc-a"
              className="sre-select"
              value={docA?.id || ''}
              onChange={(e) => onDocAChange(e.target.value)}
            >
              {enrichedDocuments.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.facility?.maskedCode || doc.facilityId} · v{doc.version} · {doc.title}
                </option>
              ))}
            </select>
          </div>
          <div className="sre-field">
            <label htmlFor="sre-doc-b">Version B (Compared)</label>
            <select
              id="sre-doc-b"
              className="sre-select"
              value={docB?.id || ''}
              onChange={(e) => onDocBChange(e.target.value)}
            >
              {enrichedDocuments.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.facility?.maskedCode || doc.facilityId} · v{doc.version} · {doc.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {comparison.valid && comparison.hasStatusConflict && (
          <div className="sre-banner sre-banner--danger" role="alert" style={{ marginBottom: '0.85rem' }}>
            <strong>Official Status Conflict Detected:</strong> Both records overlap in effective dates for the same
            facility and report disagreeing recognition statuses. Human editorial review is required before treating
            either claim as settled.
          </div>
        )}

        {comparison.valid && comparison.crossAuthorityWarning && (
          <div className="sre-banner sre-banner--warning" role="alert" style={{ marginBottom: '0.85rem' }}>
            <strong>Different Issuing Authorities:</strong> Version A and Version B come from different authorities.
            Check statutory hierarchy before comparing.
          </div>
        )}

        {comparison.valid && (
          <>
            <p className="sre-muted">
              <strong>{comparison.changedFieldCount}</strong> fields changed · Periods overlap:{' '}
              <strong>{comparison.periodsOverlap ? 'Yes' : 'No'}</strong>
            </p>

            {(comparison.addedConditions.length > 0 || comparison.removedConditions.length > 0) && (
              <div className="sre-grid" style={{ marginBottom: '0.85rem' }}>
                <div className="sre-kpi">
                  <strong>Added Renewal Conditions ({comparison.addedConditions.length})</strong>
                  <ul className="sre-list">
                    {comparison.addedConditions.length === 0 ? (
                      <li className="sre-muted">None added</li>
                    ) : (
                      comparison.addedConditions.map((c) => <li key={c}>{c}</li>)
                    )}
                  </ul>
                </div>
                <div className="sre-kpi">
                  <strong>Removed Renewal Conditions ({comparison.removedConditions.length})</strong>
                  <ul className="sre-list">
                    {comparison.removedConditions.length === 0 ? (
                      <li className="sre-muted">None removed</li>
                    ) : (
                      comparison.removedConditions.map((c) => <li key={c}>{c}</li>)
                    )}
                  </ul>
                </div>
              </div>
            )}

            <div className="sre-table-wrap">
              <table className="sre-table">
                <caption>Field-by-field comparison between {docA?.id} and {docB?.id}</caption>
                <thead>
                  <tr>
                    <th scope="col">Field</th>
                    <th scope="col">Version A ({docA?.version})</th>
                    <th scope="col">Version B ({docB?.version})</th>
                    <th scope="col">Diff</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.rows.map((row) => (
                    <tr key={row.key} className={row.changed ? 'sre-row--changed' : undefined}>
                      <th scope="row">{row.label}</th>
                      <td>{row.valueA}</td>
                      <td>{row.valueB}</td>
                      <td>
                        <span className={`sre-badge ${row.changed ? 'sre-badge--aging' : 'sre-badge--neutral'}`}>
                          {row.changed ? 'Changed' : 'Same'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <section className="sre-card" aria-labelledby="sre-export-heading">
        <h2 id="sre-export-heading">Exportable Evidence Bundle</h2>
        <p className="sre-muted">
          Exports strip forbidden personal keys, redact sensitive tokens, neutralize CSV formula prefixes, and keep
          official records separated from unverified user observations.
        </p>
        <div className="sre-actions-row">
          <div className="sre-field" style={{ minWidth: 260 }}>
            <label htmlFor="sre-bundle-scope">Bundle Scope</label>
            <select
              id="sre-bundle-scope"
              className="sre-select"
              value={bundleScopeId}
              onChange={(e) => setBundleScopeId(e.target.value)}
            >
              <option value="">All Facilities</option>
              {facilities.map((fac) => (
                <option key={fac.id} value={fac.id}>{fac.maskedCode} — {fac.displayName}</option>
              ))}
            </select>
          </div>
          <button type="button" className="sre-btn sre-btn--primary" onClick={handleExportJson}>
            Export JSON Evidence Bundle
          </button>
          <button type="button" className="sre-btn" onClick={handleExportCsv}>
            Export Safe CSV Table
          </button>
          <button type="button" className="sre-btn" onClick={() => buildCurrentBundle()}>
            Preview Bundle Metadata
          </button>
        </div>

        {bundlePreview && (
          <div className="sre-code-box" style={{ marginTop: '0.85rem' }}>
            {JSON.stringify(
              {
                bundleType: bundlePreview.bundleType,
                bundleDigest: bundlePreview.bundleDigest,
                disclaimer: bundlePreview.disclaimer,
                provenanceSummary: bundlePreview.provenanceSummary,
              },
              null,
              2,
            )}
          </div>
        )}
      </section>
    </div>
  );
}

export function IngestionPanel({
  documents,
  facilities,
  authorities,
  jurisdictions,
  ingestionLog,
  onApplyIngestion,
  onAnnounce,
}) {
  const [rawJson, setRawJson] = useState(() =>
    JSON.stringify(INGESTION_PRESETS[0].payload, null, 2),
  );
  const [evaluation, setEvaluation] = useState(null);
  const [parseError, setParseError] = useState('');

  const runDryRun = (jsonText = rawJson) => {
    setParseError('');
    try {
      const parsed = JSON.parse(jsonText);
      const result = evaluateDocumentIngestion(parsed, {
        existingDocuments: documents,
        facilities,
        authorities,
        jurisdictions,
        referenceDate: MODULE_META.referenceDate,
      });
      setEvaluation({ ...result, parsedPayload: parsed });
      onAnnounce(`Ingestion dry-run complete: ${result.action}.`);
    } catch (err) {
      setEvaluation(null);
      setParseError(`Invalid JSON payload: ${err.message}`);
    }
  };

  const loadPreset = (preset) => {
    const text = JSON.stringify(preset.payload, null, 2);
    setRawJson(text);
    runDryRun(text);
  };

  const handleApply = () => {
    if (!evaluation?.accepted || !evaluation.parsedPayload) return;
    onApplyIngestion(evaluation.parsedPayload);
    setEvaluation(null);
  };

  return (
    <div className="sre-stack">
      <section className="sre-card" aria-labelledby="sre-ingest-heading">
        <h2 id="sre-ingest-heading">Source Ingestion, Validation, Deduplication &amp; Staleness Check</h2>
        <p className="sre-muted">
          Test incoming source payloads locally before any reference update. Historical orders are never overwritten or
          deleted; duplicates are skipped; conflicts, stale records, missing updates, and sensitive/legal triggers are
          flagged explicitly for human editorial review.
        </p>

        <div className="sre-actions-row" style={{ marginBottom: '0.75rem' }}>
          {INGESTION_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="sre-btn sre-btn--sm"
              onClick={() => loadPreset(preset)}
              title={preset.description}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="sre-field">
          <label htmlFor="sre-ingest-json">Incoming Source Document JSON</label>
          <textarea
            id="sre-ingest-json"
            className="sre-textarea sre-textarea--code"
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
            spellCheck={false}
          />
        </div>

        <div className="sre-actions-row" style={{ marginTop: '0.75rem' }}>
          <button type="button" className="sre-btn sre-btn--primary" onClick={() => runDryRun()}>
            Validate &amp; Dry-Run
          </button>
          <button
            type="button"
            className="sre-btn"
            disabled={!evaluation?.accepted}
            onClick={handleApply}
          >
            Apply to Local Explorer Preview
          </button>
        </div>

        {parseError && (
          <div className="sre-banner sre-banner--danger" role="alert" style={{ marginTop: '0.85rem' }}>
            {parseError}
          </div>
        )}

        {evaluation && (
          <div
            className={`sre-banner ${evaluation.accepted ? 'sre-banner--success' : 'sre-banner--danger'}`}
            role="status"
            style={{ marginTop: '0.85rem' }}
          >
            <h3>
              Dry-Run Result: <code>{evaluation.action}</code> ({evaluation.accepted ? 'Eligible to apply' : 'Blocked / Skipped'})
            </h3>
            {evaluation.freshness && (
              <p>
                Freshness State: <StateBadge state={evaluation.freshness.state} />{' '}
                {evaluation.freshness.reasons[0]}
              </p>
            )}
            {evaluation.errors.length > 0 && (
              <ul className="sre-list">
                {evaluation.errors.map((err) => (
                  <li key={err}><strong>Error:</strong> {err}</li>
                ))}
              </ul>
            )}
            {evaluation.warnings.length > 0 && (
              <ul className="sre-list">
                {evaluation.warnings.map((warn) => (
                  <li key={warn}><strong>Notice:</strong> {warn}</li>
                ))}
              </ul>
            )}
            {evaluation.editorialTriggers.length > 0 && (
              <p style={{ marginTop: '0.45rem' }}>
                <strong>Queued Editorial Triggers:</strong>{' '}
                {evaluation.editorialTriggers.map((t) => EDITORIAL_TRIGGER_LABELS[t.trigger] || t.trigger).join(', ')}
              </p>
            )}
          </div>
        )}
      </section>

      <section className="sre-card" aria-labelledby="sre-ingest-log-heading">
        <h2 id="sre-ingest-log-heading">Append-Only Ingestion Audit Log ({ingestionLog.length})</h2>
        {ingestionLog.length === 0 ? (
          <p className="sre-muted">No local ingestion runs recorded yet.</p>
        ) : (
          <div className="sre-table-wrap">
            <table className="sre-table">
              <caption>History of locally evaluated source updates</caption>
              <thead>
                <tr>
                  <th scope="col">Timestamp</th>
                  <th scope="col">Action</th>
                  <th scope="col">Document ID</th>
                  <th scope="col">Summary</th>
                </tr>
              </thead>
              <tbody>
                {ingestionLog.map((entry) => (
                  <tr key={entry.id}>
                    <td>{entry.timestamp}</td>
                    <td><code>{entry.action}</code></td>
                    <td><code>{entry.documentId || 'n/a'}</code></td>
                    <td>{entry.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export function ObservationsReviewPanel({
  facilities,
  userObservations,
  editorialQueue,
  editorialAuditLog,
  isAdmin,
  copy,
  onSubmitObservation,
  onEditorialDecision,
}) {
  const [facilityId, setFacilityId] = useState(facilities[0]?.id || '');
  const [observationType, setObservationType] = useState('missing_renewal_notice');
  const [summary, setSummary] = useState('');
  const [referenceUrl, setReferenceUrl] = useState('');
  const [formFeedback, setFormFeedback] = useState(null);

  const [draftDecisions, setDraftDecisions] = useState({});
  const [reviewFeedback, setReviewFeedback] = useState(null);

  const handleObservationSubmit = (e) => {
    e.preventDefault();
    const sensitiveCheck = inspectSensitiveContent(summary);
    const legalCheck = inspectLegalAmbiguity(summary);
    const result = onSubmitObservation({
      facilityId,
      observationType,
      summary: sensitiveCheck.redactedText,
      referenceUrl,
      sensitiveContentRedacted: sensitiveCheck.wasRedacted,
      sensitiveReasons: sensitiveCheck.reasons,
      legalReasons: legalCheck.reasons,
    });
    if (!result.ok) {
      setFormFeedback({ type: 'error', text: result.errors.join(' ') });
      return;
    }
    setSummary('');
    setReferenceUrl('');
    setFormFeedback({
      type: sensitiveCheck.wasRedacted || legalCheck.hasLegalAmbiguity ? 'warning' : 'success',
      text: sensitiveCheck.wasRedacted
        ? 'Observation saved separately with sensitive personal tokens redacted and queued for editorial review.'
        : legalCheck.hasLegalAmbiguity
          ? 'Observation saved separately and escalated to the editorial review queue for legal-ambiguity review.'
          : 'Observation saved strictly separate from authority-published records.',
    });
  };

  const handleDecision = (item) => {
    const draft = draftDecisions[item.id] || {};
    const allowed = EDITORIAL_TRANSITIONS[item.status] || [];
    const nextStatus = draft.nextStatus || allowed[0];
    const rationale = draft.rationale || '';
    const result = onEditorialDecision({ item, nextStatus, rationale });
    if (!result.ok) {
      setReviewFeedback({ type: 'error', text: result.error });
      return;
    }
    setReviewFeedback({
      type: 'success',
      text: `Recorded decision "${EDITORIAL_STATE_LABELS[nextStatus]}" for ${item.id}.`,
    });
  };

  return (
    <div className="sre-stack">
      <section className="sre-card sre-card--separated" aria-labelledby="sre-obs-form-heading">
        <h2 id="sre-obs-form-heading">Submit Privacy-Safe User Observation (Separate Layer)</h2>
        <p className="sre-muted">
          Do <strong>not</strong> enter personal names, phone numbers, emails, Aadhaar, PAN, roll numbers, or student
          details. Observations stay unverified and never alter official recognition orders.
        </p>

        <form onSubmit={handleObservationSubmit} className="sre-stack" noValidate>
          <div className="sre-grid">
            <div className="sre-field">
              <label htmlFor="sre-obs-facility">School / Facility (Masked Code)</label>
              <select
                id="sre-obs-facility"
                className="sre-select"
                value={facilityId}
                onChange={(e) => setFacilityId(e.target.value)}
              >
                {facilities.map((fac) => (
                  <option key={fac.id} value={fac.id}>{fac.maskedCode} — {fac.displayName}</option>
                ))}
              </select>
            </div>
            <div className="sre-field">
              <label htmlFor="sre-obs-type">Observation Type</label>
              <select
                id="sre-obs-type"
                className="sre-select"
                value={observationType}
                onChange={(e) => setObservationType(e.target.value)}
              >
                <option value="missing_renewal_notice">Missing renewal notice on board</option>
                <option value="conflicting_notice_board">Conflicting local notice vs portal</option>
                <option value="inspection_observation">Public inspection notice gap</option>
                <option value="legal_ambiguity">Legal / court stay ambiguity flag</option>
                <option value="source_link_issue">Broken or unavailable official link</option>
              </select>
            </div>
          </div>

          <div className="sre-field">
            <label htmlFor="sre-obs-summary">Observation Summary (auto-redacts sensitive tokens)</label>
            <textarea
              id="sre-obs-summary"
              className="sre-textarea"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe the public notice, date gap, or link discrepancy without any personal details..."
            />
          </div>

          <div className="sre-field">
            <label htmlFor="sre-obs-url">Optional Public Reference URL (HTTPS)</label>
            <input
              id="sre-obs-url"
              type="url"
              className="sre-input"
              value={referenceUrl}
              onChange={(e) => setReferenceUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>

          <div className="sre-actions-row">
            <button type="submit" className="sre-btn sre-btn--primary">
              Save Separate Observation
            </button>
          </div>
        </form>

        {formFeedback && (
          <div
            className={`sre-banner ${
              formFeedback.type === 'error'
                ? 'sre-banner--danger'
                : formFeedback.type === 'warning'
                  ? 'sre-banner--warning'
                  : 'sre-banner--success'
            }`}
            role={formFeedback.type === 'error' ? 'alert' : 'status'}
            style={{ marginTop: '0.85rem' }}
          >
            {formFeedback.text}
          </div>
        )}

        <p className="sre-muted" style={{ marginTop: '0.75rem' }}>
          Total separate unverified observations stored: <strong>{userObservations.length}</strong>
        </p>
      </section>

      <section className="sre-card" aria-labelledby="sre-editorial-heading">
        <h2 id="sre-editorial-heading">Human Editorial Review Queue ({editorialQueue.length})</h2>
        <div className={`sre-banner ${isAdmin ? 'sre-banner--info' : 'sre-banner--warning'}`} role="status" style={{ marginBottom: '0.85rem' }}>
          {isAdmin ? copy.adminRoleNotice : copy.citizenRoleNotice}
        </div>

        {reviewFeedback && (
          <div
            className={`sre-banner ${reviewFeedback.type === 'error' ? 'sre-banner--danger' : 'sre-banner--success'}`}
            role={reviewFeedback.type === 'error' ? 'alert' : 'status'}
            style={{ marginBottom: '0.85rem' }}
          >
            {reviewFeedback.text}
          </div>
        )}

        <div className="sre-stack">
          {editorialQueue.map((item) => {
            const allowedNext = EDITORIAL_TRANSITIONS[item.status] || [];
            const draft = draftDecisions[item.id] || {};
            return (
              <article key={item.id} className="sre-kpi">
                <div className="sre-badge-row">
                  <span className="sre-badge sre-badge--conflicting">
                    {EDITORIAL_TRIGGER_LABELS[item.trigger] || item.trigger}
                  </span>
                  <span className="sre-badge sre-badge--neutral">
                    {EDITORIAL_STATE_LABELS[item.status] || item.status}
                  </span>
                  <span className="sre-muted">Target: <code>{item.targetId}</code></span>
                </div>
                <h3 style={{ margin: '0.45rem 0 0.25rem' }}>{item.title}</h3>
                <p style={{ margin: '0 0 0.4rem' }}>{item.reason}</p>
                {item.rationale && (
                  <p className="sre-muted" style={{ margin: '0 0 0.4rem' }}>
                    <strong>Last rationale:</strong> {item.rationale}
                    {item.reviewedBy ? ` (${item.reviewedBy}, ${formatDateSafe(item.reviewedAt)})` : ''}
                  </p>
                )}

                {isAdmin && allowedNext.length > 0 && (
                  <div className="sre-grid" style={{ marginTop: '0.5rem' }}>
                    <div className="sre-field">
                      <label htmlFor={`sre-next-${item.id}`}>Next Review State</label>
                      <select
                        id={`sre-next-${item.id}`}
                        className="sre-select"
                        value={draft.nextStatus || allowedNext[0]}
                        onChange={(e) =>
                          setDraftDecisions((prev) => ({
                            ...prev,
                            [item.id]: { ...prev[item.id], nextStatus: e.target.value },
                          }))
                        }
                      >
                        {allowedNext.map((st) => (
                          <option key={st} value={st}>{EDITORIAL_STATE_LABELS[st]}</option>
                        ))}
                      </select>
                    </div>
                    <div className="sre-field">
                      <label htmlFor={`sre-rat-${item.id}`}>Editorial Rationale (required)</label>
                      <input
                        id={`sre-rat-${item.id}`}
                        type="text"
                        className="sre-input"
                        value={draft.rationale || ''}
                        placeholder="Cite verified circular, conflict, or reason..."
                        onChange={(e) =>
                          setDraftDecisions((prev) => ({
                            ...prev,
                            [item.id]: { ...prev[item.id], rationale: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                      <button
                        type="button"
                        className="sre-btn sre-btn--primary"
                        onClick={() => handleDecision(item)}
                      >
                        Record Decision
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="sre-card" aria-labelledby="sre-audit-heading">
        <h2 id="sre-audit-heading">Editorial Review Audit Trail ({editorialAuditLog.length})</h2>
        {editorialAuditLog.length === 0 ? (
          <p className="sre-muted">No editorial decisions recorded in this local session yet.</p>
        ) : (
          <div className="sre-table-wrap">
            <table className="sre-table">
              <caption>Append-only editorial review decision log</caption>
              <thead>
                <tr>
                  <th scope="col">Time</th>
                  <th scope="col">Item</th>
                  <th scope="col">Transition</th>
                  <th scope="col">Reviewer</th>
                  <th scope="col">Rationale</th>
                </tr>
              </thead>
              <tbody>
                {editorialAuditLog.map((entry) => (
                  <tr key={entry.id}>
                    <td>{formatDateSafe(entry.reviewedAt)}</td>
                    <td><code>{entry.reviewItemId}</code></td>
                    <td>{entry.previousStatus} → {entry.nextStatus}</td>
                    <td>{entry.reviewedBy}</td>
                    <td>{entry.rationale}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
