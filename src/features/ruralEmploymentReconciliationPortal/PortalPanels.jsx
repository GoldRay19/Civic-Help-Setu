/**
 * @file PortalPanels.jsx
 * @description Accessible, modular UI panels for issue #5796:
 *   - DirectoryPanel (jurisdiction isolation, faceted search, sort, pagination, audit trail)
 *   - DocumentsPanel (source provenance, lifecycle states, side-by-side version diff)
 *   - WorkflowPanel (4-step citizen reconciliation draft, recovery, validation, export/print)
 *   - SummaryPanel (accessible SVG + tabular visual summaries)
 *   - AdminReviewPanel (role-aware review queue, duplicate detection, local transitions)
 */

import { useMemo, useState } from 'react';
import {
  AUTHORITIES_REGISTRY,
  ESCALATION_LADDER,
  PARTICIPATING_DEPARTMENTS,
  PORTAL_BOUNDARIES,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildAuditTimeline,
  buildJurisdictionFacets,
  buildRecordsCsv,
  buildWorkflowPacketText,
  compareDocumentVersions,
  computeSummaryMetrics,
  computeWorkflowDayGaps,
  downloadTextFile,
  paginateItems,
  searchReconciliationRecords,
  validateAdminSubmission,
} from './engine.js';
import {
  getAllowedNextStatuses,
  LIFECYCLE_STATES,
  RECORD_TYPES,
  SORT_OPTIONS,
  USER_ROLES,
  validateOfficialUrl,
  validateWorkflowStep,
  WORKFLOW_STEPS,
} from './schemas.js';
import { detectSensitiveData, maskReferenceCode } from '../publicEmploymentGuaranteeGuide/privacy.js';
import { fillTextPrintWindow, PETITION_PRINT_BODY_STYLE } from '../../utils/printHtml.js';

function OfficialExternalLink({ url, label }) {
  const safeUrl = validateOfficialUrl(url);
  if (!safeUrl) {
    return (
      <span className="rerp-muted">
        Unavailable — no verified allowlisted official link recorded.
      </span>
    );
  }
  let host;
  try {
    host = new URL(safeUrl).hostname;
  } catch {
    return (
      <a
        href={safeUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="rerp-external-link"
      >
        {label || safeUrl}
      </a>
    );
  }
  return (
    <a
      href={safeUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="rerp-external-link"
    >
      {label || safeUrl}
      {host ? <span className="rerp-link-meta"> ({host} · external official HTTPS)</span> : null}
    </a>
  );
}

function StatusBadge({ status, label }) {
  const normalized = String(status || 'unavailable').toLowerCase();
  return (
    <span className={`rerp-badge rerp-badge--${normalized}`}>
      {label || normalized.replace(/_/g, ' ')}
    </span>
  );
}

function safeFormatDate(dateStr) {
  return dateStr && String(dateStr).trim() ? String(dateStr).trim() : 'Unavailable';
}

export function DirectoryPanel({
  records,
  referenceDate,
  copy,
  onAnnounce,
}) {
  const [stateId, setStateId] = useState('all');
  const [district, setDistrict] = useState('all');
  const [block, setBlock] = useState('all');
  const [query, setQuery] = useState('');
  const [recordType, setRecordType] = useState('all');
  const [lifecycleState, setLifecycleState] = useState('all');
  const [verificationState, setVerificationState] = useState('all');
  const [completeness, setCompleteness] = useState('all');
  const [sortBy, setSortBy] = useState('freshness_priority');
  const [page, setPage] = useState(1);
  const [selectedRecordId, setSelectedRecordId] = useState(null);

  const facets = useMemo(
    () => buildJurisdictionFacets(records, stateId, district),
    [records, stateId, district]
  );

  const searchResult = useMemo(
    () =>
      searchReconciliationRecords(
        records,
        {
          stateId,
          district,
          block,
          query,
          recordType,
          lifecycleState,
          verificationState,
          completeness,
          sortBy,
          strictSingleAuthority: true,
        },
        referenceDate
      ),
    [
      records,
      stateId,
      district,
      block,
      query,
      recordType,
      lifecycleState,
      verificationState,
      completeness,
      sortBy,
      referenceDate,
    ]
  );

  const pagination = useMemo(() => paginateItems(searchResult.items, page, 4), [searchResult.items, page]);

  const selectedRecord = useMemo(
    () => searchResult.items.find((item) => item.id === selectedRecordId) || null,
    [searchResult.items, selectedRecordId]
  );

  const handleResetFilters = () => {
    setStateId('all');
    setDistrict('all');
    setBlock('all');
    setQuery('');
    setRecordType('all');
    setLifecycleState('all');
    setVerificationState('all');
    setCompleteness('all');
    setSortBy('freshness_priority');
    setPage(1);
    setSelectedRecordId(null);
    onAnnounce?.('All directory filters cleared.');
  };

  const handleExportCsv = () => {
    const csv = buildRecordsCsv(searchResult.items, referenceDate);
    downloadTextFile('rural-employment-reconciliation-records.csv', csv, 'text/csv;charset=utf-8');
    onAnnounce?.(`Exported ${searchResult.items.length} filtered records as CSV.`);
  };

  return (
    <div className="rerp-stack">
      <section className="rerp-card" aria-labelledby="rerp-boundaries-heading">
        <h2 id="rerp-boundaries-heading">Scope, Participating Departments & Civic Boundaries</h2>
        <div className="rerp-two-col">
          <div>
            <h3>What this portal can responsibly show</h3>
            <ul className="rerp-list">
              {PORTAL_BOUNDARIES.canShow.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3>What Civic Help Setu cannot do</h3>
            <ul className="rerp-list">
              {PORTAL_BOUNDARIES.cannotDo.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
        <details className="rerp-details">
          <summary>View participating departments & official authority links ({PARTICIPATING_DEPARTMENTS.length})</summary>
          <div className="rerp-table-wrap">
            <table className="rerp-table">
              <caption>Participating central, state, and independent social-audit authorities</caption>
              <thead>
                <tr>
                  <th scope="col">Level</th>
                  <th scope="col">Department / Authority</th>
                  <th scope="col">Responsibility</th>
                  <th scope="col">Last Verified</th>
                  <th scope="col">Official Link</th>
                </tr>
              </thead>
              <tbody>
                {PARTICIPATING_DEPARTMENTS.map((dept) => (
                  <tr key={dept.id}>
                    <td>{dept.level}</td>
                    <td>{dept.name}</td>
                    <td>{dept.role}</td>
                    <td>{safeFormatDate(dept.lastVerifiedDate)}</td>
                    <td>
                      <OfficialExternalLink url={dept.sourceUrl} label="Official portal" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <section className="rerp-card" aria-labelledby="rerp-directory-heading">
        <div className="rerp-section-header">
          <h2 id="rerp-directory-heading">Searchable Jurisdiction-Isolated Directory</h2>
          <div className="rerp-actions-row">
            <button type="button" className="rerp-btn" onClick={handleResetFilters}>
              Reset filters
            </button>
            <button
              type="button"
              className="rerp-btn"
              onClick={handleExportCsv}
              disabled={searchResult.items.length === 0 || searchResult.mixesAuthorities}
              title={
                searchResult.mixesAuthorities
                  ? 'Select a single State / UT before exporting so records from different authorities are not mixed.'
                  : 'Download filtered records as formula-safe CSV'
              }
            >
              Export CSV
            </button>
          </div>
        </div>

        <p className="rerp-helper">
          Records below are <strong>synthetic / illustrative disclosures</strong> for transparency demonstrations (zero real citizen records).
          Select a State / UT and District to isolate a single responsible authority.
        </p>

        <div className="rerp-filter-grid">
          <div className="rerp-field">
            <label htmlFor="rerp-filter-state">State / UT (Authority boundary)</label>
            <select
              id="rerp-filter-state"
              value={stateId}
              onChange={(e) => {
                setStateId(e.target.value);
                setDistrict('all');
                setBlock('all');
                setPage(1);
                setSelectedRecordId(null);
              }}
            >
              <option value="all">All States / Authorities (overview)</option>
              {facets.states.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="rerp-field">
            <label htmlFor="rerp-filter-district">District</label>
            <select
              id="rerp-filter-district"
              value={district}
              onChange={(e) => {
                setDistrict(e.target.value);
                setBlock('all');
                setPage(1);
              }}
            >
              <option value="all">All districts</option>
              {facets.districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="rerp-field">
            <label htmlFor="rerp-filter-block">Block / Taluka / Mandal</label>
            <select
              id="rerp-filter-block"
              value={block}
              onChange={(e) => {
                setBlock(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All blocks</option>
              {facets.blocks.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div className="rerp-field rerp-field--wide">
            <label htmlFor="rerp-search-input">Search records, offices, or references</label>
            <input
              id="rerp-search-input"
              type="search"
              value={query}
              placeholder="e.g. Kalpetta, muster, Wayanad, Rajasthan, audit"
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="rerp-field">
            <label htmlFor="rerp-filter-type">Record type</label>
            <select
              id="rerp-filter-type"
              value={recordType}
              onChange={(e) => {
                setRecordType(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All types</option>
              {RECORD_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="rerp-field">
            <label htmlFor="rerp-filter-lifecycle">Lifecycle state</label>
            <select
              id="rerp-filter-lifecycle"
              value={lifecycleState}
              onChange={(e) => {
                setLifecycleState(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All states</option>
              {LIFECYCLE_STATES.map((s) => (
                <option key={s} value={s}>
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div className="rerp-field">
            <label htmlFor="rerp-filter-verification">Freshness / verification</label>
            <select
              id="rerp-filter-verification"
              value={verificationState}
              onChange={(e) => {
                setVerificationState(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All statuses</option>
              <option value="verified">Source link verified</option>
              <option value="stale">Stale (re-verification due)</option>
              <option value="unverified">Awaiting verification</option>
              <option value="incomplete">Incomplete disclosure</option>
              <option value="conflicting">Conflicting disclosures</option>
              <option value="unavailable">Unavailable</option>
              <option value="superseded">Superseded</option>
              <option value="withdrawn">Withdrawn</option>
            </select>
          </div>

          <div className="rerp-field">
            <label htmlFor="rerp-filter-completeness">Completeness</label>
            <select
              id="rerp-filter-completeness"
              value={completeness}
              onChange={(e) => {
                setCompleteness(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All records</option>
              <option value="complete">Complete disclosures only</option>
              <option value="incomplete">Incomplete / unavailable only</option>
            </select>
          </div>

          <div className="rerp-field">
            <label htmlFor="rerp-filter-sort">Sort by</label>
            <select
              id="rerp-filter-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {searchResult.isolationWarning && (
          <div className="rerp-callout rerp-callout--warning" role="status">
            <strong>Jurisdiction isolation notice:</strong> {searchResult.isolationWarning}
          </div>
        )}

        <p className="rerp-result-count" role="status" aria-live="polite">
          Showing {pagination.startItem}–{pagination.endItem} of {pagination.totalItems} record(s)
          {searchResult.mixesAuthorities ? ' across multiple authorities (CSV export locked until one State / UT is selected).' : ' within an isolated authority scope.'}
        </p>

        {pagination.pageItems.length === 0 ? (
          <div className="rerp-empty" role="status">
            <h3>{copy.emptySearchTitle}</h3>
            <p>{copy.emptySearchBody}</p>
            <button type="button" className="rerp-btn" onClick={handleResetFilters}>
              Clear search and show all
            </button>
          </div>
        ) : (
          <div className="rerp-record-list">
            {pagination.pageItems.map((rec) => {
              const isSelected = selectedRecordId === rec.id;
              return (
                <article
                  key={rec.id}
                  className={`rerp-record-card ${isSelected ? 'rerp-record-card--selected' : ''}`}
                >
                  <div className="rerp-record-card__top">
                    <div className="rerp-badges">
                      <StatusBadge status={rec.freshness.status} label={rec.freshness.label} />
                      <StatusBadge status={rec.lifecycleState} label={`Lifecycle: ${rec.lifecycleState}`} />
                      {rec.dataKind === 'guidance_awaiting_verification' && (
                        <StatusBadge status="unverified" label="Guidance awaiting verification" />
                      )}
                      {rec.dataKind === 'illustrative_sample' && (
                        <StatusBadge status="sample" label="Illustrative synthetic sample" />
                      )}
                      {rec.isIncomplete && (
                        <StatusBadge status="incomplete" label="Incomplete record" />
                      )}
                    </div>
                    <span className="rerp-ref-code">{rec.referenceCode}</span>
                  </div>

                  <h3>{rec.title}</h3>
                  <p>{rec.summary}</p>

                  <dl className="rerp-meta-grid">
                    <div>
                      <dt>Authority</dt>
                      <dd>{rec.jurisdiction.authorityName}</dd>
                    </div>
                    <div>
                      <dt>Jurisdiction</dt>
                      <dd>
                        {rec.jurisdiction.stateName} · {rec.jurisdiction.district} · {rec.jurisdiction.block}
                      </dd>
                    </div>
                    <div>
                      <dt>Responsible Office</dt>
                      <dd>{rec.responsibleOffice.name}</dd>
                    </div>
                    <div>
                      <dt>Publication / Last Verified</dt>
                      <dd>
                        Pub: {safeFormatDate(rec.publicationDate)} · Verified: {safeFormatDate(rec.lastVerifiedDate)}
                      </dd>
                    </div>
                  </dl>

                  {rec.conflictNote && (
                    <div className="rerp-callout rerp-callout--danger" role="alert">
                      <strong>Conflict warning:</strong> {rec.conflictNote}
                    </div>
                  )}

                  {rec.missingFields.length > 0 && (
                    <div className="rerp-callout rerp-callout--warning" role="note">
                      <strong>Unavailable / missing official fields (not estimated):</strong>{' '}
                      {rec.missingFields.join('; ')}
                    </div>
                  )}

                  <div className="rerp-record-card__footer">
                    <OfficialExternalLink url={rec.sourceUrl} label="Verify on official source" />
                    <button
                      type="button"
                      className="rerp-btn rerp-btn--small"
                      aria-expanded={isSelected}
                      aria-controls={`rerp-audit-${rec.id}`}
                      onClick={() => setSelectedRecordId(isSelected ? null : rec.id)}
                    >
                      {isSelected ? 'Hide audit trail & escalation' : 'View audit trail & escalation'}
                    </button>
                  </div>

                  {isSelected && (
                    <div id={`rerp-audit-${rec.id}`} className="rerp-audit-drawer">
                      <h4>Auditable Event History (Non-live source attribution)</h4>
                      <p className="rerp-helper">
                        All events below come from referenced notices or local review actions. No live government status API is queried.
                      </p>
                      <ol className="rerp-timeline">
                        {buildAuditTimeline(rec.events).map((ev) => (
                          <li key={ev.eventId} className="rerp-timeline__item">
                            <div className="rerp-timeline__head">
                              <strong>{ev.statusLabel}</strong>
                              <span className="rerp-muted">{ev.timestamp.slice(0, 10)} · {ev.sourceType.replace(/_/g, ' ')}</span>
                            </div>
                            <p>{ev.summary}</p>
                            <small className="rerp-muted">
                              Source: {ev.sourceRef} · Actor: {ev.actorRole} · Live govt. status: No
                            </small>
                          </li>
                        ))}
                      </ol>
                      <div className="rerp-callout rerp-callout--info">
                        <strong>Escalation guidance:</strong> {rec.escalationNote}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {pagination.totalPages > 1 && (
          <nav className="rerp-pagination" aria-label="Directory pagination">
            <button
              type="button"
              className="rerp-btn rerp-btn--small"
              disabled={pagination.currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </button>
            <span>
              Page {pagination.currentPage} of {pagination.totalPages}
            </span>
            <button
              type="button"
              className="rerp-btn rerp-btn--small"
              disabled={pagination.currentPage >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
            >
              Next
            </button>
          </nav>
        )}

        {selectedRecord && (
          <p className="rerp-sr-only" role="status">
            Expanded audit trail for {selectedRecord.title}.
          </p>
        )}
      </section>
    </div>
  );
}

export function DocumentsPanel({ documents }) {
  const [lifecycleFilter, setLifecycleFilter] = useState('all');
  const [selectedDocId, setSelectedDocId] = useState(documents[0]?.id || '');

  const filteredDocs = useMemo(
    () =>
      documents.filter((doc) =>
        lifecycleFilter === 'all' ? true : doc.lifecycleState === lifecycleFilter
      ),
    [documents, lifecycleFilter]
  );

  const activeDoc =
    filteredDocs.find((d) => d.id === selectedDocId) || filteredDocs[0] || null;

  const [fromVer, setFromVer] = useState('');
  const [toVer, setToVer] = useState('');

  const versionOptions = activeDoc?.versions || [];
  const effectiveFrom =
    versionOptions.some((v) => v.version === fromVer)
      ? fromVer
      : versionOptions[0]?.version || '';
  const effectiveTo =
    versionOptions.some((v) => v.version === toVer)
      ? toVer
      : versionOptions[versionOptions.length - 1]?.version || '';

  const comparison = useMemo(
    () => (activeDoc ? compareDocumentVersions(activeDoc, effectiveFrom, effectiveTo) : null),
    [activeDoc, effectiveFrom, effectiveTo]
  );

  return (
    <div className="rerp-stack">
      <section className="rerp-card" aria-labelledby="rerp-docs-heading">
        <div className="rerp-section-header">
          <h2 id="rerp-docs-heading">Document & Notice Provenance + Version Comparison</h2>
          <div className="rerp-field">
            <label htmlFor="rerp-doc-lifecycle">Filter by notice state</label>
            <select
              id="rerp-doc-lifecycle"
              value={lifecycleFilter}
              onChange={(e) => setLifecycleFilter(e.target.value)}
            >
              <option value="all">All states</option>
              <option value="active">Active</option>
              <option value="superseded">Superseded</option>
              <option value="withdrawn">Withdrawn</option>
            </select>
          </div>
        </div>

        <div className="rerp-two-col rerp-two-col--sidebar">
          <div className="rerp-doc-list" role="list" aria-label="Source documents and notices">
            {filteredDocs.map((doc) => (
              <div
                key={doc.id}
                role="listitem"
                className={`rerp-doc-item ${activeDoc?.id === doc.id ? 'rerp-doc-item--active' : ''}`}
              >
                <div className="rerp-badges">
                  <StatusBadge status={doc.lifecycleState} label={doc.lifecycleState} />
                  <span className="rerp-ref-code">{doc.versions.length} ver.</span>
                </div>
                <h3>{doc.title}</h3>
                <p className="rerp-muted">{doc.jurisdictionLabel} · Ref: {doc.noticeNumber}</p>
                <button
                  type="button"
                  className="rerp-btn rerp-btn--small"
                  onClick={() => {
                    setSelectedDocId(doc.id);
                    setFromVer(doc.versions[0]?.version || '');
                    setToVer(doc.versions[doc.versions.length - 1]?.version || '');
                  }}
                >
                  Inspect provenance & diff
                </button>
              </div>
            ))}
          </div>

          <div className="rerp-doc-detail">
            {activeDoc ? (
              <>
                <div className="rerp-badges">
                  <StatusBadge status={activeDoc.lifecycleState} label={`Notice: ${activeDoc.lifecycleState}`} />
                </div>
                <h3>{activeDoc.title}</h3>
                <p>
                  <strong>Authority:</strong> {activeDoc.jurisdictionLabel} · <strong>Reference:</strong> {activeDoc.noticeNumber}
                </p>
                <p>
                  <OfficialExternalLink url={activeDoc.sourceUrl} label="Open official notice source" />
                </p>

                {activeDoc.lifecycleState === 'superseded' && (
                  <div className="rerp-callout rerp-callout--warning" role="alert">
                    <strong>Superseded notice:</strong> Kept for historical transparency only.
                    {activeDoc.supersededById ? ` Replacement record ID: ${activeDoc.supersededById}.` : ''}
                  </div>
                )}
                {activeDoc.lifecycleState === 'withdrawn' && (
                  <div className="rerp-callout rerp-callout--danger" role="alert">
                    <strong>Withdrawn notice:</strong> {activeDoc.withdrawnReason}
                  </div>
                )}

                {versionOptions.length > 1 && (
                  <div className="rerp-compare-controls">
                    <div className="rerp-field">
                      <label htmlFor="rerp-ver-from">Compare from version</label>
                      <select
                        id="rerp-ver-from"
                        value={effectiveFrom}
                        onChange={(e) => setFromVer(e.target.value)}
                      >
                        {versionOptions.map((v) => (
                          <option key={v.version} value={v.version}>
                            {v.version} ({safeFormatDate(v.publicationDate)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="rerp-field">
                      <label htmlFor="rerp-ver-to">Compare to version</label>
                      <select
                        id="rerp-ver-to"
                        value={effectiveTo}
                        onChange={(e) => setToVer(e.target.value)}
                      >
                        {versionOptions.map((v) => (
                          <option key={v.version} value={v.version}>
                            {v.version} ({safeFormatDate(v.publicationDate)})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {comparison?.ok && (
                  <div className="rerp-table-wrap">
                    <table className="rerp-table">
                      <caption>
                        Version comparison: {comparison.fromVersion} vs {comparison.toVersion} ({comparison.changedCount} changed field(s))
                      </caption>
                      <thead>
                        <tr>
                          <th scope="col">Field</th>
                          <th scope="col">{comparison.fromVersion}</th>
                          <th scope="col">{comparison.toVersion}</th>
                          <th scope="col">Change</th>
                        </tr>
                      </thead>
                      <tbody>
                        {comparison.diffs.map((row) => (
                          <tr key={row.key} className={`rerp-diff-row rerp-diff-row--${row.changeType}`}>
                            <th scope="row">{row.label}</th>
                            <td>{row.before}</td>
                            <td>{row.after}</td>
                            <td>
                              <StatusBadge status={row.changeType === 'unchanged' ? 'verified' : 'stale'} label={row.changeType} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            ) : (
              <p>No notices match this lifecycle filter.</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

export function WorkflowPanel({
  draft,
  recoveredBannerVisible,
  onDismissRecovery,
  onStartFreshDraft,
  onUpdateDraft,
  referenceDate,
  onAnnounce,
}) {
  const [stepErrors, setStepErrors] = useState({});
  const [redactedAlert, setRedactedAlert] = useState([]);
  const values = draft.values;
  const currentStep = draft.currentStep;

  const liveSensitiveHits = useMemo(
    () =>
      detectSensitiveData(
        `${values.district} ${values.block} ${values.gramPanchayat} ${values.demandRefLabel} ${values.musterRefLabel} ${values.notes}`
      ),
    [values]
  );

  const dayGaps = useMemo(() => computeWorkflowDayGaps(values, referenceDate), [values, referenceDate]);
  const fullValidation = useMemo(() => validateWorkflowStep('all', values, referenceDate), [values, referenceDate]);

  const setField = (fieldName, value) => {
    const rawHits = typeof value === 'string' ? detectSensitiveData(value) : [];
    if (rawHits.length > 0) {
      setRedactedAlert((prev) => {
        const merged = new Map(prev.map((h) => [h.key, h]));
        for (const h of rawHits) merged.set(h.key, h);
        return [...merged.values()];
      });
    }
    onUpdateDraft({
      currentStep,
      completedSteps: draft.completedSteps,
      values: { ...values, [fieldName]: value },
    });
    if (new Map(Object.entries(stepErrors)).has(fieldName)) {
      const nextErr = new Map(Object.entries(stepErrors));
      nextErr.delete(fieldName);
      setStepErrors(Object.fromEntries(nextErr.entries()));
    }
  };

  const getError = (key) => new Map(Object.entries(stepErrors)).get(key) || '';

  const handleNext = () => {
    const check = validateWorkflowStep(currentStep, values, referenceDate);
    if (!check.valid) {
      setStepErrors(check.errors);
      onAnnounce?.(`Please fix ${Object.keys(check.errors).length} validation issue(s) before continuing.`);
      return;
    }
    setStepErrors({});
    const nextCompleted = [...new Set([...draft.completedSteps, currentStep])];
    const nextStep = Math.min(4, currentStep + 1);
    onUpdateDraft({
      currentStep: nextStep,
      completedSteps: nextCompleted,
      values,
    });
    onAnnounce?.(`Moved to step ${nextStep}: ${WORKFLOW_STEPS[nextStep - 1].label}.`);
  };

  const handleBack = () => {
    setStepErrors({});
    onUpdateDraft({
      currentStep: Math.max(1, currentStep - 1),
      completedSteps: draft.completedSteps,
      values,
    });
  };

  const handleDownloadTxt = () => {
    const packet = buildWorkflowPacketText(values, referenceDate);
    downloadTextFile('rural-employment-reconciliation-packet.txt', packet, 'text/plain;charset=utf-8');
    onAnnounce?.('Downloaded plain-text reconciliation preparation packet.');
  };

  const handleDownloadJson = () => {
    const payload = {
      exportedAt: referenceDate,
      isOfficialSubmission: false,
      draftId: draft.draftId,
      maskedDemandRef: values.demandRefLabel ? maskReferenceCode(values.demandRefLabel, 4) : null,
      maskedMusterRef: values.musterRefLabel ? maskReferenceCode(values.musterRefLabel, 4) : null,
      jurisdiction: {
        stateId: values.stateId,
        district: values.district || null,
        block: values.block || null,
        gramPanchayat: values.gramPanchayat || null,
      },
      recordType: values.recordType,
      dates: {
        demandDate: values.demandDate || null,
        allocationDate: values.allocationDate || null,
        musterClosureDate: values.musterClosureDate || null,
        wageCheckDate: values.wageCheckDate || null,
      },
      factualGaps: dayGaps,
      validation: fullValidation,
    };
    downloadTextFile(
      'rural-employment-reconciliation-packet.json',
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );
    onAnnounce?.('Downloaded privacy-minimized JSON preparation packet.');
  };

  const handleOpenPrintWindow = () => {
    const packet = buildWorkflowPacketText(values, referenceDate);
    if (typeof window === 'undefined') return;
    const win = window.open('', '_blank', 'noopener,noreferrer');
    if (win) {
      fillTextPrintWindow(win, 'Reconciliation Preparation Packet', packet, PETITION_PRINT_BODY_STYLE);
      win.focus?.();
      win.print?.();
    } else {
      window.print?.();
    }
  };

  return (
    <div className="rerp-stack">
      <section className="rerp-card" aria-labelledby="rerp-workflow-heading">
        <div className="rerp-section-header">
          <h2 id="rerp-workflow-heading">Multi-Step Local Reconciliation Draft</h2>
          <button type="button" className="rerp-btn rerp-btn--small" onClick={onStartFreshDraft}>
            Start fresh draft
          </button>
        </div>

        {recoveredBannerVisible && (
          <div className="rerp-callout rerp-callout--info" role="status">
            <strong>Interrupted session recovered:</strong> Your saved draft from{' '}
            {draft.lastSavedAt ? draft.lastSavedAt.slice(0, 16).replace('T', ' ') : 'an earlier session'} (Step {draft.currentStep} of 4) was restored locally.
            <div className="rerp-actions-row" style={{ marginTop: '0.5rem' }}>
              <button type="button" className="rerp-btn rerp-btn--small" onClick={onDismissRecovery}>
                Continue this draft
              </button>
              <button type="button" className="rerp-btn rerp-btn--small" onClick={onStartFreshDraft}>
                Discard & start fresh
              </button>
            </div>
          </div>
        )}

        <ol className="rerp-stepper" aria-label="Workflow progress">
          {WORKFLOW_STEPS.map((st) => {
            const isCurrent = st.id === currentStep;
            const isDone = draft.completedSteps.includes(st.id) && st.id !== currentStep;
            return (
              <li
                key={st.id}
                className={`rerp-stepper__item ${isCurrent ? 'is-current' : ''} ${isDone ? 'is-done' : ''}`}
                aria-current={isCurrent ? 'step' : undefined}
              >
                <button
                  type="button"
                  className="rerp-stepper__btn"
                  onClick={() => {
                    setStepErrors({});
                    onUpdateDraft({ currentStep: st.id, completedSteps: draft.completedSteps, values });
                  }}
                >
                  <span className="rerp-stepper__num">{isDone ? '✓' : st.id}</span>
                  <span>{st.label}</span>
                </button>
              </li>
            );
          })}
        </ol>

        {(liveSensitiveHits.length > 0 || redactedAlert.length > 0) && (
          <div className="rerp-callout rerp-callout--danger" role="alert">
            <strong>Privacy warning — sensitive details auto-redacted:</strong> Detected{' '}
            {[...new Map([...liveSensitiveHits, ...redactedAlert].map((h) => [h.key, h])).values()]
              .map((h) => h.label)
              .join(', ')}
            . Sensitive values were redacted before local save. Do not enter Aadhaar, PAN, bank account numbers, IFSC, phone numbers, email addresses, or full Job Card IDs.
          </div>
        )}

        {currentStep === 1 && (
          <div className="rerp-form-grid">
            <div className="rerp-field">
              <label htmlFor="rerp-wf-state">State / UT *</label>
              <select
                id="rerp-wf-state"
                value={values.stateId}
                aria-invalid={Boolean(getError('stateId'))}
                aria-describedby={getError('stateId') ? 'rerp-wf-state-err' : undefined}
                onChange={(e) => setField('stateId', e.target.value)}
              >
                {STATE_PROFILES.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.name}
                  </option>
                ))}
              </select>
              {getError('stateId') && <span id="rerp-wf-state-err" className="rerp-err" role="alert">{getError('stateId')}</span>}
            </div>

            <div className="rerp-field">
              <label htmlFor="rerp-wf-district">District (general name only) *</label>
              <input
                id="rerp-wf-district"
                type="text"
                value={values.district}
                aria-invalid={Boolean(getError('district'))}
                aria-describedby={getError('district') ? 'rerp-wf-district-err' : undefined}
                placeholder="e.g. Wayanad"
                onChange={(e) => setField('district', e.target.value)}
              />
              {getError('district') && <span id="rerp-wf-district-err" className="rerp-err" role="alert">{getError('district')}</span>}
            </div>

            <div className="rerp-field">
              <label htmlFor="rerp-wf-block">Block / Taluka / Mandal</label>
              <input
                id="rerp-wf-block"
                type="text"
                value={values.block}
                aria-invalid={Boolean(getError('block'))}
                aria-describedby={getError('block') ? 'rerp-wf-block-err' : undefined}
                placeholder="e.g. Kalpetta"
                onChange={(e) => setField('block', e.target.value)}
              />
              {getError('block') && <span id="rerp-wf-block-err" className="rerp-err" role="alert">{getError('block')}</span>}
            </div>

            <div className="rerp-field">
              <label htmlFor="rerp-wf-gp">Gram Panchayat (optional)</label>
              <input
                id="rerp-wf-gp"
                type="text"
                value={values.gramPanchayat}
                aria-invalid={Boolean(getError('gramPanchayat'))}
                aria-describedby={getError('gramPanchayat') ? 'rerp-wf-gp-err' : undefined}
                placeholder="General GP name only"
                onChange={(e) => setField('gramPanchayat', e.target.value)}
              />
              {getError('gramPanchayat') && <span id="rerp-wf-gp-err" className="rerp-err" role="alert">{getError('gramPanchayat')}</span>}
            </div>

            <div className="rerp-field rerp-field--wide">
              <label htmlFor="rerp-wf-type">Reconciliation track *</label>
              <select
                id="rerp-wf-type"
                value={values.recordType}
                aria-invalid={Boolean(getError('recordType'))}
                aria-describedby={getError('recordType') ? 'rerp-wf-type-err' : undefined}
                onChange={(e) => setField('recordType', e.target.value)}
              >
                {RECORD_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              {getError('recordType') && <span id="rerp-wf-type-err" className="rerp-err" role="alert">{getError('recordType')}</span>}
            </div>
          </div>
        )}

        {currentStep === 2 && (
          <div className="rerp-form-grid">
            <div className="rerp-field">
              <label htmlFor="rerp-wf-demand-date">Work demand submission date (YYYY-MM-DD) *</label>
              <input
                id="rerp-wf-demand-date"
                type="date"
                value={values.demandDate}
                aria-invalid={Boolean(getError('demandDate'))}
                aria-describedby={getError('demandDate') ? 'rerp-wf-demand-date-err' : undefined}
                onChange={(e) => setField('demandDate', e.target.value)}
              />
              {getError('demandDate') && <span id="rerp-wf-demand-date-err" className="rerp-err" role="alert">{getError('demandDate')}</span>}
            </div>

            <div className="rerp-field">
              <label htmlFor="rerp-wf-alloc-date">Work allocation date (leave blank if none)</label>
              <input
                id="rerp-wf-alloc-date"
                type="date"
                value={values.allocationDate}
                aria-invalid={Boolean(getError('allocationDate'))}
                aria-describedby={getError('allocationDate') ? 'rerp-wf-alloc-date-err' : undefined}
                onChange={(e) => setField('allocationDate', e.target.value)}
              />
              {getError('allocationDate') && <span id="rerp-wf-alloc-date-err" className="rerp-err" role="alert">{getError('allocationDate')}</span>}
            </div>

            <div className="rerp-field">
              <label htmlFor="rerp-wf-days-demanded">Days demanded (1–125)</label>
              <input
                id="rerp-wf-days-demanded"
                type="number"
                min="1"
                max="125"
                value={values.daysDemanded}
                aria-invalid={Boolean(getError('daysDemanded'))}
                aria-describedby={getError('daysDemanded') ? 'rerp-wf-days-demanded-err' : undefined}
                onChange={(e) => setField('daysDemanded', e.target.value)}
              />
              {getError('daysDemanded') && <span id="rerp-wf-days-demanded-err" className="rerp-err" role="alert">{getError('daysDemanded')}</span>}
            </div>

            <div className="rerp-field">
              <label htmlFor="rerp-wf-demand-ref">Short masked receipt label (no full Job Card ID)</label>
              <input
                id="rerp-wf-demand-ref"
                type="text"
                value={values.demandRefLabel}
                placeholder="e.g. RCPT-4821"
                aria-invalid={Boolean(getError('demandRefLabel'))}
                aria-describedby={getError('demandRefLabel') ? 'rerp-wf-demand-ref-err' : undefined}
                onChange={(e) => setField('demandRefLabel', e.target.value)}
              />
              {getError('demandRefLabel') && <span id="rerp-wf-demand-ref-err" className="rerp-err" role="alert">{getError('demandRefLabel')}</span>}
            </div>

            {dayGaps.demandElapsedDays !== null && (
              <div className={`rerp-callout rerp-field--wide ${dayGaps.demandPast15Days ? 'rerp-callout--warning' : 'rerp-callout--info'}`} role="status">
                <strong>Factual calendar elapsed days:</strong> {dayGaps.demandElapsedDays} day(s) between demand date and{' '}
                {values.allocationDate ? 'allocation date' : `reference date (${referenceDate})`}.{' '}
                {dayGaps.demandPast15Days ? 'Past the general 15-day benchmark — verify local rules with Block Programme Officer.' : ''}
              </div>
            )}
          </div>
        )}

        {currentStep === 3 && (
          <div className="rerp-form-grid">
            <div className="rerp-field">
              <label htmlFor="rerp-wf-mr-date">
                Muster-roll closure date (YYYY-MM-DD)
                {values.recordType === 'muster_roll' || values.recordType === 'wage_delay' ? ' *' : ''}
              </label>
              <input
                id="rerp-wf-mr-date"
                type="date"
                value={values.musterClosureDate}
                aria-invalid={Boolean(getError('musterClosureDate'))}
                aria-describedby={getError('musterClosureDate') ? 'rerp-wf-mr-date-err' : undefined}
                onChange={(e) => setField('musterClosureDate', e.target.value)}
              />
              {getError('musterClosureDate') && <span id="rerp-wf-mr-date-err" className="rerp-err" role="alert">{getError('musterClosureDate')}</span>}
            </div>

            <div className="rerp-field">
              <label htmlFor="rerp-wf-wage-date">Wage check / credit date (optional)</label>
              <input
                id="rerp-wf-wage-date"
                type="date"
                value={values.wageCheckDate}
                aria-invalid={Boolean(getError('wageCheckDate'))}
                aria-describedby={getError('wageCheckDate') ? 'rerp-wf-wage-date-err' : undefined}
                onChange={(e) => setField('wageCheckDate', e.target.value)}
              />
              {getError('wageCheckDate') && <span id="rerp-wf-wage-date-err" className="rerp-err" role="alert">{getError('wageCheckDate')}</span>}
            </div>

            <div className="rerp-field">
              <label htmlFor="rerp-wf-mr-ref">Masked muster-roll label (last 4 only)</label>
              <input
                id="rerp-wf-mr-ref"
                type="text"
                value={values.musterRefLabel}
                placeholder="e.g. EMR-0912"
                aria-invalid={Boolean(getError('musterRefLabel'))}
                aria-describedby={getError('musterRefLabel') ? 'rerp-wf-mr-ref-err' : undefined}
                onChange={(e) => setField('musterRefLabel', e.target.value)}
              />
              {getError('musterRefLabel') && <span id="rerp-wf-mr-ref-err" className="rerp-err" role="alert">{getError('musterRefLabel')}</span>}
            </div>

            <div className="rerp-field">
              <label htmlFor="rerp-wf-wage-status">Observed wage status</label>
              <select
                id="rerp-wf-wage-status"
                value={values.wageStatusObserved}
                onChange={(e) => setField('wageStatusObserved', e.target.value)}
              >
                <option value="unknown">Not checked yet / unknown</option>
                <option value="unpaid">Unpaid past closure</option>
                <option value="partial">Partial credit observed</option>
                <option value="paid_late">Paid after 15 days</option>
                <option value="paid_on_time">Paid within 15 days</option>
              </select>
            </div>

            <div className="rerp-field">
              <label htmlFor="rerp-wf-days-recorded">Days recorded on e-MR (0–60)</label>
              <input
                id="rerp-wf-days-recorded"
                type="number"
                min="0"
                max="60"
                value={values.daysWorkedRecorded}
                aria-invalid={Boolean(getError('daysWorkedRecorded'))}
                aria-describedby={getError('daysWorkedRecorded') ? 'rerp-wf-days-recorded-err' : undefined}
                onChange={(e) => setField('daysWorkedRecorded', e.target.value)}
              />
              {getError('daysWorkedRecorded') && <span id="rerp-wf-days-recorded-err" className="rerp-err" role="alert">{getError('daysWorkedRecorded')}</span>}
            </div>

            <div className="rerp-field">
              <label htmlFor="rerp-wf-days-claimed">Days actually worked (0–60)</label>
              <input
                id="rerp-wf-days-claimed"
                type="number"
                min="0"
                max="60"
                value={values.daysWorkedClaimed}
                aria-invalid={Boolean(getError('daysWorkedClaimed'))}
                aria-describedby={getError('daysWorkedClaimed') ? 'rerp-wf-days-claimed-err' : undefined}
                onChange={(e) => setField('daysWorkedClaimed', e.target.value)}
              />
              {getError('daysWorkedClaimed') && <span id="rerp-wf-days-claimed-err" className="rerp-err" role="alert">{getError('daysWorkedClaimed')}</span>}
            </div>

            <div className="rerp-field rerp-field--wide">
              <label htmlFor="rerp-wf-notes">Personal factual notes (auto-redacted on save/export)</label>
              <textarea
                id="rerp-wf-notes"
                rows="3"
                value={values.notes}
                placeholder="Note worksite dates or office visits only — never names, Aadhaar, phone numbers, or bank numbers."
                onChange={(e) => setField('notes', e.target.value)}
              />
            </div>

            {dayGaps.hasAttendanceDiscrepancy && (
              <div className="rerp-callout rerp-callout--warning rerp-field--wide" role="status">
                <strong>Attendance difference noted:</strong> {dayGaps.attendanceGapDays} day(s) difference between observed workdays and e-MR recorded days. Request a certified copy of the muster roll and measurement book.
              </div>
            )}
          </div>
        )}

        {currentStep === 4 && (
          <div className="rerp-stack">
            <div className={`rerp-callout ${fullValidation.valid ? 'rerp-callout--info' : 'rerp-callout--warning'}`} role="status">
              {fullValidation.valid
                ? 'Your local draft passed validation checks and is ready to print or download for personal preparation.'
                : `Incomplete draft: ${Object.values(fullValidation.errors).join(' · ')}`}
            </div>

            <div className="rerp-callout rerp-callout--info" role="note">
              <strong>No fabricated entitlements:</strong> {dayGaps.entitlementNotice}
            </div>

            <pre className="rerp-packet-preview" aria-label="Reconciliation preparation packet preview">
              {buildWorkflowPacketText(values, referenceDate)}
            </pre>

            <div className="rerp-actions-row">
              <button type="button" className="rerp-btn rerp-btn--primary" onClick={handleDownloadTxt}>
                Download TXT packet
              </button>
              <button type="button" className="rerp-btn" onClick={handleDownloadJson}>
                Download JSON packet
              </button>
              <button type="button" className="rerp-btn" onClick={handleOpenPrintWindow}>
                Open print-friendly packet
              </button>
            </div>

            <div className="rerp-card rerp-card--subtle">
              <h3>Escalation Pathway (Independent Reference)</h3>
              <ol className="rerp-list">
                {ESCALATION_LADDER.slice(0, 4).map((item) => (
                  <li key={item.step}>
                    <strong>Step {item.step} — {item.level}:</strong> {item.role} ({item.expectedAction})
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}

        <div className="rerp-workflow-nav">
          <button
            type="button"
            className="rerp-btn"
            onClick={handleBack}
            disabled={currentStep <= 1}
          >
            Previous step
          </button>
          <span className="rerp-muted">
            Step {currentStep} of {WORKFLOW_STEPS.length} · Saved locally in browser only
          </span>
          {currentStep < 4 ? (
            <button type="button" className="rerp-btn rerp-btn--primary" onClick={handleNext}>
              Save & continue
            </button>
          ) : (
            <button type="button" className="rerp-btn" onClick={() => onUpdateDraft({ currentStep: 1, completedSteps: draft.completedSteps, values })}>
              Edit from step 1
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

export function SummaryPanel({ records, referenceDate }) {
  const metrics = useMemo(() => computeSummaryMetrics(records, referenceDate), [records, referenceDate]);
  const maxFreshness = Math.max(1, ...metrics.byFreshness.map((b) => b.count));
  const maxType = Math.max(1, ...metrics.byType.map((b) => b.count));

  return (
    <div className="rerp-stack">
      <section className="rerp-card" aria-labelledby="rerp-summary-heading">
        <h2 id="rerp-summary-heading">Accessible Transparency Summary</h2>
        <p className="rerp-helper">
          Counts reflect the structured synthetic disclosure catalog as of {referenceDate}. Unavailable fields are counted separately and never estimated or treated as zero.
        </p>

        <div className="rerp-kpi-grid">
          <div className="rerp-kpi">
            <span className="rerp-kpi__val">{metrics.total}</span>
            <span className="rerp-kpi__lbl">Total catalog records</span>
          </div>
          <div className="rerp-kpi">
            <span className="rerp-kpi__val">{metrics.publishedCount}</span>
            <span className="rerp-kpi__lbl">Published disclosures</span>
          </div>
          <div className="rerp-kpi">
            <span className="rerp-kpi__val">{metrics.incompleteCount}</span>
            <span className="rerp-kpi__lbl">Incomplete disclosures</span>
          </div>
          <div className="rerp-kpi">
            <span className="rerp-kpi__val">{metrics.unavailableCount}</span>
            <span className="rerp-kpi__lbl">Unavailable sources</span>
          </div>
          <div className="rerp-kpi">
            <span className="rerp-kpi__val">{metrics.missingDatesCount}</span>
            <span className="rerp-kpi__lbl">Missing verified date</span>
          </div>
        </div>

        <div className="rerp-two-col">
          <figure className="rerp-chart-box">
            <figcaption><strong>Freshness & Verification Breakdown</strong></figcaption>
            <svg
              viewBox="0 0 360 220"
              role="img"
              aria-label={`Bar chart showing freshness status across ${metrics.total} records: ${metrics.byFreshness.map((b) => `${b.key} ${b.count}`).join(', ')}`}
              className="rerp-svg-chart"
            >
              {metrics.byFreshness.map((bar, idx) => {
                const y = 12 + idx * 25;
                const width = Math.round((bar.count / maxFreshness) * 180);
                return (
                  <g key={bar.key}>
                    <text x="0" y={y + 13} className="rerp-svg-label">
                      {bar.key}
                    </text>
                    <rect x="115" y={y} width="180" height="16" rx="3" fill="#e2e8f0" />
                    <rect x="115" y={y} width={width} height="16" rx="3" fill="#0f766e" />
                    <text x="305" y={y + 13} className="rerp-svg-val">
                      {bar.count}
                    </text>
                  </g>
                );
              })}
            </svg>
            <details className="rerp-details">
              <summary>View data table for freshness chart</summary>
              <table className="rerp-table">
                <thead>
                  <tr>
                    <th scope="col">Status</th>
                    <th scope="col">Count</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.byFreshness.map((b) => (
                    <tr key={b.key}>
                      <td>{b.key}</td>
                      <td>{b.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </figure>

          <figure className="rerp-chart-box">
            <figcaption><strong>Records by Reconciliation Type</strong></figcaption>
            <svg
              viewBox="0 0 360 130"
              role="img"
              aria-label={`Bar chart showing records by type: ${metrics.byType.map((b) => `${b.label} ${b.count}`).join(', ')}`}
              className="rerp-svg-chart"
            >
              {metrics.byType.map((bar, idx) => {
                const y = 16 + idx * 27;
                const width = Math.round((bar.count / maxType) * 145);
                return (
                  <g key={bar.key}>
                    <text x="0" y={y + 13} className="rerp-svg-label">
                      {bar.label}
                    </text>
                    <rect x="155" y={y} width="145" height="16" rx="3" fill="#e2e8f0" />
                    <rect x="155" y={y} width={width} height="16" rx="3" fill="#1d4ed8" />
                    <text x="310" y={y + 13} className="rerp-svg-val">
                      {bar.count}
                    </text>
                  </g>
                );
              })}
            </svg>
            <details className="rerp-details">
              <summary>View lifecycle state breakdown</summary>
              <table className="rerp-table">
                <thead>
                  <tr>
                    <th scope="col">Lifecycle state</th>
                    <th scope="col">Count</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.byLifecycle.map((b) => (
                    <tr key={b.key}>
                      <td>{b.key}</td>
                      <td>{b.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </figure>
        </div>
      </section>
    </div>
  );
}

export function AdminReviewPanel({
  activeRole,
  onChangeRole,
  records,
  submissions,
  onAddSubmission,
  onTransitionSubmission,
  onAnnounce,
}) {
  const [title, setTitle] = useState('');
  const [stateId, setStateId] = useState('kerala');
  const [district, setDistrict] = useState('');
  const [authorityId, setAuthorityId] = useState('auth-kl-lsgd');
  const [recordType, setRecordType] = useState('muster_roll');
  const [referenceCode, setReferenceCode] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [publicationDate, setPublicationDate] = useState('');
  const [summary, setSummary] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [reviewNoteMap, setReviewNoteMap] = useState({});
  const [feedback, setFeedback] = useState('');

  const liveValidation = useMemo(
    () =>
      validateAdminSubmission(
        { title, stateId, district, authorityId, recordType, referenceCode, sourceUrl, publicationDate, summary },
        records,
        submissions
      ),
    [title, stateId, district, authorityId, recordType, referenceCode, sourceUrl, publicationDate, summary, records, submissions]
  );

  const getFieldErr = (k) => new Map(Object.entries(formErrors)).get(k) || '';

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!liveValidation.valid) {
      setFormErrors(liveValidation.errors);
      setFeedback('Fix validation errors before staging this public-information submission.');
      onAnnounce?.('Submission has validation errors.');
      return;
    }
    setFormErrors({});
    const initialStatus =
      liveValidation.duplicates.length > 0 ? 'duplicate_suspected' : 'submitted';
    onAddSubmission({
      ...liveValidation.cleaned,
      status: initialStatus,
      duplicatesFound: liveValidation.duplicates.length,
    });
    setTitle('');
    setDistrict('');
    setReferenceCode('');
    setSourceUrl('');
    setPublicationDate('');
    setSummary('');
    setFeedback(
      liveValidation.duplicates.length > 0
        ? `Staged locally as duplicate_suspected (${liveValidation.duplicates.length} possible duplicate match(es) detected).`
        : 'Staged locally in the review queue (no live government submission).'
    );
    onAnnounce?.('Submission added to local review queue.');
  };

  const roleMeta = USER_ROLES.find((r) => r.id === activeRole) || USER_ROLES[0];

  return (
    <div className="rerp-stack">
      <section className="rerp-card" aria-labelledby="rerp-admin-heading">
        <div className="rerp-section-header">
          <h2 id="rerp-admin-heading">Role-Aware Public Information Review Queue (Local Preview)</h2>
          <div className="rerp-field">
            <label htmlFor="rerp-active-role">Active role preview</label>
            <select
              id="rerp-active-role"
              value={activeRole}
              onChange={(e) => {
                onChangeRole(e.target.value);
                onAnnounce?.(`Switched review preview role to ${e.target.value}.`);
              }}
            >
              {USER_ROLES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="rerp-callout rerp-callout--info" role="note">
          <strong>Role permissions ({roleMeta.label}):</strong> {roleMeta.description} All actions are staged locally in browser storage only — no official database is modified.
        </div>

        <form onSubmit={handleSubmit} className="rerp-form-grid" noValidate>
          <div className="rerp-field rerp-field--wide">
            <label htmlFor="rerp-sub-title">Notice or disclosure title *</label>
            <input
              id="rerp-sub-title"
              type="text"
              value={title}
              aria-invalid={Boolean(getFieldErr('title'))}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Revised district muster-roll display circular"
            />
            {getFieldErr('title') && <span className="rerp-err" role="alert">{getFieldErr('title')}</span>}
          </div>

          <div className="rerp-field">
            <label htmlFor="rerp-sub-state">State / UT *</label>
            <select id="rerp-sub-state" value={stateId} onChange={(e) => setStateId(e.target.value)}>
              {STATE_PROFILES.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div className="rerp-field">
            <label htmlFor="rerp-sub-auth">Responsible authority *</label>
            <select id="rerp-sub-auth" value={authorityId} onChange={(e) => setAuthorityId(e.target.value)}>
              {AUTHORITIES_REGISTRY.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>

          <div className="rerp-field">
            <label htmlFor="rerp-sub-district">District *</label>
            <input
              id="rerp-sub-district"
              type="text"
              value={district}
              aria-invalid={Boolean(getFieldErr('district'))}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder="e.g. Wayanad"
            />
            {getFieldErr('district') && <span className="rerp-err" role="alert">{getFieldErr('district')}</span>}
          </div>

          <div className="rerp-field">
            <label htmlFor="rerp-sub-type">Category *</label>
            <select id="rerp-sub-type" value={recordType} onChange={(e) => setRecordType(e.target.value)}>
              {RECORD_TYPES.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>

          <div className="rerp-field">
            <label htmlFor="rerp-sub-ref">Circular / notice reference code (optional)</label>
            <input
              id="rerp-sub-ref"
              type="text"
              value={referenceCode}
              onChange={(e) => setReferenceCode(e.target.value)}
              placeholder="e.g. KL-SAMPLE-WD-01"
            />
          </div>

          <div className="rerp-field">
            <label htmlFor="rerp-sub-url">Official HTTPS source URL (.gov.in / .nic.in)</label>
            <input
              id="rerp-sub-url"
              type="url"
              value={sourceUrl}
              aria-invalid={Boolean(getFieldErr('sourceUrl'))}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://nrega.dord.gov.in/"
            />
            {getFieldErr('sourceUrl') && <span className="rerp-err" role="alert">{getFieldErr('sourceUrl')}</span>}
          </div>

          <div className="rerp-field">
            <label htmlFor="rerp-sub-date">Publication date (YYYY-MM-DD, optional)</label>
            <input
              id="rerp-sub-date"
              type="date"
              value={publicationDate}
              aria-invalid={Boolean(getFieldErr('publicationDate'))}
              onChange={(e) => setPublicationDate(e.target.value)}
            />
            {getFieldErr('publicationDate') && <span className="rerp-err" role="alert">{getFieldErr('publicationDate')}</span>}
          </div>

          <div className="rerp-field rerp-field--wide">
            <label htmlFor="rerp-sub-summary">Plain-language summary (no personal data) *</label>
            <textarea
              id="rerp-sub-summary"
              rows="2"
              value={summary}
              aria-invalid={Boolean(getFieldErr('summary'))}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe the public notice update concisely (minimum 20 characters)."
            />
            {getFieldErr('summary') && <span className="rerp-err" role="alert">{getFieldErr('summary')}</span>}
          </div>

          {getFieldErr('privacy') && (
            <div className="rerp-callout rerp-callout--danger rerp-field--wide" role="alert">
              {getFieldErr('privacy')}
            </div>
          )}

          {liveValidation.duplicates.length > 0 && (
            <div className="rerp-callout rerp-callout--warning rerp-field--wide" role="status">
              <strong>Duplicate detection alert:</strong> {liveValidation.duplicates.length} similar record(s) found —
              {' '}
              {liveValidation.duplicates.slice(0, 2).map((d) => `${d.title} (${d.matchedFields.join(', ')}, score ${d.score})`).join(' | ')}.
              Submitting will mark this entry as <code>duplicate_suspected</code> for reviewer check.
            </div>
          )}

          <div className="rerp-field--wide">
            <button type="submit" className="rerp-btn rerp-btn--primary">
              Stage submission for local review
            </button>
          </div>
        </form>

        {feedback && (
          <div className="rerp-callout rerp-callout--info" role="status" style={{ marginTop: '0.75rem' }}>
            {feedback}
          </div>
        )}
      </section>

      <section className="rerp-card" aria-labelledby="rerp-queue-heading">
        <h3 id="rerp-queue-heading">Staged Review Queue ({submissions.length})</h3>
        {submissions.length === 0 ? (
          <p className="rerp-muted">No staged submissions yet.</p>
        ) : (
          <div className="rerp-record-list">
            {submissions.map((sub) => {
              const allowed = getAllowedNextStatuses(activeRole, sub.status);
              const noteVal = new Map(Object.entries(reviewNoteMap)).get(sub.id) || '';
              return (
                <article key={sub.id} className="rerp-record-card">
                  <div className="rerp-record-card__top">
                    <div className="rerp-badges">
                      <StatusBadge status={sub.status} label={sub.status.replace(/_/g, ' ')} />
                      <span className="rerp-ref-code">{sub.referenceCode || sub.id}</span>
                    </div>
                    <span className="rerp-muted">{sub.stateId} · {sub.district}</span>
                  </div>
                  <h4>{sub.title}</h4>
                  <p>{sub.summary}</p>
                  <p><OfficialExternalLink url={sub.sourceUrl} label="Submitted source link" /></p>

                  {allowed.length > 0 ? (
                    <div className="rerp-review-actions">
                      <div className="rerp-field">
                        <label htmlFor={`rerp-note-${sub.id}`}>Review note (optional, redacted)</label>
                        <input
                          id={`rerp-note-${sub.id}`}
                          type="text"
                          value={noteVal}
                          placeholder="Reason for transition"
                          onChange={(e) =>
                            setReviewNoteMap((prev) => ({ ...prev, [sub.id]: e.target.value }))
                          }
                        />
                      </div>
                      <div className="rerp-actions-row">
                        {allowed.map((target) => (
                          <button
                            key={target}
                            type="button"
                            className="rerp-btn rerp-btn--small"
                            onClick={() => {
                              const res = onTransitionSubmission(sub.id, target, noteVal);
                              if (!res.ok) setFeedback(res.error);
                              else {
                                setFeedback(`Moved "${sub.title}" to ${target.replace(/_/g, ' ')}.`);
                                setReviewNoteMap((prev) => ({ ...prev, [sub.id]: '' }));
                              }
                            }}
                          >
                            Mark {target.replace(/_/g, ' ')}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="rerp-muted">
                      No transitions permitted for role <strong>{roleMeta.label}</strong> from status <strong>{sub.status.replace(/_/g, ' ')}</strong>.
                    </p>
                  )}

                  <details className="rerp-details">
                    <summary>Submission event history ({(sub.events || []).length})</summary>
                    <ol className="rerp-timeline">
                      {buildAuditTimeline(sub.events).map((ev) => (
                        <li key={ev.eventId} className="rerp-timeline__item">
                          <strong>{ev.statusLabel}</strong> — {ev.summary}
                          <br />
                          <small className="rerp-muted">
                            {ev.timestamp.slice(0, 10)} · {ev.actorRole} · Live govt. status: No
                          </small>
                        </li>
                      ))}
                    </ol>
                  </details>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
