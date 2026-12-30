/**
 * @file DirectoryAndDocsPanels.jsx
 * @description Panels for Overview & Boundaries (Tab 1), Searchable Index &
 * Visual Summaries (Tab 2), and Official Notices & Version Comparison (Tab 4).
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  BOUNDARY_ITEMS,
  CITIZEN_JOURNEYS,
  EMERGENCY_HELPLINES,
  PARTICIPATING_DEPARTMENTS,
  RELATED_HOSTEL_GUIDES,
  SOURCE_DOCUMENTS,
} from './catalog.js';
import {
  buildSafeCsvExport,
  buildSafeJsonExport,
  buildVisualSummary,
  compareDocumentVersions,
  filterAndSortRecords,
  formatDisplayDate,
  getCascadingFilterOptions,
  paginateItems,
} from './engine.js';
import { getSafeOfficialHref } from './privacy.js';
import {
  DATA_ORIGINS,
  DATA_STATUS_VALUES,
  FINDING_CATEGORIES,
  CORRECTIVE_ACTION_STAGES,
  HOSTEL_CATEGORIES,
} from './schema.js';
import { formatFindingCategoryLabel, formatHostelCategoryLabel } from './translations.js';
import VisualSummaries from './VisualSummaries.jsx';

const EMPTY_FILTERS = {
  query: '',
  stateCode: '',
  district: '',
  municipalityOrBlock: '',
  authorityId: '',
  hostelCategory: '',
  findingCategory: '',
  dataStatus: '',
  actionStage: '',
  dataOrigin: '',
  sortBy: 'freshness',
};

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof Blob === 'undefined') return;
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

function OfficialExternalLink({ url, label }) {
  const safeHref = getSafeOfficialHref(url);
  if (!safeHref) {
    return <span className="ghst-unavailable-pill">Official URL unavailable</span>;
  }
  return (
    <a
      href={safeHref}
      target="_blank"
      rel="noopener noreferrer"
      className="ghst-ext-link"
    >
      {label} <span aria-hidden="true">↗</span>
      <span className="ghst-sr-only"> (opens official portal in a new tab)</span>
    </a>
  );
}

export function OverviewAndAuthorityPanel({ copy, language, plainLanguage, onSelectTab }) {
  return (
    <div className="ghst-stack">
      <section className="ghst-alert ghst-alert--boundary" role="note" aria-label={copy.nonGovNoticeTitle}>
        <h2 className="ghst-alert__title">{copy.nonGovNoticeTitle}</h2>
        <p>{plainLanguage ? copy.nonGovNoticePlain : copy.nonGovNoticeDetailed}</p>
      </section>

      <section className="ghst-card ghst-card--emergency" aria-labelledby="ghst-helplines-heading">
        <h2 id="ghst-helplines-heading" className="ghst-section-title">{copy.helplinesTitle}</h2>
        <p className="ghst-muted">{copy.helplinesPlain}</p>
        <div className="ghst-helpline-grid">
          {EMERGENCY_HELPLINES.map((hl) => (
            <article key={hl.id} className="ghst-subpanel">
              <div className="ghst-helpline-top">
                <strong className="ghst-helpline-number">{hl.number}</strong>
                <span className="ghst-badge ghst-badge--neutral">{hl.availability}</span>
              </div>
              <p className="ghst-helpline-label">{language === 'hi' ? hl.labelHi : hl.label}</p>
              <p className="ghst-small ghst-muted">{hl.scope}</p>
              <OfficialExternalLink url={hl.sourceUrl} label="Official helpline source" />
            </article>
          ))}
        </div>
      </section>

      <section className="ghst-card" aria-labelledby="ghst-journeys-heading">
        <h2 id="ghst-journeys-heading" className="ghst-section-title">{copy.journeysTitle}</h2>
        <div className="ghst-journey-grid">
          {CITIZEN_JOURNEYS.map((j) => (
            <button
              key={j.id}
              type="button"
              className="ghst-journey-card"
              onClick={() => onSelectTab(j.targetTab)}
            >
              <strong className="ghst-journey-card__title">
                {language === 'hi' ? j.titleHi : j.title}
              </strong>
              <span className="ghst-small ghst-muted">{j.description}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="ghst-two-col" aria-label="Scope boundaries">
        <div className="ghst-card ghst-subpanel--ok">
          <h2 className="ghst-section-title">{copy.boundariesDoTitle}</h2>
          <ul className="ghst-list">
            {BOUNDARY_ITEMS.helpsWith.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div className="ghst-card ghst-subpanel--no">
          <h2 className="ghst-section-title">{copy.boundariesDontTitle}</h2>
          <ul className="ghst-list">
            {BOUNDARY_ITEMS.neverDoes.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="ghst-card" aria-labelledby="ghst-departments-heading">
        <h2 id="ghst-departments-heading" className="ghst-section-title">{copy.departmentsTitle}</h2>
        <div className="ghst-table-wrap">
          <table className="ghst-table">
            <caption>Participating central departments, oversight boundaries, and last-verified dates.</caption>
            <thead>
              <tr>
                <th scope="col">Department / Forum</th>
                <th scope="col">Primary Scope</th>
                <th scope="col">Boundary Note</th>
                <th scope="col">Last Verified</th>
                <th scope="col">Official Link</th>
              </tr>
            </thead>
            <tbody>
              {PARTICIPATING_DEPARTMENTS.map((dept) => (
                <tr key={dept.id}>
                  <td><strong>{dept.name}</strong></td>
                  <td>{dept.scope}</td>
                  <td>{dept.boundary}</td>
                  <td>{formatDisplayDate(dept.lastVerifiedDate)}</td>
                  <td><OfficialExternalLink url={dept.sourceUrl} label="Portal" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="ghst-card" aria-labelledby="ghst-crosslinks-heading">
        <h2 id="ghst-crosslinks-heading" className="ghst-section-title">{copy.crossLinksTitle}</h2>
        <ul className="ghst-link-list">
          {RELATED_HOSTEL_GUIDES.map((guide) => (
            <li key={guide.path}>
              <Link to={guide.path} className="ghst-ext-link">{guide.title}</Link>
              <p className="ghst-small ghst-muted">{guide.note}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function DirectoryAndSummariesPanel({
  allRecords,
  copy,
  language,
  onPrefillWorkflow,
  onAnnounce,
}) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [exportFeedback, setExportFeedback] = useState('');

  const options = useMemo(
    () => getCascadingFilterOptions(allRecords, filters),
    [allRecords, filters],
  );

  const { records: filteredRecords, mixing } = useMemo(
    () => filterAndSortRecords(allRecords, filters),
    [allRecords, filters],
  );

  const summary = useMemo(
    () => buildVisualSummary(filteredRecords),
    [filteredRecords],
  );

  const paged = useMemo(
    () => paginateItems(filteredRecords, page, 4),
    [filteredRecords, page],
  );

  const updateFilter = (key, value) => {
    setPage(1);
    setExportFeedback('');
    setFilters((prev) => {
      const next = { ...prev, [key]: value };
      // Strict cascading reset so authorities/districts from a prior state never leak.
      if (key === 'stateCode') {
        next.district = '';
        next.municipalityOrBlock = '';
        next.authorityId = '';
      } else if (key === 'district') {
        next.municipalityOrBlock = '';
        next.authorityId = '';
      } else if (key === 'municipalityOrBlock') {
        next.authorityId = '';
      }
      return next;
    });
  };

  const resetAll = () => {
    setFilters(EMPTY_FILTERS);
    setPage(1);
    setExportFeedback('');
    onAnnounce('All jurisdiction and search filters reset.');
  };

  const handleDownloadCsv = () => {
    const csv = buildSafeCsvExport(filteredRecords);
    triggerDownload('hostel-safeguarding-filtered.csv', csv, 'text/csv;charset=utf-8');
    setExportFeedback(`Prepared CSV export (${filteredRecords.length} rows, formula-neutralized, zero PII).`);
    onAnnounce(`CSV export ready with ${filteredRecords.length} records.`);
  };

  const handleDownloadJson = () => {
    const result = buildSafeJsonExport({
      disclaimer: 'Civic Help Setu informational export — not live government data.',
      generatedAt: new Date().toISOString(),
      authorityBoundary: mixing.hasMixing ? 'multiple_authorities_included' : 'single_or_empty',
      records: filteredRecords.map((r) => ({
        recordId: r.recordId,
        maskedFacilityCode: r.maskedFacilityCode,
        title: r.title,
        jurisdictionKey: r.jurisdictionKey,
        authorityId: r.authorityId,
        authorityName: r.authorityName,
        dataOrigin: r.dataOrigin,
        effectiveStatus: r.effectiveStatus,
        publicationDate: r.publicationDate,
        lastVerifiedDate: r.lastVerifiedDate,
        openFindingsCount: r.openFindingsCount,
        closedActionsCount: r.closedActionsCount,
        missingFields: r.missingFields,
      })),
    });
    if (!result.ok) {
      setExportFeedback(result.error);
      return;
    }
    triggerDownload('hostel-safeguarding-filtered.json', result.json, 'application/json');
    setExportFeedback(`Prepared JSON export (${filteredRecords.length} records, PII keys stripped).`);
    onAnnounce(`JSON export ready with ${filteredRecords.length} records.`);
  };

  return (
    <div className="ghst-stack">
      <section className="ghst-card" aria-labelledby="ghst-filters-heading">
        <div className="ghst-stack-sm">
          <div>
            <h2 id="ghst-filters-heading" className="ghst-section-title">{copy.filtersTitle}</h2>
            <p className="ghst-muted">{copy.filtersNote}</p>
          </div>

          <div className="ghst-filter-grid">
            <div className="ghst-field ghst-field--wide">
              <label htmlFor="ghst-search-input">{copy.searchLabel}</label>
              <input
                id="ghst-search-input"
                type="search"
                className="ghst-input"
                value={filters.query}
                onChange={(e) => updateFilter('query', e.target.value)}
                placeholder={copy.searchPlaceholder}
              />
            </div>

            <div className="ghst-field">
              <label htmlFor="ghst-state-select">{copy.stateLabel}</label>
              <select
                id="ghst-state-select"
                className="ghst-select"
                value={filters.stateCode}
                onChange={(e) => updateFilter('stateCode', e.target.value)}
              >
                <option value="">{copy.allOption}</option>
                {options.states.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>

            <div className="ghst-field">
              <label htmlFor="ghst-district-select">{copy.districtLabel}</label>
              <select
                id="ghst-district-select"
                className="ghst-select"
                value={filters.district}
                onChange={(e) => updateFilter('district', e.target.value)}
              >
                <option value="">{copy.allOption}</option>
                {options.districts.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div className="ghst-field">
              <label htmlFor="ghst-muni-select">{copy.municipalityLabel}</label>
              <select
                id="ghst-muni-select"
                className="ghst-select"
                value={filters.municipalityOrBlock}
                onChange={(e) => updateFilter('municipalityOrBlock', e.target.value)}
              >
                <option value="">{copy.allOption}</option>
                {options.municipalities.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            <div className="ghst-field">
              <label htmlFor="ghst-authority-select">{copy.authorityLabel}</label>
              <select
                id="ghst-authority-select"
                className="ghst-select"
                value={filters.authorityId}
                onChange={(e) => updateFilter('authorityId', e.target.value)}
              >
                <option value="">{copy.allOption}</option>
                {options.authorities.map((a) => (
                  <option key={a.value} value={a.value}>{a.label}</option>
                ))}
              </select>
            </div>

            <div className="ghst-field">
              <label htmlFor="ghst-hostel-cat-select">{copy.hostelCategoryLabel}</label>
              <select
                id="ghst-hostel-cat-select"
                className="ghst-select"
                value={filters.hostelCategory}
                onChange={(e) => updateFilter('hostelCategory', e.target.value)}
              >
                <option value="">{copy.allOption}</option>
                {HOSTEL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{formatHostelCategoryLabel(c, language)}</option>
                ))}
              </select>
            </div>

            <div className="ghst-field">
              <label htmlFor="ghst-finding-cat-select">{copy.findingCategoryLabel}</label>
              <select
                id="ghst-finding-cat-select"
                className="ghst-select"
                value={filters.findingCategory}
                onChange={(e) => updateFilter('findingCategory', e.target.value)}
              >
                <option value="">{copy.allOption}</option>
                {FINDING_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{formatFindingCategoryLabel(c, language)}</option>
                ))}
              </select>
            </div>

            <div className="ghst-field">
              <label htmlFor="ghst-status-select">{copy.dataStatusLabel}</label>
              <select
                id="ghst-status-select"
                className="ghst-select"
                value={filters.dataStatus}
                onChange={(e) => updateFilter('dataStatus', e.target.value)}
              >
                <option value="">{copy.allOption}</option>
                {DATA_STATUS_VALUES.map((s) => (
                  <option key={s} value={s}>{copy.statusLabels[s] || s}</option>
                ))}
              </select>
            </div>

            <div className="ghst-field">
              <label htmlFor="ghst-action-stage-select">{copy.actionStageLabel}</label>
              <select
                id="ghst-action-stage-select"
                className="ghst-select"
                value={filters.actionStage}
                onChange={(e) => updateFilter('actionStage', e.target.value)}
              >
                <option value="">{copy.allOption}</option>
                {CORRECTIVE_ACTION_STAGES.map((st) => (
                  <option key={st} value={st}>{copy.actionStageLabels[st] || st}</option>
                ))}
              </select>
            </div>

            <div className="ghst-field">
              <label htmlFor="ghst-origin-select">{copy.dataOriginLabel}</label>
              <select
                id="ghst-origin-select"
                className="ghst-select"
                value={filters.dataOrigin}
                onChange={(e) => updateFilter('dataOrigin', e.target.value)}
              >
                <option value="">{copy.allOption}</option>
                {DATA_ORIGINS.map((origin) => (
                  <option key={origin} value={origin}>{copy.originLabels[origin] || origin}</option>
                ))}
              </select>
            </div>

            <div className="ghst-field">
              <label htmlFor="ghst-sort-select">{copy.sortLabel}</label>
              <select
                id="ghst-sort-select"
                className="ghst-select"
                value={filters.sortBy}
                onChange={(e) => updateFilter('sortBy', e.target.value)}
              >
                <option value="freshness">Warnings & Freshness First</option>
                <option value="verified_desc">Last Verified (Newest)</option>
                <option value="verified_asc">Last Verified (Oldest)</option>
                <option value="open_findings_desc">Open Findings (Highest Published)</option>
                <option value="publication_desc">Publication Date (Newest)</option>
                <option value="title_asc">Title (A–Z)</option>
              </select>
            </div>
          </div>

          <div className="ghst-toolbar">
            <button type="button" className="ghst-btn ghst-btn--secondary" onClick={resetAll}>
              {copy.resetFilters}
            </button>
            <button
              type="button"
              className="ghst-btn ghst-btn--secondary"
              onClick={handleDownloadCsv}
              disabled={filteredRecords.length === 0}
            >
              {copy.exportCsv}
            </button>
            <button
              type="button"
              className="ghst-btn ghst-btn--secondary"
              onClick={handleDownloadJson}
              disabled={filteredRecords.length === 0}
            >
              {copy.exportJson}
            </button>
          </div>
          {exportFeedback && (
            <p className="ghst-small ghst-ok-text" role="status">{exportFeedback}</p>
          )}
        </div>
      </section>

      {mixing.hasMixing && (
        <div className="ghst-alert ghst-alert--warn" role="alert">
          <h3 className="ghst-alert__title">{copy.mixedAuthorityWarningTitle}</h3>
          <p>{copy.mixedAuthorityWarningBody}</p>
          <p className="ghst-small">
            Authorities in view: <strong>{mixing.authorityIds.join(', ')}</strong>
          </p>
        </div>
      )}

      <VisualSummaries summary={summary} copy={copy} language={language} />

      <section className="ghst-stack" aria-label="Filtered hostel safeguarding records">
        <div className="ghst-results-bar">
          <p className="ghst-muted" role="status" aria-live="polite">
            Showing {paged.startIndex}–{paged.endIndex} of {paged.totalItems} records
          </p>
        </div>

        {paged.items.length === 0 ? (
          <EmptyState
            title={copy.emptyTitle}
            message={copy.emptyMessage}
            actionLabel={copy.resetFilters}
            onAction={resetAll}
          />
        ) : (
          paged.items.map((rec) => (
            <article key={rec.recordId} className="ghst-card ghst-record-card">
              <div className="ghst-record-header">
                <div>
                  <div className="ghst-badge-row">
                    <span className={`ghst-badge ghst-badge--${rec.effectiveStatus}`}>
                      {copy.statusLabels[rec.effectiveStatus] || rec.effectiveStatus}
                    </span>
                    <span className="ghst-badge ghst-badge--origin">
                      {copy.originLabels[rec.dataOrigin] || rec.dataOrigin}
                    </span>
                    <span className="ghst-badge ghst-badge--neutral">
                      {rec.maskedFacilityCode}
                    </span>
                  </div>
                  <h3 className="ghst-record-title">{rec.title}</h3>
                  <p className="ghst-small ghst-muted">
                    {rec.jurisdictionKey} · {rec.authorityName} · {formatHostelCategoryLabel(rec.hostelCategory, language)}
                  </p>
                </div>
                <button
                  type="button"
                  className="ghst-btn ghst-btn--primary"
                  onClick={() => onPrefillWorkflow(rec)}
                >
                  Prepare Follow-up Note
                </button>
              </div>

              <dl className="ghst-meta-grid">
                <div>
                  <dt>Publication Date</dt>
                  <dd>{formatDisplayDate(rec.publicationDate)}</dd>
                </div>
                <div>
                  <dt>Last Inspection Date</dt>
                  <dd>{formatDisplayDate(rec.lastInspectionDate)}</dd>
                </div>
                <div>
                  <dt>Last Verified</dt>
                  <dd>
                    {formatDisplayDate(rec.lastVerifiedDate)}
                    {rec.ageDays !== null ? ` (${rec.ageDays}d ago)` : ''}
                  </dd>
                </div>
                <div>
                  <dt>Open / Closed Counts</dt>
                  <dd>
                    {rec.openFindingsCount === null ? 'Unavailable' : `${rec.openFindingsCount} open`}
                    {' · '}
                    {rec.closedActionsCount === null ? 'Unavailable' : `${rec.closedActionsCount} closed`}
                  </dd>
                </div>
              </dl>

              {rec.effectiveStatus === 'conflicting' && rec.conflictDetails?.length > 0 && (
                <div className="ghst-alert ghst-alert--danger" role="alert">
                  <strong className="ghst-alert__title">Conflicting Official Sources — Displayed Side-by-Side</strong>
                  <ul className="ghst-list">
                    {rec.conflictDetails.map((c) => (
                      <li key={c.sourceId}>
                        <strong>{c.sourceId}:</strong> {c.claim}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {rec.missingFields?.length > 0 && (
                <div className="ghst-alert ghst-alert--warn" role="note">
                  <strong>Missing / Unpublished Fields:</strong>{' '}
                  {rec.missingFields.join(', ')}. Shown as Unavailable — never estimated.
                </div>
              )}

              <p className="ghst-small">
                <strong>Escalation guidance:</strong> {rec.escalationNote}
              </p>

              <details className="ghst-table-disclosure">
                <summary>
                  Inspect findings, responsible office, source links & audit history ({rec.inspectionFindings.length} findings, {rec.auditHistory.length} events)
                </summary>
                <div className="ghst-stack-sm ghst-details-body">
                  {rec.office && (
                    <div className="ghst-subpanel">
                      <h4 className="ghst-card-subtitle">Responsible Office</h4>
                      <p><strong>{rec.office.officeName}</strong> ({rec.office.tier})</p>
                      <p className="ghst-small ghst-muted">{rec.office.roleSummary}</p>
                      <div className="ghst-toolbar">
                        <OfficialExternalLink url={rec.office.portalUrl} label="Department Portal" />
                        <OfficialExternalLink url={rec.office.grievanceUrl} label="Official Grievance Portal" />
                      </div>
                    </div>
                  )}

                  <div className="ghst-table-wrap">
                    <table className="ghst-table">
                      <caption>Inspection findings and corrective action stages for {rec.maskedFacilityCode}.</caption>
                      <thead>
                        <tr>
                          <th scope="col">Category</th>
                          <th scope="col">Finding Summary</th>
                          <th scope="col">Stage</th>
                          <th scope="col">Target Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rec.inspectionFindings.map((f) => (
                          <tr key={f.findingId}>
                            <td>{formatFindingCategoryLabel(f.category, language)}</td>
                            <td>{f.summary}</td>
                            <td>{copy.actionStageLabels[f.actionStage] || f.actionStage}</td>
                            <td>{formatDisplayDate(f.targetDate)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="ghst-subpanel">
                    <h4 className="ghst-card-subtitle">Source Documents</h4>
                    <ul className="ghst-list">
                      {rec.linkedDocuments.map((doc) => (
                        <li key={doc.documentId}>
                          <strong>{doc.title}</strong> ({doc.version}, {doc.lifecycleStatus}){' '}
                          <OfficialExternalLink url={doc.sourceUrl} label="Source" />
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="ghst-subpanel">
                    <h4 className="ghst-card-subtitle">Source-Attributed Audit History (Non-Live)</h4>
                    <ol className="ghst-timeline">
                      {rec.auditHistory.map((evt) => (
                        <li key={evt.eventId}>
                          <strong>{evt.status}</strong> — {evt.timestamp} ({evt.sourceAttribution}): {evt.summary}
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              </details>
            </article>
          ))
        )}

        {paged.totalPages > 1 && (
          <nav className="ghst-pagination" aria-label="Search results pagination">
            <button
              type="button"
              className="ghst-btn ghst-btn--secondary"
              disabled={paged.currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              {copy.prevPage}
            </button>
            <span className="ghst-muted">
              Page {paged.currentPage} of {paged.totalPages}
            </span>
            <button
              type="button"
              className="ghst-btn ghst-btn--secondary"
              disabled={paged.currentPage >= paged.totalPages}
              onClick={() => setPage((p) => Math.min(paged.totalPages, p + 1))}
            >
              {copy.nextPage}
            </button>
          </nav>
        )}
      </section>
    </div>
  );
}

export function DocumentsAndVersionsPanel({ copy }) {
  const [docQuery, setDocQuery] = useState('');
  const [docAId, setDocAId] = useState('doc-mh-sop-v1');
  const [docBId, setDocBId] = useState('doc-mh-sop-v2');

  const filteredDocs = useMemo(() => {
    const q = docQuery.trim().toLowerCase();
    if (!q) return SOURCE_DOCUMENTS;
    return SOURCE_DOCUMENTS.filter((d) =>
      `${d.title} ${d.publisher} ${d.version} ${d.lifecycleStatus} ${d.stateCode}`
        .toLowerCase()
        .includes(q),
    );
  }, [docQuery]);

  const docA = SOURCE_DOCUMENTS.find((d) => d.documentId === docAId) || SOURCE_DOCUMENTS[0];
  const docB = SOURCE_DOCUMENTS.find((d) => d.documentId === docBId) || SOURCE_DOCUMENTS[1];
  const diffRows = useMemo(() => compareDocumentVersions(docA, docB), [docA, docB]);

  return (
    <div className="ghst-stack">
      <section className="ghst-card" aria-labelledby="ghst-compare-heading">
        <h2 id="ghst-compare-heading" className="ghst-section-title">{copy.versionCompareTitle}</h2>
        <p className="ghst-muted">
          Compare an older circular against an updated circular to spot changed timelines, scope, or withdrawn notices.
        </p>
        <div className="ghst-filter-grid">
          <div className="ghst-field">
            <label htmlFor="ghst-doc-a">Version A (baseline)</label>
            <select
              id="ghst-doc-a"
              className="ghst-select"
              value={docAId}
              onChange={(e) => setDocAId(e.target.value)}
            >
              {SOURCE_DOCUMENTS.map((d) => (
                <option key={d.documentId} value={d.documentId}>
                  {d.title} ({d.version} · {d.lifecycleStatus})
                </option>
              ))}
            </select>
          </div>
          <div className="ghst-field">
            <label htmlFor="ghst-doc-b">Version B (comparison)</label>
            <select
              id="ghst-doc-b"
              className="ghst-select"
              value={docBId}
              onChange={(e) => setDocBId(e.target.value)}
            >
              {SOURCE_DOCUMENTS.map((d) => (
                <option key={d.documentId} value={d.documentId}>
                  {d.title} ({d.version} · {d.lifecycleStatus})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="ghst-table-wrap">
          <table className="ghst-table">
            <caption>Side-by-side comparison of selected official notices.</caption>
            <thead>
              <tr>
                <th scope="col">Field</th>
                <th scope="col">Version A ({docA.version})</th>
                <th scope="col">Version B ({docB.version})</th>
                <th scope="col">Changed?</th>
              </tr>
            </thead>
            <tbody>
              {diffRows.map((row) => (
                <tr key={row.key} className={row.changed ? 'ghst-row-changed' : ''}>
                  <th scope="row">{row.label}</th>
                  <td>{row.valueA}</td>
                  <td>{row.valueB}</td>
                  <td>{row.changed ? 'Changed' : 'Same'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="ghst-card" aria-labelledby="ghst-docs-heading">
        <div className="ghst-stack-sm">
          <h2 id="ghst-docs-heading" className="ghst-section-title">{copy.documentsTitle}</h2>
          <div className="ghst-field ghst-field--wide">
            <label htmlFor="ghst-doc-search">Filter source notices & circulars</label>
            <input
              id="ghst-doc-search"
              type="search"
              className="ghst-input"
              value={docQuery}
              onChange={(e) => setDocQuery(e.target.value)}
              placeholder="e.g., withdrawn, Maharashtra, Fire, 2023..."
            />
          </div>

          <div className="ghst-stack-sm">
            {filteredDocs.map((doc) => (
              <article key={doc.documentId} className="ghst-subpanel">
                <div className="ghst-badge-row">
                  <span className={`ghst-badge ghst-badge--${doc.lifecycleStatus}`}>
                    {doc.lifecycleStatus}
                  </span>
                  <span className={`ghst-badge ghst-badge--${doc.dataStatus}`}>
                    {copy.statusLabels[doc.dataStatus] || doc.dataStatus}
                  </span>
                  <span className="ghst-badge ghst-badge--neutral">v{doc.version}</span>
                </div>
                <h3 className="ghst-record-title">{doc.title}</h3>
                <p className="ghst-small ghst-muted">
                  {doc.publisher} · Published: {formatDisplayDate(doc.publicationDate)} · Last Verified: {formatDisplayDate(doc.lastVerifiedDate)}
                </p>
                <p className="ghst-small">{doc.summary}</p>
                {doc.supersededById && (
                  <p className="ghst-small ghst-warn-text">
                    <strong>Superseded by:</strong> {doc.supersededById} — do not rely on this legacy version.
                  </p>
                )}
                {doc.lifecycleStatus === 'withdrawn' && doc.withdrawnReason && (
                  <div className="ghst-alert ghst-alert--danger" role="alert">
                    <strong>Withdrawn Reason:</strong> {doc.withdrawnReason}
                  </div>
                )}
                <OfficialExternalLink url={doc.sourceUrl} label="Open official notice portal" />
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
