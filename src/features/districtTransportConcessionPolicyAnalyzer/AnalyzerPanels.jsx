/**
 * @file AnalyzerPanels.jsx
 * @description Overview & Data Model tab and Searchable Rules & Timeline tab
 * for the District Public Transport Concession Policy Analyzer (#5621).
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AUTHORITIES,
  JURISDICTIONS,
  MODULE_META,
  PROGRAMMES,
  SHARED_OPERATOR_INDEX,
} from './catalog.js';
import {
  buildSearchableTimeline,
  filterRecordsByJurisdictionAndQuery,
} from './engine.js';
import { getSafeOfficialHref } from './privacy.js';
import {
  ENTITY_KINDS,
  SERVICE_CATEGORIES,
  STATUS_VALUES,
  formatNullableValue,
} from './schema.js';
import {
  EVENT_TYPE_LABELS,
  SERVICE_CATEGORY_LABELS,
  STATUS_LABELS,
} from './translations.js';

function StatusBadge({ status }) {
  const safeStatus = STATUS_LABELS[status] ? status : 'unavailable';
  return (
    <span className={`dtcp-badge dtcp-badge--${safeStatus}`}>
      {STATUS_LABELS[safeStatus]}
    </span>
  );
}

export function OverviewPanel({
  copy,
  enrichedDocuments,
  enrichedRules,
  observations,
  editorialQueue,
}) {
  const statusCounts = useMemo(() => {
    const counts = {};
    for (const st of STATUS_VALUES) counts[st] = 0;
    for (const doc of enrichedDocuments) {
      counts[doc.derivedStatus] = (counts[doc.derivedStatus] || 0) + 1;
    }
    return counts;
  }, [enrichedDocuments]);

  const pendingReviews = editorialQueue.filter(
    (item) => item.status === 'pending_human_review' || item.status === 'awaiting_followup',
  ).length;

  return (
    <div className="dtcp-stack">
      <section className="dtcp-card dtcp-card--boundary" aria-labelledby="dtcp-boundary-heading">
        <h2 id="dtcp-boundary-heading" className="dtcp-section-title">
          {copy.boundaryHeading}
        </h2>
        <p className="dtcp-text">{copy.boundaryBody}</p>
        <p className="dtcp-muted">{MODULE_META.cadenceNote}</p>
      </section>

      <section className="dtcp-kpi-grid" aria-label="Policy status summary">
        <div className="dtcp-kpi-card">
          <span className="dtcp-kpi-label">Authority Documents</span>
          <strong className="dtcp-kpi-value">{enrichedDocuments.length}</strong>
        </div>
        <div className="dtcp-kpi-card">
          <span className="dtcp-kpi-label">Traceable Concession Rules</span>
          <strong className="dtcp-kpi-value">{enrichedRules.length}</strong>
        </div>
        <div className="dtcp-kpi-card">
          <span className="dtcp-kpi-label">Conflicting Circulars</span>
          <strong className="dtcp-kpi-value dtcp-kpi-value--danger">
            {statusCounts.conflicting || 0}
          </strong>
        </div>
        <div className="dtcp-kpi-card">
          <span className="dtcp-kpi-label">Stale (&gt;180d) / Unavailable</span>
          <strong className="dtcp-kpi-value dtcp-kpi-value--warn">
            {(statusCounts.stale || 0) + (statusCounts.unavailable || 0)}
          </strong>
        </div>
        <div className="dtcp-kpi-card">
          <span className="dtcp-kpi-label">Pending Editorial Reviews</span>
          <strong className="dtcp-kpi-value">{pendingReviews}</strong>
        </div>
        <div className="dtcp-kpi-card">
          <span className="dtcp-kpi-label">User Observations (Separate Lane)</span>
          <strong className="dtcp-kpi-value">{observations.length}</strong>
        </div>
      </section>

      <section className="dtcp-card" aria-labelledby="dtcp-schema-heading">
        <h2 id="dtcp-schema-heading" className="dtcp-section-title">
          Reusable Civic Policy Data Model
        </h2>
        <p className="dtcp-muted">
          Core entities shared across authorities, circulars, jurisdictions, and status checks:
          {' '}
          {ENTITY_KINDS.join(' · ')}
        </p>
        <div className="dtcp-grid-2">
          <div className="dtcp-subpanel">
            <h3 className="dtcp-subtitle">Authorities ({AUTHORITIES.length})</h3>
            <ul className="dtcp-list">
              {AUTHORITIES.map((auth) => {
                const href = getSafeOfficialHref(auth.officialPortalUrl);
                return (
                  <li key={auth.authorityId}>
                    <strong>{auth.name}</strong> ({auth.level} · {auth.jurisdictionKey})
                    {href && (
                      <>
                        {' — '}
                        <a href={href} target="_blank" rel="noopener noreferrer">
                          Official portal
                        </a>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="dtcp-subpanel">
            <h3 className="dtcp-subtitle">Programmes &amp; Facilities ({PROGRAMMES.length})</h3>
            <ul className="dtcp-list">
              {PROGRAMMES.map((prog) => (
                <li key={prog.programmeId}>
                  <strong>{prog.name}</strong> ({prog.kind} · {prog.concessionCategory})
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="dtcp-card" aria-labelledby="dtcp-shared-index-heading">
        <h2 id="dtcp-shared-index-heading" className="dtcp-section-title">
          Shared Unverified Operator Index (Reused Read-Only)
        </h2>
        <p className="dtcp-muted">
          Imported directly from <code>src/data/transitConcessions.js</code>. Rule fields remain
          explicitly <strong>Unavailable</strong> until a dated official circular is verified.
        </p>
        <div className="dtcp-table-wrap">
          <table className="dtcp-table">
            <caption>Unverified operator portals from the shared Civic Help Setu transit index</caption>
            <thead>
              <tr>
                <th scope="col">Operator</th>
                <th scope="col">Jurisdiction</th>
                <th scope="col">Mode</th>
                <th scope="col">Rule Status</th>
                <th scope="col">Portal</th>
              </tr>
            </thead>
            <tbody>
              {SHARED_OPERATOR_INDEX.map((op) => {
                const href = getSafeOfficialHref(op.sourceUrl);
                return (
                  <tr key={op.id}>
                    <th scope="row">{op.operator}</th>
                    <td>{op.state} / {op.city}</td>
                    <td>{op.mode}</td>
                    <td><StatusBadge status="unavailable" /></td>
                    <td>
                      {href ? (
                        <a href={href} target="_blank" rel="noopener noreferrer">
                          Official site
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

      <section className="dtcp-card" aria-labelledby="dtcp-crosslinks-heading">
        <h2 id="dtcp-crosslinks-heading" className="dtcp-section-title">
          Related Concession Guides
        </h2>
        <ul className="dtcp-link-list">
          {MODULE_META.crossLinks.map((item) => (
            <li key={item.to}>
              <Link to={item.to}>{item.label}</Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function RulesAndTimelinePanel({
  copy,
  enrichedDocuments,
  enrichedRules,
  plainLanguage,
  onSelectComparePair,
}) {
  const [stateCode, setStateCode] = useState('');
  const [district, setDistrict] = useState('');
  const [programmeId, setProgrammeId] = useState('');
  const [serviceCategory, setServiceCategory] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [query, setQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [eventTypeFilter, setEventTypeFilter] = useState('');

  const stateOptions = useMemo(
    () => [...new Map(JURISDICTIONS.map((j) => [j.stateCode, j.stateName])).entries()],
    [],
  );

  const districtOptions = useMemo(() => {
    const filtered = stateCode
      ? JURISDICTIONS.filter((j) => j.stateCode === stateCode)
      : JURISDICTIONS;
    return [...new Set(filtered.map((j) => j.district))];
  }, [stateCode]);

  const filtered = useMemo(
    () =>
      filterRecordsByJurisdictionAndQuery({
        rules: enrichedRules,
        documents: enrichedDocuments,
        filters: {
          stateCode,
          district,
          programmeId,
          serviceCategory,
          status: statusFilter,
          query,
          dateFrom,
          dateTo,
        },
      }),
    [
      enrichedRules,
      enrichedDocuments,
      stateCode,
      district,
      programmeId,
      serviceCategory,
      statusFilter,
      query,
      dateFrom,
      dateTo,
    ],
  );

  const timelineEvents = useMemo(
    () =>
      buildSearchableTimeline({
        documents: filtered.documents,
        filters: { query, eventType: eventTypeFilter, stateCode, district, status: statusFilter },
      }),
    [filtered.documents, query, eventTypeFilter, stateCode, district, statusFilter],
  );

  const handleStateChange = (nextState) => {
    setStateCode(nextState);
    setDistrict('');
  };

  const resetFilters = () => {
    setStateCode('');
    setDistrict('');
    setProgrammeId('');
    setServiceCategory('');
    setStatusFilter('');
    setQuery('');
    setDateFrom('');
    setDateTo('');
    setEventTypeFilter('');
  };

  return (
    <div className="dtcp-stack">
      <section className="dtcp-card" aria-labelledby="dtcp-filters-heading">
        <div className="dtcp-row-between">
          <h2 id="dtcp-filters-heading" className="dtcp-section-title">
            Search &amp; Jurisdiction Filters
          </h2>
          <button type="button" className="dtcp-btn dtcp-btn--ghost" onClick={resetFilters}>
            Reset filters
          </button>
        </div>
        <div className="dtcp-filter-grid">
          <div className="dtcp-field">
            <label htmlFor="dtcp-filter-state">State / UT</label>
            <select
              id="dtcp-filter-state"
              value={stateCode}
              onChange={(e) => handleStateChange(e.target.value)}
            >
              <option value="">All states</option>
              {stateOptions.map(([code, name]) => (
                <option key={code} value={code}>
                  {name} ({code})
                </option>
              ))}
            </select>
          </div>
          <div className="dtcp-field">
            <label htmlFor="dtcp-filter-district">District</label>
            <select
              id="dtcp-filter-district"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
            >
              <option value="">All districts</option>
              {districtOptions.map((dist) => (
                <option key={dist} value={dist}>
                  {dist}
                </option>
              ))}
            </select>
          </div>
          <div className="dtcp-field">
            <label htmlFor="dtcp-filter-programme">Programme / Facility</label>
            <select
              id="dtcp-filter-programme"
              value={programmeId}
              onChange={(e) => setProgrammeId(e.target.value)}
            >
              <option value="">All programmes</option>
              {PROGRAMMES.map((prog) => (
                <option key={prog.programmeId} value={prog.programmeId}>
                  {prog.name}
                </option>
              ))}
            </select>
          </div>
          <div className="dtcp-field">
            <label htmlFor="dtcp-filter-service">Service Category</label>
            <select
              id="dtcp-filter-service"
              value={serviceCategory}
              onChange={(e) => setServiceCategory(e.target.value)}
            >
              <option value="">All services</option>
              {SERVICE_CATEGORIES.map((svc) => (
                <option key={svc} value={svc}>
                  {SERVICE_CATEGORY_LABELS[svc] || svc}
                </option>
              ))}
            </select>
          </div>
          <div className="dtcp-field">
            <label htmlFor="dtcp-filter-status">Explicit Status</label>
            <select
              id="dtcp-filter-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              {STATUS_VALUES.map((st) => (
                <option key={st} value={st}>
                  {STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>
          <div className="dtcp-field">
            <label htmlFor="dtcp-filter-query">Search circular, route, or term</label>
            <input
              id="dtcp-filter-query"
              type="search"
              placeholder="e.g. student, AC, grace, 2026-19"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="dtcp-field">
            <label htmlFor="dtcp-filter-from">Effective overlap from</label>
            <input
              id="dtcp-filter-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>
          <div className="dtcp-field">
            <label htmlFor="dtcp-filter-to">Effective overlap until</label>
            <input
              id="dtcp-filter-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
        </div>

        {filtered.spansMultipleAuthorities && (
          <div className="dtcp-alert dtcp-alert--warn" role="alert">
            <strong>Multiple authorities shown:</strong>{' '}
            {filtered.warnings[0]}
          </div>
        )}
      </section>

      <section className="dtcp-card" aria-labelledby="dtcp-rules-table-heading">
        <h2 id="dtcp-rules-table-heading" className="dtcp-section-title">
          Authority-Published Concession Rules ({filtered.rules.length})
        </h2>
        <p className="dtcp-muted">
          Lane: <span className="dtcp-lane-tag dtcp-lane-tag--official">Authority Published</span>
          {' · '}Every rule traces to a circular ID, source link, and review date. Null fields show
          explicitly as <strong>Unavailable</strong> (never inferred as zero).
        </p>

        {filtered.rules.length === 0 ? (
          <EmptyState
            title="No concession rules match current filters"
            message="Adjust jurisdiction, status, service category, or search keywords to view matching records."
            actionLabel="Reset filters"
            onAction={resetFilters}
          />
        ) : (
          <div className="dtcp-table-wrap">
            <table className="dtcp-table">
              <caption>{copy.tableCaptionRules}</caption>
              <thead>
                <tr>
                  <th scope="col">Circular &amp; Version</th>
                  <th scope="col">Jurisdiction</th>
                  <th scope="col">Programme &amp; Service</th>
                  <th scope="col">Effective Period</th>
                  <th scope="col">Renewal &amp; Grace</th>
                  <th scope="col">Status &amp; Origin</th>
                  <th scope="col">Official Source &amp; Review Date</th>
                </tr>
              </thead>
              <tbody>
                {filtered.rules.map((rule) => {
                  const doc = rule.document;
                  const href = doc?.safeOfficialHref || '';
                  return (
                    <tr key={rule.ruleId}>
                      <th scope="row">
                        <div>{doc?.circularNumber || 'Unavailable'}</div>
                        <small className="dtcp-muted">v{doc?.version || 'Unavailable'}</small>
                      </th>
                      <td>{rule.jurisdictionKey}</td>
                      <td>
                        <div><strong>{rule.programme?.name || rule.programmeId}</strong></div>
                        <small className="dtcp-muted">
                          {(rule.serviceCategories || [])
                            .map((s) => SERVICE_CATEGORY_LABELS[s] || s)
                            .join(', ') || 'Unavailable'}
                        </small>
                        {plainLanguage && rule.routeScope && (
                          <div className="dtcp-note-sm">{rule.routeScope}</div>
                        )}
                      </td>
                      <td>
                        <div>From: {formatNullableValue(doc?.effectiveFrom)}</div>
                        <div>Until: {formatNullableValue(doc?.effectiveUntil, 'Open-ended / Unavailable')}</div>
                      </td>
                      <td>
                        <div>{formatNullableValue(rule.renewalWindowLabel)}</div>
                        <small className="dtcp-muted">
                          Grace days: {formatNullableValue(rule.gracePeriodDays)}
                        </small>
                      </td>
                      <td>
                        <StatusBadge status={rule.derivedStatus} />
                        <div className="dtcp-origin-tag">{rule.dataOrigin}</div>
                        {rule.hasConflict && (
                          <div className="dtcp-inline-flag">Conflict flagged</div>
                        )}
                        {doc?.supersedesDocumentId && (
                          <button
                            type="button"
                            className="dtcp-link-btn"
                            onClick={() =>
                              onSelectComparePair(doc.supersedesDocumentId, doc.documentId)
                            }
                          >
                            Compare vs prior version
                          </button>
                        )}
                      </td>
                      <td>
                        {href ? (
                          <a href={href} target="_blank" rel="noopener noreferrer">
                            Official circular portal
                          </a>
                        ) : (
                          <span>Unavailable</span>
                        )}
                        <div className="dtcp-note-sm">
                          Reviewed: {formatNullableValue(doc?.reviewedAt, 'Unreviewed')}
                        </div>
                        <div className="dtcp-note-sm">
                          Retrieved: {formatNullableValue(doc?.retrievedAt)}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="dtcp-card" aria-labelledby="dtcp-timeline-heading">
        <div className="dtcp-row-between">
          <h2 id="dtcp-timeline-heading" className="dtcp-section-title">
            Searchable Policy Timeline ({timelineEvents.length})
          </h2>
          <div className="dtcp-field dtcp-field--inline">
            <label htmlFor="dtcp-event-type">Event type</label>
            <select
              id="dtcp-event-type"
              value={eventTypeFilter}
              onChange={(e) => setEventTypeFilter(e.target.value)}
            >
              <option value="">All events</option>
              {Object.entries(EVENT_TYPE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {timelineEvents.length === 0 ? (
          <EmptyState
            title="No timeline events match current filters"
            message="Try clearing the event type filter or expanding your jurisdiction selection."
          />
        ) : (
          <div className="dtcp-table-wrap">
            <table className="dtcp-table">
              <caption>{copy.tableCaptionTimeline}</caption>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Event</th>
                  <th scope="col">Circular</th>
                  <th scope="col">Jurisdiction</th>
                  <th scope="col">Status</th>
                  <th scope="col">Detail &amp; Source</th>
                </tr>
              </thead>
              <tbody>
                {timelineEvents.map((ev) => (
                  <tr key={ev.eventId}>
                    <th scope="row">{ev.date}</th>
                    <td>{EVENT_TYPE_LABELS[ev.eventType] || ev.eventType}</td>
                    <td>{ev.circularNumber} (v{ev.version})</td>
                    <td>{ev.jurisdictionKey}</td>
                    <td><StatusBadge status={ev.derivedStatus} /></td>
                    <td>
                      <div>{ev.detail || 'Unavailable'}</div>
                      {ev.safeOfficialHref && (
                        <a href={ev.safeOfficialHref} target="_blank" rel="noopener noreferrer">
                          Official portal
                        </a>
                      )}
                    </td>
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
