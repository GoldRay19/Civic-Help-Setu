import { useMemo, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StaleDataNotice from '../../components/common/StaleDataNotice.jsx';
import {
  ACCOMMODATION_LABELS,
  CITIZEN_JOURNEYS,
  ESCALATION_PATHWAYS,
  PARTICIPATING_DEPARTMENTS,
  PLAIN_LANGUAGE_GLOSSARY,
  RESPONSIBLE_BOUNDARIES,
  STATUTORY_FRAMEWORKS,
  TRACKER_META,
  UNIVERSITY_AUTHORITIES,
} from './catalog.js';
import {
  ROLE_PERMISSIONS,
  applyReviewDecision,
  buildSummaryMetrics,
  compareNoticeVersions,
  detectDuplicateSubmission,
  enrichRecord,
  submitPublicNoticeUpdate,
} from './engine.js';
import { isAllowedOfficialHttpsUrl } from './privacy.js';
import {
  ACCOMMODATION_CATEGORIES,
  AUTHORITY_TYPES,
  COMPLIANCE_STATUSES,
  REVIEW_DECISIONS,
  USER_ROLES,
} from './schema.js';
import {
  COMPLIANCE_STATUS_LABELS,
  FRESHNESS_LABELS,
  NOTICE_STATE_LABELS,
} from './translations.js';

function SafeExternalLink({ url, label }) {
  if (!isAllowedOfficialHttpsUrl(url)) {
    return <span className="pudat-badge pudat-badge--neutral">Official link unavailable</span>;
  }
  return (
    <a
      className="pudat-link"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {label}
    </a>
  );
}

function Badge({ tone = 'neutral', children }) {
  return <span className={`pudat-badge pudat-badge--${tone}`}>{children}</span>;
}

export function ComplianceDirectoryPanel({
  language,
  filters,
  options,
  queryResult,
  loadState,
  retryCount,
  onSimulateLoadError,
  onRetryLoad,
  onFilterChange,
  onResetFilters,
  onSelectForWorkflow,
  onInspectProvenance,
}) {
  const isHi = language === 'hi';

  const handleStateChange = (nextState) => {
    onFilterChange({
      state: nextState,
      district: 'all',
      municipality: 'all',
      authorityId: 'all',
      page: 1,
    });
  };

  const handleDistrictChange = (nextDistrict) => {
    onFilterChange({
      district: nextDistrict,
      municipality: 'all',
      authorityId: 'all',
      page: 1,
    });
  };

  const handleMunicipalityChange = (nextMunicipality) => {
    onFilterChange({
      municipality: nextMunicipality,
      authorityId: 'all',
      page: 1,
    });
  };

  return (
    <section aria-labelledby="pudat-dir-heading">
      <div className="pudat-card">
        <div className="pudat-actions" style={{ justifyContent: 'space-between', marginTop: 0, marginBottom: '0.75rem' }}>
          <h2 id="pudat-dir-heading" style={{ margin: 0 }}>
            {isHi ? 'विश्वविद्यालय अनुपालन खोज सूचकांक' : 'Searchable University Compliance Index'}
          </h2>
          <button
            type="button"
            className="pudat-btn pudat-no-print"
            onClick={onSimulateLoadError}
          >
            Test Error & Retry State
          </button>
        </div>

        <div className="pudat-grid">
          <div className="pudat-field">
            <label htmlFor="pudat-search">Search notices, offices, or accommodations</label>
            <input
              id="pudat-search"
              type="search"
              value={filters.query}
              onChange={(e) => onFilterChange({ query: e.target.value, page: 1 })}
              placeholder="e.g., scribe, Pune, SAMPLE/COE, lab..."
            />
          </div>

          <div className="pudat-field">
            <label htmlFor="pudat-state">State / UT</label>
            <select
              id="pudat-state"
              value={filters.state}
              onChange={(e) => handleStateChange(e.target.value)}
            >
              <option value="all">All states / UTs</option>
              {options.states.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          <div className="pudat-field">
            <label htmlFor="pudat-district">District</label>
            <select
              id="pudat-district"
              value={filters.district}
              onChange={(e) => handleDistrictChange(e.target.value)}
            >
              <option value="all">All districts</option>
              {options.districts.map((dist) => (
                <option key={dist} value={dist}>{dist}</option>
              ))}
            </select>
          </div>

          <div className="pudat-field">
            <label htmlFor="pudat-municipality">Municipality / City</label>
            <select
              id="pudat-municipality"
              value={filters.municipality}
              onChange={(e) => handleMunicipalityChange(e.target.value)}
            >
              <option value="all">All municipalities</option>
              {options.municipalities.map((muni) => (
                <option key={muni} value={muni}>{muni}</option>
              ))}
            </select>
          </div>

          <div className="pudat-field">
            <label htmlFor="pudat-authority">Governing Authority (isolated)</label>
            <select
              id="pudat-authority"
              value={filters.authorityId}
              onChange={(e) => onFilterChange({ authorityId: e.target.value, page: 1 })}
            >
              <option value="all">Show grouped separately by authority</option>
              {options.authorities.map((auth) => (
                <option key={auth.id} value={auth.id}>{auth.label}</option>
              ))}
            </select>
          </div>

          <div className="pudat-field">
            <label htmlFor="pudat-authority-type">Authority Type</label>
            <select
              id="pudat-authority-type"
              value={filters.authorityType}
              onChange={(e) => onFilterChange({ authorityType: e.target.value, page: 1 })}
            >
              <option value="all">All authority types</option>
              {AUTHORITY_TYPES.map((t) => (
                <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>

          <div className="pudat-field">
            <label htmlFor="pudat-compliance-status">Compliance Status</label>
            <select
              id="pudat-compliance-status"
              value={filters.complianceStatus}
              onChange={(e) => onFilterChange({ complianceStatus: e.target.value, page: 1 })}
            >
              <option value="all">All statuses</option>
              {COMPLIANCE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {COMPLIANCE_STATUS_LABELS[st]?.label || st}
                </option>
              ))}
            </select>
          </div>

          <div className="pudat-field">
            <label htmlFor="pudat-freshness">Verification Freshness</label>
            <select
              id="pudat-freshness"
              value={filters.freshness}
              onChange={(e) => onFilterChange({ freshness: e.target.value, page: 1 })}
            >
              <option value="all">All freshness levels</option>
              {Object.entries(FRESHNESS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{isHi ? v.hiLabel : v.label}</option>
              ))}
            </select>
          </div>

          <div className="pudat-field">
            <label htmlFor="pudat-accommodation">Accommodation Facet</label>
            <select
              id="pudat-accommodation"
              value={filters.accommodation}
              onChange={(e) => onFilterChange({ accommodation: e.target.value, page: 1 })}
            >
              <option value="all">All accommodations</option>
              {ACCOMMODATION_CATEGORIES.map((id) => (
                <option key={id} value={id}>{ACCOMMODATION_LABELS[id]}</option>
              ))}
            </select>
          </div>

          <div className="pudat-field">
            <label htmlFor="pudat-sort">Sort Results</label>
            <select
              id="pudat-sort"
              value={filters.sortBy}
              onChange={(e) => onFilterChange({ sortBy: e.target.value, page: 1 })}
            >
              <option value="name_asc">University name (A–Z)</option>
              <option value="verified_desc">Most recently verified first</option>
              <option value="lead_time_asc">Shortest published lead time</option>
              <option value="completeness_desc">Highest record completeness</option>
            </select>
          </div>
        </div>

        <div className="pudat-actions" style={{ alignItems: 'center' }}>
          <label className="pudat-checkbox-row" style={{ flex: '1 1 260px' }}>
            <input
              type="checkbox"
              checked={Boolean(filters.incompleteOnly)}
              onChange={(e) => onFilterChange({ incompleteOnly: e.target.checked, page: 1 })}
            />
            <span>Show incomplete / missing-field records only</span>
          </label>
          <button type="button" className="pudat-btn" onClick={onResetFilters}>
            Reset All Filters
          </button>
        </div>
      </div>

      {queryResult.mixesAuthorities && (
        <div className="pudat-banner pudat-banner--warning" role="note">
          <h2>Jurisdiction Isolation Active ({queryResult.distinctAuthorityCount} distinct authorities)</h2>
          <p>
            Results span separate university authorities. Each card explicitly names its governing
            authority and oversight body so rules are never blended across jurisdictions. Filter by
            one Governing Authority above to lock your view.
          </p>
        </div>
      )}

      {loadState === 'loading' && (
        <LoadingState
          title="Refreshing compliance index"
          message="Applying jurisdiction isolation and freshness checks locally..."
        />
      )}

      {loadState === 'error' && (
        <ErrorState
          title="Index refresh failed"
          errorCode="DEPENDENCY_UNAVAILABLE"
          message="Simulated transient fetch failure. Your selected filters are preserved — retry safely."
          retryCount={retryCount}
          maxRetries={3}
          onRetry={onRetryLoad}
          fallbackContent={(
            <p style={{ marginTop: '0.5rem', fontSize: '0.88rem' }}>
              National RPwD/DEPwD statutory guidance remains accessible in the Plain-Language &amp; Help tab.
            </p>
          )}
        />
      )}

      {loadState === 'ready' && queryResult.total === 0 && (
        <EmptyState
          title="No matching university records"
          message="Try broadening your district, municipality, authority, or accommodation filter. Missing coverage does not mean a university is exempt from the RPwD Act, 2016."
          provenanceNote="National baseline guidelines (RPwD Act & DEPwD 2018) still apply to covered public institutions."
          actionLabel="Clear Filters"
          onAction={onResetFilters}
        />
      )}

      {loadState === 'ready' && queryResult.total > 0 && (
        <>
          <StaleDataNotice
            records={queryResult.allMatches}
            dataVersion={TRACKER_META.datasetVersion}
          />

          <p aria-live="polite" style={{ margin: '0.75rem 0', fontSize: '0.9rem' }}>
            Showing {queryResult.items.length} of {queryResult.total} matching record(s) — Page{' '}
            {queryResult.page} of {queryResult.totalPages}.
          </p>

          {queryResult.items.map((rec) => {
            const freshInfo = FRESHNESS_LABELS[rec.freshness.status] || FRESHNESS_LABELS.unverified;
            const statusInfo = COMPLIANCE_STATUS_LABELS[rec.complianceStatus] || {
              label: rec.complianceStatus,
              tone: 'neutral',
            };
            return (
              <article
                key={rec.id}
                className="pudat-card"
                data-testid={`compliance-card-${rec.id}`}
                aria-labelledby={`rec-title-${rec.id}`}
              >
                <div className="pudat-badges">
                  <Badge tone="neutral">{rec.dataOrigin === 'official_framework' ? 'Official Framework' : 'Illustrative Sample'}</Badge>
                  <Badge tone={statusInfo.tone}>{statusInfo.label}</Badge>
                  <Badge tone={freshInfo.tone}>
                    {isHi ? freshInfo.hiLabel : freshInfo.label}
                    {rec.freshness.ageDays !== null ? ` · ${rec.freshness.ageDays}d` : ''}
                  </Badge>
                  <Badge tone={rec.completeness.isIncomplete ? 'warning' : 'success'}>
                    Completeness: {rec.completeness.percent}% ({rec.completeness.present}/{rec.completeness.total})
                  </Badge>
                  {rec.hasSupersededOrWithdrawn && (
                    <Badge tone="warning">Has Superseded / Withdrawn Notice</Badge>
                  )}
                </div>

                <h3 id={`rec-title-${rec.id}`} style={{ marginBottom: '0.25rem' }}>
                  {rec.universityName}
                </h3>
                <p style={{ margin: '0 0 0.5rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                  <strong>Authority:</strong> {rec.authorityLabel} ·{' '}
                  <strong>Location:</strong> {rec.location.municipality}, {rec.location.district}, {rec.location.state}
                </p>

                {rec.hasConflict && (
                  <div className="pudat-banner pudat-banner--danger" role="alert">
                    <h2>Conflicting Notice Warning</h2>
                    <p>{rec.conflictSummary}</p>
                  </div>
                )}

                {rec.hasUnverifiedGuidance && (
                  <div className="pudat-banner pudat-banner--warning" role="status">
                    <h2>Guidance Awaiting Verification</h2>
                    <p>
                      No verified active university circular is available. Refer to national DEPwD
                      2018 guidelines and request written confirmation from the Registrar / Controller
                      of Examinations.
                    </p>
                  </div>
                )}

                <dl className="pudat-meta-list">
                  <div>
                    <dt>Published Date</dt>
                    <dd>{rec.publishedAt || 'Unavailable (not published)'}</dd>
                  </div>
                  <div>
                    <dt>Last Verified</dt>
                    <dd>{rec.lastVerifiedAt ? rec.lastVerifiedAt.slice(0, 10) : 'Unverified / No date'}</dd>
                  </div>
                  <div>
                    <dt>Advance Request Window</dt>
                    <dd>
                      {rec.requestLeadTimeDays !== null
                        ? `${rec.requestLeadTimeDays} days before exam`
                        : 'Unavailable (not published)'}
                    </dd>
                  </div>
                  <div>
                    <dt>Compensatory Time</dt>
                    <dd>
                      {rec.compensatoryMinutesPerHour !== null
                        ? `${rec.compensatoryMinutesPerHour} min / hour`
                        : 'Unavailable (DEPwD baseline: 20 min/hr)'}
                    </dd>
                  </div>
                  <div>
                    <dt>Written Decision SLA</dt>
                    <dd>
                      {rec.grievanceSlaDays !== null
                        ? `${rec.grievanceSlaDays} working days`
                        : 'Unavailable (not published)'}
                    </dd>
                  </div>
                  <div>
                    <dt>Oversight Body</dt>
                    <dd>{rec.oversightBody}</dd>
                  </div>
                </dl>

                {rec.unavailableFields?.length > 0 && (
                  <p style={{ fontSize: '0.85rem', margin: '0.5rem 0' }}>
                    <strong>Unavailable / unpublished fields:</strong> {rec.unavailableFields.join('; ')}
                  </p>
                )}

                <p style={{ fontSize: '0.86rem', margin: '0.5rem 0' }}>
                  <strong>Responsible Office:</strong> {rec.responsibleOffices[0]?.officeName} —{' '}
                  {rec.responsibleOffices[0]?.role}{' '}
                  <SafeExternalLink
                    url={rec.responsibleOffices[0]?.portalUrl}
                    label="Official Reference Portal"
                  />
                </p>

                <div className="pudat-actions pudat-no-print">
                  <button
                    type="button"
                    className="pudat-btn pudat-btn--primary"
                    onClick={() => onSelectForWorkflow(rec.id)}
                  >
                    Use in Guided Preparation
                  </button>
                  <button
                    type="button"
                    className="pudat-btn"
                    onClick={() => onInspectProvenance(rec.id)}
                  >
                    Compare Notice Versions &amp; Audit Log
                  </button>
                </div>
              </article>
            );
          })}

          <nav className="pudat-pagination" aria-label="Compliance index pagination">
            <button
              type="button"
              className="pudat-btn"
              disabled={queryResult.page <= 1}
              onClick={() => onFilterChange({ page: queryResult.page - 1 })}
            >
              Previous Page
            </button>
            <span>
              Page {queryResult.page} of {queryResult.totalPages}
            </span>
            <button
              type="button"
              className="pudat-btn"
              disabled={queryResult.page >= queryResult.totalPages}
              onClick={() => onFilterChange({ page: queryResult.page + 1 })}
            >
              Next Page
            </button>
          </nav>
        </>
      )}
    </section>
  );
}

export function ProvenanceAuditPanel({
  records,
  selectedRecordId,
  onSelectRecord,
  extraAuditEvents,
}) {
  const activeRecord = useMemo(() => {
    const found = records.find((r) => r.id === selectedRecordId) || records[0];
    return found ? enrichRecord(found) : null;
  }, [records, selectedRecordId]);

  const docs = useMemo(() => activeRecord?.sourceDocuments || [], [activeRecord]);
  const [olderId, setOlderId] = useState('');
  const [newerId, setNewerId] = useState('');

  const resolvedOlder = docs.find((d) => d.id === olderId) || docs[docs.length - 1] || null;
  const resolvedNewer = docs.find((d) => d.id === newerId) || docs[0] || null;
  const comparison =
    docs.length >= 2 && resolvedOlder && resolvedNewer && resolvedOlder.id !== resolvedNewer.id
      ? compareNoticeVersions(resolvedOlder, resolvedNewer)
      : null;

  const combinedHistory = useMemo(() => {
    const base = activeRecord?.auditHistory || [];
    return [...extraAuditEvents, ...base].sort(
      (a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
    );
  }, [activeRecord, extraAuditEvents]);

  return (
    <section aria-labelledby="pudat-prov-heading">
      <div className="pudat-card">
        <h2 id="pudat-prov-heading">Document Provenance, Version Comparison &amp; Auditable History</h2>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
          Status changes are stored as an append-only history with source attribution and ISO
          timestamps. Civic Help Setu does not fabricate live government ERP status.
        </p>

        <div className="pudat-field" style={{ maxWidth: 480, marginBottom: '1rem' }}>
          <label htmlFor="pudat-prov-record">Select university record</label>
          <select
            id="pudat-prov-record"
            value={activeRecord?.id || ''}
            onChange={(e) => {
              onSelectRecord(e.target.value);
              setOlderId('');
              setNewerId('');
            }}
          >
            {records.map((r) => (
              <option key={r.id} value={r.id}>
                {r.universityName} ({r.sourceDocuments?.length || 0} notice version(s))
              </option>
            ))}
          </select>
        </div>

        <div className="pudat-grid--2">
          {docs.map((doc) => {
            const stateMeta = NOTICE_STATE_LABELS[doc.state] || { label: doc.state, tone: 'neutral' };
            return (
              <article key={doc.id} className="pudat-card" style={{ marginBottom: 0 }}>
                <div className="pudat-badges">
                  <Badge tone={stateMeta.tone}>{stateMeta.label}</Badge>
                  <Badge tone="neutral">v{doc.version}</Badge>
                </div>
                <h3>{doc.title}</h3>
                <p style={{ fontSize: '0.86rem' }}>
                  <strong>Ref:</strong> {doc.referenceCode} ·{' '}
                  <strong>Published:</strong> {doc.publishedAt || 'Unavailable'} ·{' '}
                  <strong>Verified:</strong> {doc.lastVerifiedAt ? doc.lastVerifiedAt.slice(0, 10) : 'Unverified'}
                </p>
                <p style={{ fontSize: '0.88rem' }}>{doc.summary}</p>
                {doc.withdrawnReason && (
                  <div className="pudat-banner pudat-banner--danger" role="alert">
                    <h2>Withdrawal Reason</h2>
                    <p>{doc.withdrawnReason}</p>
                  </div>
                )}
                <SafeExternalLink url={doc.url} label="Inspect Official Source Portal" />
              </article>
            );
          })}
        </div>
      </div>

      <div className="pudat-card">
        <h3>Notice Version Comparison</h3>
        {docs.length < 2 ? (
          <p style={{ fontSize: '0.9rem' }}>
            Only one notice version is recorded for this university. Version diff becomes active
            when a prior superseded or withdrawn version is present (try North Delhi Central or
            Bengaluru Technical sample records).
          </p>
        ) : (
          <>
            <div className="pudat-grid" style={{ marginBottom: '0.75rem' }}>
              <div className="pudat-field">
                <label htmlFor="pudat-diff-older">Older / Baseline Version</label>
                <select
                  id="pudat-diff-older"
                  value={resolvedOlder?.id || ''}
                  onChange={(e) => setOlderId(e.target.value)}
                >
                  {docs.map((d) => (
                    <option key={d.id} value={d.id}>
                      v{d.version} — {d.referenceCode} ({d.state})
                    </option>
                  ))}
                </select>
              </div>
              <div className="pudat-field">
                <label htmlFor="pudat-diff-newer">Newer / Compared Version</label>
                <select
                  id="pudat-diff-newer"
                  value={resolvedNewer?.id || ''}
                  onChange={(e) => setNewerId(e.target.value)}
                >
                  {docs.map((d) => (
                    <option key={d.id} value={d.id}>
                      v{d.version} — {d.referenceCode} ({d.state})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {comparison?.canCompare ? (
              <div className="pudat-table-wrap">
                <p style={{ fontSize: '0.88rem' }}>
                  Comparing <strong>{comparison.olderRef}</strong> ({comparison.olderState}) →{' '}
                  <strong>{comparison.newerRef}</strong> ({comparison.newerState}) —{' '}
                  <strong>{comparison.changedCount} changed clause(s)</strong>.
                </p>
                <table className="pudat-table">
                  <caption>Field-by-field comparison between selected notice versions</caption>
                  <thead>
                    <tr>
                      <th scope="col">Clause</th>
                      <th scope="col">Older Version</th>
                      <th scope="col">Newer Version</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparison.diffs.map((row) => (
                      <tr key={row.field} className={row.changed ? 'pudat-diff-changed' : ''}>
                        <th scope="row">{row.label}</th>
                        <td>{row.before}</td>
                        <td>{row.after}</td>
                        <td>{row.changed ? 'Changed' : 'Unchanged'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>Select two different versions to view field-level changes.</p>
            )}
          </>
        )}
      </div>

      <div className="pudat-card">
        <h3>Auditable Event History (Source-Attributed Log)</h3>
        <ul className="pudat-timeline">
          {combinedHistory.map((evt) => (
            <li key={evt.id}>
              <strong>{evt.type.replace(/_/g, ' ')}</strong> ·{' '}
              <span>{evt.occurredAt}</span> ·{' '}
              <span>Role: {evt.actorRole}</span>
              <p style={{ margin: '0.25rem 0 0', fontSize: '0.88rem' }}>{evt.note}</p>
              <small style={{ color: 'var(--text-tertiary)' }}>
                Source attribution: {evt.sourceAttribution}
              </small>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function AccessibleBarChart({ title, series, caption, testId }) {
  const maxVal = Math.max(1, ...series.map((s) => s.count));
  const toneColors = {
    ok: '#10b981',
    warn: '#f59e0b',
    bad: '#ef4444',
    muted: '#94a3b8',
  };
  const summaryText = series.map((s) => `${s.label}: ${s.count}`).join(', ');

  return (
    <figure className="pudat-card" data-testid={testId}>
      <figcaption style={{ fontWeight: 700, marginBottom: '0.75rem' }}>{title}</figcaption>
      <svg
        className="pudat-chart-svg"
        viewBox={`0 0 560 ${series.length * 46 + 16}`}
        role="img"
        aria-label={`${title}. ${summaryText}`}
      >
        <title>{title}</title>
        <desc>{caption}</desc>
        {series.map((item, idx) => {
          const y = idx * 46 + 10;
          const barWidth = Math.round((item.count / maxVal) * 280);
          return (
            <g key={item.key} transform={`translate(0, ${y})`}>
              <text x="0" y="21" fill="currentColor" fontSize="13" fontWeight="600">
                {item.label}
              </text>
              <rect
                x="210"
                y="6"
                width="280"
                height="22"
                rx="6"
                fill="rgba(148, 163, 184, 0.2)"
              />
              <rect
                x="210"
                y="6"
                width={barWidth}
                height="22"
                rx="6"
                fill={toneColors[item.tone] || '#38bdf8'}
              />
              <text x="502" y="21" fill="currentColor" fontSize="13" fontWeight="700">
                {item.count}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="pudat-table-wrap" style={{ marginTop: '0.75rem' }}>
        <table className="pudat-table">
          <caption>{caption} (screen-reader data table)</caption>
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col">Record Count</th>
            </tr>
          </thead>
          <tbody>
            {series.map((row) => (
              <tr key={row.key}>
                <th scope="row">{row.label}</th>
                <td>{row.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

export function VisualSummaryPanel({ records, onPrint, onDownloadTxt }) {
  const metrics = useMemo(() => buildSummaryMetrics(records), [records]);

  return (
    <section aria-labelledby="pudat-summary-heading">
      <div className="pudat-card">
        <div className="pudat-actions" style={{ justifyContent: 'space-between', marginTop: 0 }}>
          <h2 id="pudat-summary-heading" style={{ margin: 0 }}>
            Accessible Visual Summary (Illustrative Dataset)
          </h2>
          <div className="pudat-actions pudat-no-print" style={{ marginTop: 0 }}>
            <button type="button" className="pudat-btn" onClick={onPrint}>
              Print-Friendly View
            </button>
            <button type="button" className="pudat-btn pudat-btn--primary" onClick={onDownloadTxt}>
              Download Summary (.txt)
            </button>
          </div>
        </div>
        <dl className="pudat-meta-list" style={{ marginTop: '1rem' }}>
          <div>
            <dt>Indexed Records</dt>
            <dd>{metrics.totalRecords}</dd>
          </div>
          <div>
            <dt>Average Field Completeness</dt>
            <dd>{metrics.averageCompleteness}%</dd>
          </div>
          <div>
            <dt>Superseded / Withdrawn Notices</dt>
            <dd>{metrics.supersededOrWithdrawnCount}</dd>
          </div>
          <div>
            <dt>Reference Date</dt>
            <dd>{TRACKER_META.referenceDate}</dd>
          </div>
        </dl>
      </div>

      <div className="pudat-grid--2">
        <AccessibleBarChart
          testId="chart-compliance-status"
          title="Records by Transparency Status"
          caption="Distribution of sample university records by alignment, partial publication, conflict, or unavailable status."
          series={metrics.statusSeries}
        />
        <AccessibleBarChart
          testId="chart-source-freshness"
          title="Records by Verification Freshness"
          caption="Distribution of sample records by days since last recorded verification check."
          series={metrics.freshnessSeries}
        />
      </div>

      <div className="pudat-card">
        <h3>Authority Isolation Breakdown</h3>
        <div className="pudat-table-wrap">
          <table className="pudat-table">
            <caption>Count of records grouped separately by governing university authority</caption>
            <thead>
              <tr>
                <th scope="col">Governing Authority</th>
                <th scope="col">Records</th>
              </tr>
            </thead>
            <tbody>
              {metrics.authorityBreakdown.map((row) => (
                <tr key={row.id}>
                  <th scope="row">{row.label}</th>
                  <td>{row.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

const EMPTY_SUBMISSION = {
  universityName: '',
  authorityId: 'auth-state-mh',
  authorityType: 'state_university',
  state: '',
  district: '',
  municipality: '',
  officeName: '',
  noticeTitle: '',
  referenceCode: '',
  publishedAt: '',
  sourceUrl: '',
  summary: '',
};

export function AdminReviewQueuePanel({
  records,
  queue,
  onQueueChange,
  onAppendAuditEvent,
  onAnnounce,
}) {
  const [role, setRole] = useState('community_contributor');
  const [form, setForm] = useState(EMPTY_SUBMISSION);
  const [errors, setErrors] = useState([]);
  const [feedback, setFeedback] = useState('');
  const [reviewNotes, setReviewNotes] = useState({});

  const perms = ROLE_PERMISSIONS[role];
  const liveDupCheck = useMemo(() => {
    if (!form.referenceCode && !form.noticeTitle) return null;
    return detectDuplicateSubmission(form, records, queue);
  }, [form, records, queue]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrors([]);
    setFeedback('');
    const result = submitPublicNoticeUpdate(form, role, records, queue);
    if (!result.ok) {
      setErrors(result.errors);
      onAnnounce('Submission validation failed. Review highlighted requirements.');
      return;
    }
    onQueueChange([result.item, ...queue]);
    onAppendAuditEvent(result.auditEvent);
    setForm(EMPTY_SUBMISSION);
    const msg = result.duplicate.isDuplicate
      ? `Submitted with duplicate flag: ${result.duplicate.matches[0].reason}`
      : 'Public notice update queued locally for role-aware review.';
    setFeedback(msg);
    onAnnounce(msg);
  };

  const handleDecision = (item, decision) => {
    setErrors([]);
    setFeedback('');
    const note = reviewNotes[item.id] || '';
    const result = applyReviewDecision(item, decision, role, note);
    if (!result.ok) {
      setErrors([result.error]);
      onAnnounce(result.error);
      return;
    }
    onQueueChange(queue.map((q) => (q.id === item.id ? result.updatedItem : q)));
    onAppendAuditEvent(result.auditEvent);
    const msg = `Updated ${item.referenceCode} to ${result.updatedItem.status}.`;
    setFeedback(msg);
    onAnnounce(msg);
  };

  return (
    <section aria-labelledby="pudat-review-heading">
      <div className="pudat-banner pudat-banner--warning" role="note">
        <h2>Local Client-Side Role Preview (Not Backend Government Authentication)</h2>
        <p>
          Switch roles below to test validation, duplicate detection, and review permissions for
          submitted public information. Nothing is uploaded or published to a live server.
        </p>
      </div>

      <div className="pudat-card">
        <div className="pudat-field" style={{ maxWidth: 420 }}>
          <label htmlFor="pudat-role-select">Active Review Role (Preview)</label>
          <select
            id="pudat-role-select"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setErrors([]);
              setFeedback('');
            }}
          >
            {USER_ROLES.map((r) => (
              <option key={r} value={r}>{ROLE_PERMISSIONS[r].label}</option>
            ))}
          </select>
        </div>
        <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginBottom: 0 }}>
          Permissions — Submit update: <strong>{perms.canSubmit ? 'Yes' : 'No'}</strong> · Review queue:{' '}
          <strong>{perms.canReview ? 'Yes' : 'No'}</strong> · Approve preview display:{' '}
          <strong>{perms.canApprove ? 'Yes' : 'No'}</strong>
        </p>
      </div>

      {errors.length > 0 && (
        <div className="pudat-banner pudat-banner--danger" role="alert">
          <h2>Action Blocked</h2>
          <ul>
            {errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {feedback && (
        <div className="pudat-banner pudat-banner--success" role="status" aria-live="polite">
          <h2>Queue Updated</h2>
          <p>{feedback}</p>
        </div>
      )}

      <div className="pudat-card">
        <h2 id="pudat-review-heading">Submit Public Circular Update for Review</h2>
        <form onSubmit={handleSubmit} noValidate>
          <div className="pudat-grid">
            <div className="pudat-field">
              <label htmlFor="sub-uni">University Name</label>
              <input
                id="sub-uni"
                value={form.universityName}
                onChange={(e) => setForm({ ...form, universityName: e.target.value })}
                placeholder="e.g., Illustrative State Public University — Pune"
              />
            </div>
            <div className="pudat-field">
              <label htmlFor="sub-auth">Governing Authority</label>
              <select
                id="sub-auth"
                value={form.authorityId}
                onChange={(e) => setForm({ ...form, authorityId: e.target.value })}
              >
                {UNIVERSITY_AUTHORITIES.map((a) => (
                  <option key={a.id} value={a.id}>{a.label}</option>
                ))}
              </select>
            </div>
            <div className="pudat-field">
              <label htmlFor="sub-state">State / UT</label>
              <input
                id="sub-state"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
              />
            </div>
            <div className="pudat-field">
              <label htmlFor="sub-district">District</label>
              <input
                id="sub-district"
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
              />
            </div>
            <div className="pudat-field">
              <label htmlFor="sub-muni">Municipality / City</label>
              <input
                id="sub-muni"
                value={form.municipality}
                onChange={(e) => setForm({ ...form, municipality: e.target.value })}
              />
            </div>
            <div className="pudat-field">
              <label htmlFor="sub-office">Responsible Office</label>
              <input
                id="sub-office"
                value={form.officeName}
                onChange={(e) => setForm({ ...form, officeName: e.target.value })}
              />
            </div>
            <div className="pudat-field">
              <label htmlFor="sub-title">Circular / Notice Title</label>
              <input
                id="sub-title"
                value={form.noticeTitle}
                onChange={(e) => setForm({ ...form, noticeTitle: e.target.value })}
              />
            </div>
            <div className="pudat-field">
              <label htmlFor="sub-ref">Reference Code</label>
              <input
                id="sub-ref"
                value={form.referenceCode}
                onChange={(e) => setForm({ ...form, referenceCode: e.target.value })}
                placeholder="e.g., SAMPLE/MH/EXAM/2026/201"
              />
            </div>
            <div className="pudat-field">
              <label htmlFor="sub-date">Publication Date (YYYY-MM-DD)</label>
              <input
                id="sub-date"
                type="date"
                value={form.publishedAt}
                onChange={(e) => setForm({ ...form, publishedAt: e.target.value })}
              />
            </div>
            <div className="pudat-field">
              <label htmlFor="sub-url">Official HTTPS Source URL (Optional)</label>
              <input
                id="sub-url"
                type="url"
                value={form.sourceUrl}
                onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
                placeholder="https://disabilityaffairs.gov.in/"
              />
            </div>
          </div>

          <div className="pudat-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="sub-summary">Plain-Language Summary (no student/medical data)</label>
            <textarea
              id="sub-summary"
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder="Summarize published accommodation rules, changes, or conflict notes..."
            />
          </div>

          {liveDupCheck?.isDuplicate && (
            <div className="pudat-banner pudat-banner--warning" role="status" style={{ marginTop: '0.75rem' }}>
              <h2>Potential Duplicate Detected</h2>
              <p>{liveDupCheck.matches[0].reason}</p>
            </div>
          )}

          <div className="pudat-actions">
            <button
              type="submit"
              className="pudat-btn pudat-btn--primary"
              disabled={!perms.canSubmit}
            >
              Validate &amp; Add to Review Queue
            </button>
          </div>
        </form>
      </div>

      <div className="pudat-card">
        <h3>Pending &amp; Reviewed Queue ({queue.length})</h3>
        {queue.map((item) => (
          <article key={item.id} className="pudat-card" data-testid={`queue-item-${item.id}`}>
            <div className="pudat-badges">
              <Badge tone={item.status === 'duplicate_flagged' ? 'warning' : item.status === 'approved_preview_only' ? 'success' : 'neutral'}>
                {item.status.replace(/_/g, ' ')}
              </Badge>
              <Badge tone="neutral">{item.referenceCode}</Badge>
            </div>
            <h4>{item.noticeTitle}</h4>
            <p style={{ fontSize: '0.86rem' }}>
              {item.universityName} · {item.municipality}, {item.district}, {item.state}
            </p>
            <p style={{ fontSize: '0.88rem' }}>{item.summary}</p>
            {item.duplicateWarning && (
              <p style={{ fontSize: '0.84rem', color: '#f59e0b' }}>
                <strong>Duplicate check:</strong> {item.duplicateWarning}
              </p>
            )}
            {item.reviewNote && (
              <p style={{ fontSize: '0.84rem' }}>
                <strong>Last review note ({item.reviewedByRole}):</strong> {item.reviewNote}
              </p>
            )}
            {perms.canReview && (
              <>
                <div className="pudat-field" style={{ maxWidth: 480, marginTop: '0.5rem' }}>
                  <label htmlFor={`rev-note-${item.id}`}>Reviewer rationale (optional, non-sensitive)</label>
                  <input
                    id={`rev-note-${item.id}`}
                    value={reviewNotes[item.id] || ''}
                    onChange={(e) => setReviewNotes({ ...reviewNotes, [item.id]: e.target.value })}
                    placeholder="Record source verification or conflict reason..."
                  />
                </div>
                <div className="pudat-actions">
                  {REVIEW_DECISIONS.map((decision) => (
                    <button
                      key={decision}
                      type="button"
                      className={decision === 'approve_for_display' ? 'pudat-btn pudat-btn--primary' : 'pudat-btn'}
                      disabled={decision === 'approve_for_display' && !perms.canApprove}
                      onClick={() => handleDecision(item, decision)}
                    >
                      {decision.replace(/_/g, ' ')}
                    </button>
                  ))}
                </div>
              </>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

export function GlossaryAndHelpPanel({ language }) {
  const isHi = language === 'hi';

  return (
    <section aria-labelledby="pudat-glossary-heading">
      <div className="pudat-card">
        <h2 id="pudat-glossary-heading">Primary Citizen Journeys &amp; Service Boundaries</h2>
        <div className="pudat-grid--2">
          {CITIZEN_JOURNEYS.map((j) => (
            <article key={j.id} className="pudat-card" style={{ marginBottom: 0 }}>
              <h3>{j.title}</h3>
              <p style={{ fontSize: '0.85rem' }}><strong>For:</strong> {j.audience}</p>
              <p style={{ fontSize: '0.88rem' }}>{j.outcome}</p>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                <strong>Boundary:</strong> {j.boundary}
              </p>
            </article>
          ))}
        </div>

        <div className="pudat-grid--2" style={{ marginTop: '1rem' }}>
          <div className="pudat-banner pudat-banner--success" style={{ marginBottom: 0 }}>
            <h2>What Civic Help Setu Can Display</h2>
            <ul>
              {RESPONSIBLE_BOUNDARIES.canDisplay.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
          <div className="pudat-banner pudat-banner--danger" style={{ marginBottom: 0 }}>
            <h2>What Civic Help Setu Cannot Do</h2>
            <ul>
              {RESPONSIBLE_BOUNDARIES.cannotDo.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
        </div>
      </div>

      <div className="pudat-card">
        <h3>Official Escalation Pathways</h3>
        {ESCALATION_PATHWAYS.map((step) => (
          <div key={step.level} style={{ marginBottom: '0.9rem' }}>
            <h4 style={{ margin: '0 0 0.25rem' }}>{step.level}</h4>
            <p style={{ margin: 0, fontSize: '0.88rem' }}>
              <strong>Contact:</strong> {step.whoToContact} · <strong>When:</strong> {step.when}
            </p>
            <p style={{ margin: '0.2rem 0', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              {step.note}{' '}
              <SafeExternalLink url={step.officialUrl} label="Official Guidance" />
            </p>
          </div>
        ))}
      </div>

      <div className="pudat-card">
        <h3>Participating Departments &amp; Statutory Frameworks</h3>
        <div className="pudat-table-wrap">
          <table className="pudat-table">
            <caption>Public institutions responsible for policy, campus execution, and statutory oversight</caption>
            <thead>
              <tr>
                <th scope="col">Department / Office</th>
                <th scope="col">Scope</th>
                <th scope="col">Official Link</th>
              </tr>
            </thead>
            <tbody>
              {PARTICIPATING_DEPARTMENTS.map((dept) => (
                <tr key={dept.id}>
                  <th scope="row">{dept.name}</th>
                  <td>{dept.scope} — {dept.role}</td>
                  <td><SafeExternalLink url={dept.officialUrl} label="Official Portal" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <ul style={{ marginTop: '1rem', paddingLeft: '1.25rem' }}>
          {STATUTORY_FRAMEWORKS.map((fw) => (
            <li key={fw.id} style={{ marginBottom: '0.5rem' }}>
              <strong>{fw.title}</strong> ({fw.referenceCode}) — {fw.keySummary}{' '}
              <SafeExternalLink url={fw.url} label="Official Source" />
            </li>
          ))}
        </ul>
      </div>

      <div className="pudat-card">
        <h3>{isHi ? 'सरल शब्दावली' : 'Plain-Language Glossary'}</h3>
        <dl className="pudat-grid--2" style={{ margin: 0 }}>
          {PLAIN_LANGUAGE_GLOSSARY.map((entry) => (
            <div key={entry.term} className="pudat-card" style={{ marginBottom: 0 }}>
              <dt style={{ fontWeight: 700, marginBottom: '0.25rem' }}>{entry.term}</dt>
              <dd style={{ margin: 0, fontSize: '0.88rem' }}>
                {isHi ? entry.hiMeaning : entry.simpleMeaning}
                <div style={{ marginTop: '0.25rem', fontSize: '0.78rem', color: 'var(--text-tertiary)' }}>
                  Ref: {entry.sourceRef}
                </div>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
