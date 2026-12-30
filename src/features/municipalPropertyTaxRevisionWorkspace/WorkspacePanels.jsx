import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  FileWarning,
  Info,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CITIZEN_JOURNEYS,
  EVIDENCE_CHECKLIST_ITEMS,
  INFORMATION_BOUNDARIES,
  PARTICIPATING_DEPARTMENTS,
} from './catalog.js';
import { detectSensitiveData, safeHttpsUrl } from './privacy.js';
import {
  DOCUMENT_STATES,
  FRESHNESS_STATES,
  RECORD_TYPES,
  VERIFICATION_STATES,
} from './schema.js';

const RECORD_TYPE_LABELS = {
  [RECORD_TYPES.ASSESSMENT_REVISION_RULE]: 'Assessment Revision Rule',
  [RECORD_TYPES.OBJECTION_PROCEDURE]: 'Objection Procedure',
  [RECORD_TYPES.NOTICE_TEMPLATE_GUIDE]: 'Notice Guide',
  [RECORD_TYPES.HEARING_TIMELINE]: 'Hearing Timeline',
  [RECORD_TYPES.EXEMPTION_POLICY]: 'Exemption / Rebate Policy',
  [RECORD_TYPES.ESCALATION_CHANNEL]: 'Escalation Channel',
};

function StatusBadge({ tone = 'neutral', children }) {
  return <span className={`mptx-badge mptx-badge--${tone}`}>{children}</span>;
}

function verificationTone(state) {
  if (state === VERIFICATION_STATES.VERIFIED) return 'success';
  if (state === VERIFICATION_STATES.CONFLICTING) return 'danger';
  if (state === VERIFICATION_STATES.STALE) return 'warning';
  if (state === VERIFICATION_STATES.INCOMPLETE) return 'warning';
  return 'info';
}

function documentTone(state) {
  if (state === DOCUMENT_STATES.ACTIVE) return 'success';
  if (state === DOCUMENT_STATES.WITHDRAWN) return 'danger';
  if (state === DOCUMENT_STATES.SUPERSEDED) return 'warning';
  return 'info';
}

export function OverviewPanel({
  language,
  copy,
  authorities,
  summaries,
  onStartJourney,
  onFilterAuthority,
}) {
  const maxVerificationCount = Math.max(1, ...Object.values(summaries.verificationCounts));

  return (
    <div className="mptx-stack">
      <section className="mptx-card" aria-labelledby="mptx-journeys-heading">
        <h2 id="mptx-journeys-heading" className="mptx-card__title">
          {language === 'hi' ? 'प्रमुख नागरिक यात्राएँ' : 'Primary Citizen Journeys'}
        </h2>
        <p className="mptx-muted">
          {language === 'hi'
            ? 'अपनी स्थिति चुनें और सीधे संबंधित अधिकार-क्षेत्र नियम व साक्ष्य सूची पर जाएँ।'
            : 'Pick the journey closest to your situation to jump straight into authority-specific rules and a private evidence checklist.'}
        </p>
        <div className="mptx-grid mptx-grid--2">
          {CITIZEN_JOURNEYS.map((journey) => (
            <article key={journey.id} className="mptx-subcard">
              <h3>{language === 'hi' ? journey.titleHi : journey.title}</h3>
              <p>{journey.summary}</p>
              <ol className="mptx-compact-list">
                {journey.steps.map((step, index) => (
                  <li key={`${journey.id}-${index}`}>{step}</li>
                ))}
              </ol>
              <button
                type="button"
                className="mptx-btn mptx-btn--secondary"
                onClick={() => onStartJourney(journey.id)}
              >
                {language === 'hi' ? 'इस यात्रा से शुरू करें' : 'Start this journey'}
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </article>
          ))}
        </div>
      </section>

      <section className="mptx-card" aria-labelledby="mptx-boundaries-heading">
        <h2 id="mptx-boundaries-heading" className="mptx-card__title">
          {language === 'hi'
            ? 'सिविक हेल्प सेतु की ज़िम्मेदारी सीमाएँ'
            : 'Information Boundaries & Participating Departments'}
        </h2>
        <div className="mptx-grid mptx-grid--2">
          <div className="mptx-boundary-box mptx-boundary-box--allowed">
            <h3>
              <CheckCircle2 size={16} aria-hidden="true" />
              {language === 'hi' ? 'यह कार्यक्षेत्र क्या दिखा सकता है' : 'What Civic Help Setu CAN Show'}
            </h3>
            <ul>
              {INFORMATION_BOUNDARIES.canDisplay.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="mptx-boundary-box mptx-boundary-box--blocked">
            <h3>
              <FileWarning size={16} aria-hidden="true" />
              {language === 'hi' ? 'यह कार्यक्षेत्र क्या नहीं करता' : 'What Civic Help Setu CANNOT Do'}
            </h3>
            <ul>
              {INFORMATION_BOUNDARIES.cannotDo.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mptx-table-wrap">
          <table className="mptx-table">
            <caption>Participating Municipal Departments</caption>
            <thead>
              <tr>
                <th scope="col">Municipality (ULB)</th>
                <th scope="col">Department</th>
                <th scope="col">Official Role</th>
              </tr>
            </thead>
            <tbody>
              {PARTICIPATING_DEPARTMENTS.map((dept) => {
                const auth = authorities.find((a) => a.id === dept.authorityId);
                return (
                  <tr key={dept.id}>
                    <td>{auth ? `${auth.shortName} (${auth.stateName})` : dept.authorityId}</td>
                    <td>{dept.name}</td>
                    <td>{dept.role}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mptx-card" aria-labelledby="mptx-summary-heading">
        <h2 id="mptx-summary-heading" className="mptx-card__title">
          {language === 'hi' ? 'डेटा गुणवत्ता एवं कवरेज सारांश' : 'Accessible Data-Quality & Coverage Summary'}
        </h2>
        <div className="mptx-kpi-grid" role="list" aria-label="Workspace metrics">
          <div className="mptx-kpi" role="listitem">
            <span className="mptx-kpi__value">{summaries.totalRecords}</span>
            <span className="mptx-kpi__label">Catalog Records</span>
          </div>
          <div className="mptx-kpi" role="listitem">
            <span className="mptx-kpi__value">{summaries.totalDocuments}</span>
            <span className="mptx-kpi__label">Source Documents</span>
          </div>
          <div className="mptx-kpi" role="listitem">
            <span className="mptx-kpi__value">{summaries.avgCompleteness}%</span>
            <span className="mptx-kpi__label">Avg. Field Completeness</span>
          </div>
          <div className="mptx-kpi" role="listitem">
            <span className="mptx-kpi__value">{summaries.totalUnavailableFields}</span>
            <span className="mptx-kpi__label">Explicitly Unavailable Fields</span>
          </div>
        </div>

        <div className="mptx-grid mptx-grid--2">
          <div>
            <h3>Verification Status Breakdown</h3>
            <div className="mptx-bars" role="img" aria-label="Bar chart of record counts by verification state">
              {Object.entries(summaries.verificationCounts).map(([state, count]) => (
                <div key={state} className="mptx-bar-row">
                  <div className="mptx-bar-row__meta">
                    <span>{copy.verificationLabels[state] || state}</span>
                    <strong>{count}</strong>
                  </div>
                  <div className="mptx-bar-track" aria-hidden="true">
                    <div
                      className={`mptx-bar-fill mptx-bar-fill--${verificationTone(state)}`}
                      style={{ width: `${Math.round((count / maxVerificationCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3>Authority Readiness (No Cross-Authority Mixing)</h3>
            <div className="mptx-table-wrap">
              <table className="mptx-table">
                <caption className="mptx-sr-only">Record counts per municipal authority</caption>
                <thead>
                  <tr>
                    <th scope="col">Authority</th>
                    <th scope="col">Verified</th>
                    <th scope="col">Needs Care</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {summaries.byAuthority.map((row) => (
                    <tr key={row.authorityId}>
                      <td>{row.shortName}</td>
                      <td>{row.verified}</td>
                      <td>{row.issues}</td>
                      <td>
                        <button
                          type="button"
                          className="mptx-link-btn"
                          onClick={() => onFilterAuthority(row.authorityId)}
                        >
                          View {row.shortName} ({row.total})
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export function RecordIndexPanel({
  copy,
  filters,
  cascadeOptions,
  filteredResult,
  pageResult,
  authoritiesById,
  officesById,
  docsById,
  onFilterChange,
  onClearFilters,
  onPageChange,
  onUseRecord,
  onExportCsv,
}) {
  const selectedAuthority = filters.authorityId !== 'ALL'
    ? authoritiesById.get(filters.authorityId)
    : null;

  return (
    <div className="mptx-stack">
      <section className="mptx-card" aria-labelledby="mptx-index-heading">
        <div className="mptx-section-head">
          <div>
            <h2 id="mptx-index-heading" className="mptx-card__title">
              Searchable Assessment Revision Index
            </h2>
            <p className="mptx-muted">
              Filter strictly by State, District, and Municipality so rules from different authorities are never mixed.
            </p>
          </div>
          <button type="button" className="mptx-btn mptx-btn--secondary" onClick={onExportCsv}>
            <Download size={15} aria-hidden="true" />
            Export Filtered CSV
          </button>
        </div>

        <div className="mptx-filter-grid">
          <label className="mptx-field" htmlFor="mptx-state-filter">
            <span>State</span>
            <select
              id="mptx-state-filter"
              value={filters.stateCode}
              onChange={(event) => onFilterChange({
                stateCode: event.target.value,
                districtCode: 'ALL',
                authorityId: 'ALL',
              })}
            >
              <option value="ALL">All States</option>
              {cascadeOptions.states.map((st) => (
                <option key={st.code} value={st.code}>{st.name}</option>
              ))}
            </select>
          </label>

          <label className="mptx-field" htmlFor="mptx-district-filter">
            <span>District</span>
            <select
              id="mptx-district-filter"
              value={filters.districtCode}
              onChange={(event) => onFilterChange({
                districtCode: event.target.value,
                authorityId: 'ALL',
              })}
            >
              <option value="ALL">All Districts</option>
              {cascadeOptions.districts.map((dist) => (
                <option key={dist.code} value={dist.code}>{dist.name}</option>
              ))}
            </select>
          </label>

          <label className="mptx-field" htmlFor="mptx-authority-filter">
            <span>Municipality / ULB</span>
            <select
              id="mptx-authority-filter"
              value={filters.authorityId}
              onChange={(event) => onFilterChange({ authorityId: event.target.value })}
            >
              <option value="ALL">All Authorities (tagged separately)</option>
              {cascadeOptions.authorities.map((auth) => (
                <option key={auth.id} value={auth.id}>{auth.name}</option>
              ))}
            </select>
          </label>

          <label className="mptx-field" htmlFor="mptx-search-input">
            <span>Search records</span>
            <input
              id="mptx-search-input"
              type="search"
              placeholder="Notice code, conflict, hearing, rebate..."
              value={filters.query}
              onChange={(event) => onFilterChange({ query: event.target.value })}
            />
          </label>

          <label className="mptx-field" htmlFor="mptx-type-filter">
            <span>Record type</span>
            <select
              id="mptx-type-filter"
              value={filters.recordType}
              onChange={(event) => onFilterChange({ recordType: event.target.value })}
            >
              <option value="ALL">All Types</option>
              {Object.entries(RECORD_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>

          <label className="mptx-field" htmlFor="mptx-ver-filter">
            <span>Verification status</span>
            <select
              id="mptx-ver-filter"
              value={filters.verificationState}
              onChange={(event) => onFilterChange({ verificationState: event.target.value })}
            >
              <option value="ALL">All Statuses</option>
              {Object.values(VERIFICATION_STATES).map((value) => (
                <option key={value} value={value}>{copy.verificationLabels[value] || value}</option>
              ))}
            </select>
          </label>

          <label className="mptx-field" htmlFor="mptx-docstate-filter">
            <span>Document state</span>
            <select
              id="mptx-docstate-filter"
              value={filters.documentState}
              onChange={(event) => onFilterChange({ documentState: event.target.value })}
            >
              <option value="ALL">All Document States</option>
              {Object.values(DOCUMENT_STATES).map((value) => (
                <option key={value} value={value}>{copy.documentStateLabels[value] || value}</option>
              ))}
            </select>
          </label>

          <label className="mptx-field" htmlFor="mptx-freshness-filter">
            <span>Freshness</span>
            <select
              id="mptx-freshness-filter"
              value={filters.freshnessState}
              onChange={(event) => onFilterChange({ freshnessState: event.target.value })}
            >
              <option value="ALL">All Freshness States</option>
              {Object.values(FRESHNESS_STATES).map((value) => (
                <option key={value} value={value}>{copy.freshnessLabels[value] || value}</option>
              ))}
            </select>
          </label>

          <label className="mptx-field" htmlFor="mptx-sort-select">
            <span>Sort by</span>
            <select
              id="mptx-sort-select"
              value={filters.sortBy}
              onChange={(event) => onFilterChange({ sortBy: event.target.value })}
            >
              <option value="lastVerifiedDesc">Last Verified (Newest)</option>
              <option value="lastVerifiedAsc">Last Verified (Oldest)</option>
              <option value="publishedDesc">Publication Date (Newest)</option>
              <option value="issuesFirst">Warnings / Conflicts First</option>
              <option value="completenessAsc">Most Incomplete First</option>
              <option value="titleAsc">Title (A–Z)</option>
            </select>
          </label>
        </div>

        <div className="mptx-inline-controls">
          <label className="mptx-checkbox" htmlFor="mptx-incomplete-only">
            <input
              id="mptx-incomplete-only"
              type="checkbox"
              checked={Boolean(filters.incompleteOnly)}
              onChange={(event) => onFilterChange({ incompleteOnly: event.target.checked })}
            />
            <span>Show incomplete / missing-field records only</span>
          </label>
          <button type="button" className="mptx-link-btn" onClick={onClearFilters}>
            Reset all filters
          </button>
        </div>

        {selectedAuthority && (
          <div className="mptx-callout mptx-callout--info" role="status">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>
              <strong>Jurisdiction lock active:</strong> Showing only records from{' '}
              <strong>{selectedAuthority.name}</strong> ({selectedAuthority.districtName}, {selectedAuthority.stateName}).
              {filteredResult.excludedByJurisdiction > 0
                ? ` ${filteredResult.excludedByJurisdiction} record(s) from other authorities were excluded.`
                : ''}
            </span>
          </div>
        )}

        <p className="mptx-result-meta" aria-live="polite">
          Showing {pageResult.items.length} of {filteredResult.totalMatches} matching record(s)
          (Page {pageResult.page} of {pageResult.totalPages}).
        </p>

        {pageResult.items.length === 0 ? (
          <EmptyState
            title="No matching records found"
            message="Try widening your search text, switching municipality filters, or resetting facets. Missing authority records are never invented."
            actionLabel="Clear Filters"
            onAction={onClearFilters}
          />
        ) : (
          <div className="mptx-record-list">
            {pageResult.items.map((record) => {
              const diag = filteredResult.diagnosticsById[record.id];
              const auth = authoritiesById.get(record.authorityId);
              const office = officesById.get(record.officeId);
              const primaryDoc = docsById.get(record.primaryDocumentId);
              const portalHref = safeHttpsUrl(primaryDoc?.sourceUrl || auth?.officialPortalUrl || '');
              const escHref = safeHttpsUrl(diag?.escalationUrl || '');

              return (
                <article key={record.id} className="mptx-record-card">
                  <div className="mptx-record-card__head">
                    <div>
                      <p className="mptx-record-card__meta">
                        <strong>{auth?.shortName || record.authorityId}</strong> · {auth?.districtName}, {auth?.stateName} ·{' '}
                        <code>{record.noticeCode}</code>
                      </p>
                      <h3>{record.title}</h3>
                    </div>
                    <div className="mptx-badge-group">
                      <StatusBadge tone={verificationTone(record.verificationState)}>
                        {copy.verificationLabels[record.verificationState] || record.verificationState}
                      </StatusBadge>
                      <StatusBadge tone={documentTone(diag.primaryDocumentState)}>
                        {copy.documentStateLabels[diag.primaryDocumentState] || diag.primaryDocumentState}
                      </StatusBadge>
                      <StatusBadge tone={diag.freshness.state === FRESHNESS_STATES.FRESH ? 'success' : 'warning'}>
                        {copy.freshnessLabels[diag.freshness.state]}
                        {diag.freshness.ageDays !== null ? ` (${diag.freshness.ageDays}d)` : ''}
                      </StatusBadge>
                    </div>
                  </div>

                  <p>{record.summary}</p>

                  {diag.hasConflict && (
                    <div className="mptx-callout mptx-callout--danger" role="alert">
                      <AlertTriangle size={16} aria-hidden="true" />
                      <span>
                        <strong>Conflicting disclosures detected:</strong> Official notes disagree. Confirm directly with the office before acting.
                      </span>
                    </div>
                  )}

                  {diag.isWithdrawn && (
                    <div className="mptx-callout mptx-callout--danger" role="alert">
                      <AlertTriangle size={16} aria-hidden="true" />
                      <span>
                        <strong>Withdrawn notice:</strong> {primaryDoc?.withdrawnReason || 'No longer active.'}
                      </span>
                    </div>
                  )}

                  {diag.isSuperseded && (
                    <div className="mptx-callout mptx-callout--warning" role="status">
                      <Info size={16} aria-hidden="true" />
                      <span>
                        <strong>Superseded version:</strong> Replaced by newer document{' '}
                        <code>{primaryDoc?.supersededById || 'newer circular'}</code>. Compare versions in the Notices &amp; Timeline tab.
                      </span>
                    </div>
                  )}

                  <dl className="mptx-dl-grid">
                    <div>
                      <dt>Responsible Office</dt>
                      <dd>{office?.departmentName || copy.unavailableLabel}</dd>
                    </div>
                    <div>
                      <dt>Publication Date</dt>
                      <dd>{record.publicationDate || copy.unavailableLabel}</dd>
                    </div>
                    <div>
                      <dt>Last Verified</dt>
                      <dd>{record.lastVerifiedAt || copy.unavailableLabel}</dd>
                    </div>
                    <div>
                      <dt>Fee / Window Disclosure</dt>
                      <dd>{record.objectionFeeDisplay || copy.unavailableLabel}</dd>
                    </div>
                    <div>
                      <dt>Office Phone / Email</dt>
                      <dd>
                        {office?.helplinePhone || office?.helplineEmail
                          ? [office.helplinePhone, office.helplineEmail].filter(Boolean).join(' · ')
                          : copy.unavailableLabel}
                      </dd>
                    </div>
                    <div>
                      <dt>Field Completeness</dt>
                      <dd>{diag.completenessPercent}% ({diag.missingFields.length} unavailable field(s))</dd>
                    </div>
                  </dl>

                  <p className="mptx-escalation-note">
                    <strong>Guidance &amp; Escalation:</strong> {record.escalationGuidance}
                  </p>

                  <div className="mptx-record-card__actions">
                    <button
                      type="button"
                      className="mptx-btn mptx-btn--primary"
                      onClick={() => onUseRecord(record)}
                    >
                      Use in Objection Workspace
                    </button>
                    {portalHref && (
                      <a
                        className="mptx-btn mptx-btn--secondary"
                        href={portalHref}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Official Source
                        <ExternalLink size={14} aria-hidden="true" />
                      </a>
                    )}
                    {escHref && (
                      <a
                        className="mptx-btn mptx-btn--ghost"
                        href={escHref}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Grievance Escalation
                        <ExternalLink size={14} aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {pageResult.totalPages > 1 && (
          <nav className="mptx-pagination" aria-label="Record index pagination">
            <button
              type="button"
              className="mptx-btn mptx-btn--secondary"
              disabled={!pageResult.hasPrev}
              onClick={() => onPageChange(pageResult.page - 1)}
            >
              <ArrowLeft size={15} aria-hidden="true" /> Previous
            </button>
            <span>
              Page {pageResult.page} of {pageResult.totalPages}
            </span>
            <button
              type="button"
              className="mptx-btn mptx-btn--secondary"
              disabled={!pageResult.hasNext}
              onClick={() => onPageChange(pageResult.page + 1)}
            >
              Next <ArrowRight size={15} aria-hidden="true" />
            </button>
          </nav>
        )}
      </section>
    </div>
  );
}

export function ObjectionWorkflowPanel({
  copy,
  draft,
  saveLocallyOptIn,
  lastSavedAt,
  authorities,
  records,
  progress,
  stepErrors,
  packet,
  onUpdateDraft,
  onToggleOptIn,
  onStepChange,
  onNextStep,
  onPrevStep,
  onDownloadTxt,
  onDownloadJson,
  onPrintPacket,
}) {
  const activeStep = draft.activeStep || 0;
  const scopedRecords = draft.authorityId
    ? records.filter((rec) => rec.authorityId === draft.authorityId)
    : [];
  const sensitiveWarnings = [
    ...detectSensitiveData(draft.objectionGrounds || ''),
    ...detectSensitiveData(draft.requestedCorrection || ''),
  ];
  const uniqueWarnings = Array.from(new Set(sensitiveWarnings));

  const toggleEvidence = (id) => {
    const existing = new Set(draft.checkedEvidenceIds || []);
    if (existing.has(id)) existing.delete(id);
    else existing.add(id);
    onUpdateDraft({ checkedEvidenceIds: Array.from(existing) });
  };

  return (
    <div className="mptx-stack">
      <section className="mptx-card" aria-labelledby="mptx-workflow-heading">
        <div className="mptx-section-head">
          <div>
            <h2 id="mptx-workflow-heading" className="mptx-card__title">
              5-Step Citizen Objection Evidence Workspace
            </h2>
            <p className="mptx-muted">
              Draft progress: <strong>{progress.percent}%</strong> ({progress.completedSteps}/{progress.totalCheckableSteps} required steps complete).
              {lastSavedAt ? ` Last saved locally: ${lastSavedAt}` : ' Currently kept in memory only.'}
            </p>
          </div>
          <label className="mptx-checkbox" htmlFor="mptx-optin-save">
            <input
              id="mptx-optin-save"
              type="checkbox"
              checked={saveLocallyOptIn}
              onChange={(event) => onToggleOptIn(event.target.checked)}
            />
            <span>Save redacted draft locally (opt-in)</span>
          </label>
        </div>

        <div
          className="mptx-progress-track"
          role="progressbar"
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Objection workspace progress"
        >
          <div className="mptx-progress-fill" style={{ width: `${progress.percent}%` }} />
        </div>

        <ol className="mptx-stepper" aria-label="Workflow steps">
          {copy.workflowSteps.map((label, idx) => (
            <li key={label}>
              <button
                type="button"
                className={`mptx-step-btn${activeStep === idx ? ' is-active' : ''}${idx <= draft.lastCompletedStep ? ' is-done' : ''}`}
                aria-current={activeStep === idx ? 'step' : undefined}
                onClick={() => onStepChange(idx)}
              >
                {label}
              </button>
            </li>
          ))}
        </ol>

        {stepErrors.length > 0 && (
          <div className="mptx-callout mptx-callout--danger" role="alert">
            <AlertTriangle size={16} aria-hidden="true" />
            <div>
              <strong>Please review before continuing:</strong>
              <ul>
                {stepErrors.map((err) => <li key={err}>{err}</li>)}
              </ul>
            </div>
          </div>
        )}

        {activeStep === 0 && (
          <div className="mptx-step-body">
            <div className="mptx-grid mptx-grid--2">
              <label className="mptx-field" htmlFor="mptx-wf-authority">
                <span>Municipal Authority (required)</span>
                <select
                  id="mptx-wf-authority"
                  value={draft.authorityId}
                  onChange={(event) => onUpdateDraft({
                    authorityId: event.target.value,
                    selectedRecordId: '',
                  })}
                >
                  <option value="">-- Select Municipality --</option>
                  {authorities.map((auth) => (
                    <option key={auth.id} value={auth.id}>
                      {auth.name} ({auth.stateName})
                    </option>
                  ))}
                </select>
              </label>

              <label className="mptx-field" htmlFor="mptx-wf-journey">
                <span>Primary Citizen Journey</span>
                <select
                  id="mptx-wf-journey"
                  value={draft.journeyId}
                  onChange={(event) => onUpdateDraft({ journeyId: event.target.value })}
                >
                  {CITIZEN_JOURNEYS.map((j) => (
                    <option key={j.id} value={j.id}>{j.title}</option>
                  ))}
                </select>
              </label>
            </div>

            <label className="mptx-checkbox" htmlFor="mptx-wf-rep">
              <input
                id="mptx-wf-rep"
                type="checkbox"
                checked={Boolean(draft.representativeMode)}
                onChange={(event) => onUpdateDraft({ representativeMode: event.target.checked })}
              />
              <span>Preparing on behalf of an owner as an authorised representative</span>
            </label>

            <label className="mptx-checkbox mptx-checkbox--boxed" htmlFor="mptx-wf-ack">
              <input
                id="mptx-wf-ack"
                type="checkbox"
                checked={Boolean(draft.boundaryAcknowledged)}
                onChange={(event) => onUpdateDraft({ boundaryAcknowledged: event.target.checked })}
              />
              <span>
                I understand Civic Help Setu does NOT submit objections, verify records, or replace the official municipal authority.
              </span>
            </label>
          </div>
        )}

        {activeStep === 1 && (
          <div className="mptx-step-body">
            <label className="mptx-field" htmlFor="mptx-wf-record">
              <span>Link a published notice/procedure record (scoped to selected municipality)</span>
              <select
                id="mptx-wf-record"
                value={draft.selectedRecordId}
                disabled={Boolean(draft.noticeUnavailable) || !draft.authorityId}
                onChange={(event) => onUpdateDraft({ selectedRecordId: event.target.value })}
              >
                <option value="">-- Choose a record --</option>
                {scopedRecords.map((rec) => (
                  <option key={rec.id} value={rec.id}>
                    {rec.noticeCode} — {rec.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="mptx-checkbox" htmlFor="mptx-wf-unavail">
              <input
                id="mptx-wf-unavail"
                type="checkbox"
                checked={Boolean(draft.noticeUnavailable)}
                onChange={(event) => onUpdateDraft({
                  noticeUnavailable: event.target.checked,
                  selectedRecordId: event.target.checked ? '' : draft.selectedRecordId,
                })}
              />
              <span>Notice or official circular unavailable / awaiting verification</span>
            </label>

            <div className="mptx-grid mptx-grid--3">
              <label className="mptx-field" htmlFor="mptx-wf-cat">
                <span>Notice category</span>
                <select
                  id="mptx-wf-cat"
                  value={draft.noticeCategory}
                  onChange={(event) => onUpdateDraft({ noticeCategory: event.target.value })}
                >
                  <option value="general_revision">General Revision Notice</option>
                  <option value="reassessment_demand">Reassessment / Arrears Notice</option>
                  <option value="usage_change">Usage Category Change</option>
                  <option value="exemption_removal">Exemption / Rebate Removal</option>
                </select>
              </label>

              <label className="mptx-field" htmlFor="mptx-wf-date">
                <span>Notice issue date (optional)</span>
                <input
                  id="mptx-wf-date"
                  type="date"
                  value={draft.noticeIssueDate}
                  onChange={(event) => onUpdateDraft({ noticeIssueDate: event.target.value })}
                />
              </label>

              <label className="mptx-field" htmlFor="mptx-wf-fy">
                <span>Assessment period</span>
                <input
                  id="mptx-wf-fy"
                  type="text"
                  maxLength={20}
                  value={draft.assessmentPeriod}
                  onChange={(event) => onUpdateDraft({ assessmentPeriod: event.target.value })}
                />
              </label>
            </div>
          </div>
        )}

        {activeStep === 2 && (
          <div className="mptx-step-body">
            <p className="mptx-muted">
              Tick the document categories you plan to carry to the official municipal desk. Do not upload private scans here.
            </p>
            <div className="mptx-checklist">
              {EVIDENCE_CHECKLIST_ITEMS.map((item) => (
                <label key={item.id} className="mptx-checklist-item" htmlFor={`mptx-ev-${item.id}`}>
                  <input
                    id={`mptx-ev-${item.id}`}
                    type="checkbox"
                    checked={(draft.checkedEvidenceIds || []).includes(item.id)}
                    onChange={() => toggleEvidence(item.id)}
                  />
                  <span>
                    <strong>
                      {item.category}
                      {item.required ? ' (Required)' : ' (Optional)'}:
                    </strong>{' '}
                    {item.label}
                    <small>{item.note}</small>
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}

        {activeStep === 3 && (
          <div className="mptx-step-body">
            {uniqueWarnings.length > 0 && (
              <div className="mptx-callout mptx-callout--warning" role="alert">
                <AlertTriangle size={16} aria-hidden="true" />
                <span>
                  <strong>Privacy guard active:</strong> Possible sensitive data detected ({uniqueWarnings.join(', ')}).
                  It will be automatically redacted before local saving or export.
                </span>
              </div>
            )}

            <label className="mptx-field" htmlFor="mptx-wf-grounds">
              <span>Plain-language objection grounds (no Aadhaar, PAN, phone, UPI, or PID/UPIC)</span>
              <textarea
                id="mptx-wf-grounds"
                rows={5}
                value={draft.objectionGrounds}
                placeholder="Example: Revision notice lists the property as commercial, whereas the floor continues to be residential self-occupied."
                onChange={(event) => onUpdateDraft({ objectionGrounds: event.target.value })}
              />
            </label>

            <label className="mptx-field" htmlFor="mptx-wf-correction">
              <span>Requested correction (optional)</span>
              <textarea
                id="mptx-wf-correction"
                rows={3}
                value={draft.requestedCorrection}
                placeholder="Example: Review occupancy classification and confirm the applicable notice circular in writing."
                onChange={(event) => onUpdateDraft({ requestedCorrection: event.target.value })}
              />
            </label>
          </div>
        )}

        {activeStep === 4 && (
          <div className="mptx-step-body">
            <div className="mptx-callout mptx-callout--info" role="note">
              <Info size={16} aria-hidden="true" />
              <span>{packet.disclaimer}</span>
            </div>

            <div className="mptx-preview-box" aria-label="Redacted objection evidence packet preview">
              <h3>Citizen Evidence Packet Summary (Redacted)</h3>
              <dl className="mptx-dl-grid">
                <div>
                  <dt>Authority</dt>
                  <dd>{packet.authority ? `${packet.authority.name} (${packet.authority.stateName})` : 'Not selected'}</dd>
                </div>
                <div>
                  <dt>Responsible Office</dt>
                  <dd>{packet.office?.departmentName || copy.unavailableLabel}</dd>
                </div>
                <div>
                  <dt>Linked Notice</dt>
                  <dd>{packet.linkedNotice.noticeCode} — {packet.linkedNotice.title}</dd>
                </div>
                <div>
                  <dt>Evidence Checked</dt>
                  <dd>{packet.checkedEvidence.length} item(s)</dd>
                </div>
              </dl>
              <p><strong>Redacted Grounds:</strong> {packet.objectionGroundsRedacted || '(none)'}</p>
              <p><strong>Requested Correction:</strong> {packet.requestedCorrectionRedacted}</p>
              {packet.privacyRedactionApplied && (
                <p className="mptx-muted">
                  Sensitive pattern(s) redacted automatically: {packet.sensitiveWarningsDetected.join(', ')}.
                </p>
              )}
            </div>

            <div className="mptx-action-row">
              <button type="button" className="mptx-btn mptx-btn--primary" onClick={onDownloadTxt}>
                <Download size={15} aria-hidden="true" /> Download .txt Brief
              </button>
              <button type="button" className="mptx-btn mptx-btn--secondary" onClick={onDownloadJson}>
                <Download size={15} aria-hidden="true" /> Download .json Packet
              </button>
              <button type="button" className="mptx-btn mptx-btn--secondary" onClick={onPrintPacket}>
                <Printer size={15} aria-hidden="true" /> Print Redacted Brief
              </button>
            </div>
          </div>
        )}

        <div className="mptx-step-nav">
          <button
            type="button"
            className="mptx-btn mptx-btn--secondary"
            disabled={activeStep === 0}
            onClick={onPrevStep}
          >
            <ArrowLeft size={15} aria-hidden="true" /> Previous Step
          </button>
          {activeStep < 4 && (
            <button type="button" className="mptx-btn mptx-btn--primary" onClick={onNextStep}>
              Save &amp; Continue <ArrowRight size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
