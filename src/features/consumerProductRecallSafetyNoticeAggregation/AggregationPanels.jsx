/**
 * @file AggregationPanels.jsx
 * @description Accessible, modular workflow panels for Consumer Product Recall
 * and Public Safety Notice Aggregation (#7488).
 */

import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AUTHORITIES,
  CONFLICT_CLUSTERS,
  GLOSSARY_ITEMS,
  JURISDICTION_PROFILES,
  PRODUCT_CATEGORIES,
  SAFETY_CHECKLIST_ITEMS,
} from './catalog.js';
import {
  buildConflictComparison,
  createCitizenObservationReport,
  exportPrivacySafeCsv,
  matchProductBatchReadiness,
  resolveAuthorityRouting,
  transitionAuditReviewItem,
} from './engine.js';
import {
  detectSensitivePatterns,
  safeShareableHttpsUrl,
} from './privacy.js';
import {
  ALLOWED_REVIEW_TRANSITIONS,
  NOTICE_STATUSES,
  RECORD_ORIGINS,
} from './schema.js';

function formatLabel(value) {
  return String(value || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function originBadgeMeta(origin) {
  if (origin === RECORD_ORIGINS.OFFICIAL_REGULATOR) {
    return { label: 'Official Regulator', cls: 'cpr-badge--official' };
  }
  if (origin === RECORD_ORIGINS.OFFICIAL_MANUFACTURER) {
    return { label: 'Manufacturer Voluntary', cls: 'cpr-badge--manufacturer' };
  }
  return { label: 'Unverified User Report', cls: 'cpr-badge--user' };
}

function statusBadgeMeta(status) {
  if (status === 'active_recall') return { label: 'Active Recall', cls: 'cpr-badge--danger' };
  if (status === 'conflicting_notice') return { label: 'Conflicting Notice', cls: 'cpr-badge--warn' };
  if (status === 'amended') return { label: 'Amended', cls: 'cpr-badge--warn' };
  if (status === 'superseded') return { label: 'Superseded', cls: 'cpr-badge--neutral' };
  if (status === 'closed_resolved') return { label: 'Closed / Resolved', cls: 'cpr-badge--ok' };
  return { label: formatLabel(status), cls: 'cpr-badge--neutral' };
}

function confidenceBadgeMeta(band) {
  if (band === 'high_official_dated') return { label: 'Confidence: High (dated official)', cls: 'cpr-badge--ok' };
  if (band === 'moderate_verify_amendment') return { label: 'Confidence: Moderate (check updates)', cls: 'cpr-badge--warn' };
  if (band === 'unresolved_conflict') return { label: 'Uncertainty: Unresolved Conflict', cls: 'cpr-badge--danger' };
  if (band === 'unverified_user_report') return { label: 'Unverified User Report', cls: 'cpr-badge--user' };
  return { label: 'Uncertainty: Stale / Incomplete', cls: 'cpr-badge--warn' };
}

export function SafeExternalLink({ href, children }) {
  const safe = safeShareableHttpsUrl(href);
  if (!safe) return <span>Unavailable (invalid URL)</span>;
  return (
    <a className="cpr-link" href={safe} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

export function NoticesAggregatorPanel({
  aggregated,
  stateId,
  onStateChange,
  categoryId,
  onCategoryChange,
  statusFilter,
  onStatusFilterChange,
  originFilter,
  onOriginFilterChange,
  searchQuery,
  onSearchQueryChange,
  includeSuperseded,
  onToggleSuperseded,
  includeUnknownJurisdiction,
  onToggleUnknownJurisdiction,
  referenceDate,
  copy,
  onJumpToTab,
}) {
  const { items, summary } = aggregated;

  return (
    <section className="cpr-panel" aria-labelledby="cpr-notices-heading">
      <h2 id="cpr-notices-heading">Aggregated Official Recall &amp; Public Safety Notices</h2>
      <p className="cpr-muted">
        Only official regulator notices and cross-checked manufacturer bulletins appear here.
        Unverified citizen observations are strictly isolated in Tab 5. Records with unknown
        jurisdiction are never assumed national.
      </p>

      <div className="cpr-metrics" aria-label="Aggregation summary metrics">
        <div className="cpr-metric">
          <span className="cpr-metric__label">Shown Notices</span>
          <span className="cpr-metric__value">{summary.shownCount}</span>
        </div>
        <div className="cpr-metric">
          <span className="cpr-metric__label">Active Recalls</span>
          <span className="cpr-metric__value">{summary.activeCount}</span>
        </div>
        <div className="cpr-metric">
          <span className="cpr-metric__label">Conflicts Flagged</span>
          <span className="cpr-metric__value">{summary.conflictCount}</span>
        </div>
        <div className="cpr-metric">
          <span className="cpr-metric__label">Stale (&gt;180d)</span>
          <span className="cpr-metric__value">{summary.staleCount}</span>
        </div>
        <div className="cpr-metric">
          <span className="cpr-metric__label">Missing Fields</span>
          <span className="cpr-metric__value">{summary.incompleteCount}</span>
        </div>
      </div>

      <div className="cpr-filter-grid">
        <div className="cpr-field">
          <label htmlFor="cpr-filter-state">Jurisdiction / State</label>
          <select id="cpr-filter-state" value={stateId} onChange={(e) => onStateChange(e.target.value)}>
            {JURISDICTION_PROFILES.map((j) => (
              <option key={j.id} value={j.id}>
                {j.label}
              </option>
            ))}
          </select>
        </div>

        <div className="cpr-field">
          <label htmlFor="cpr-filter-cat">Product Category</label>
          <select
            id="cpr-filter-cat"
            value={categoryId}
            onChange={(e) => onCategoryChange(e.target.value)}
          >
            <option value="all">All Categories</option>
            {PRODUCT_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className="cpr-field">
          <label htmlFor="cpr-filter-status">Notice Status</label>
          <select
            id="cpr-filter-status"
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
          >
            <option value="all">All Statuses</option>
            {NOTICE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {formatLabel(s)}
              </option>
            ))}
          </select>
        </div>

        <div className="cpr-field">
          <label htmlFor="cpr-filter-origin">Record Origin</label>
          <select
            id="cpr-filter-origin"
            value={originFilter}
            onChange={(e) => onOriginFilterChange(e.target.value)}
          >
            <option value="all">All Official Origins</option>
            <option value={RECORD_ORIGINS.OFFICIAL_REGULATOR}>Official Regulator Only</option>
            <option value={RECORD_ORIGINS.OFFICIAL_MANUFACTURER}>Manufacturer Voluntary Only</option>
          </select>
        </div>

        <div className="cpr-field">
          <label htmlFor="cpr-filter-search">Search model, batch, or ID</label>
          <input
            id="cpr-filter-search"
            type="search"
            placeholder="e.g. VF25A3 or HH-PC5L-24"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
          />
        </div>
      </div>

      <div className="cpr-toggle-row">
        <label className="cpr-checkbox-control">
          <input
            type="checkbox"
            checked={includeSuperseded}
            onChange={(e) => onToggleSuperseded(e.target.checked)}
          />
          <span>
            Show superseded notices ({summary.excludedReasons.supersededHidden} hidden)
          </span>
        </label>
        <label className="cpr-checkbox-control">
          <input
            type="checkbox"
            checked={includeUnknownJurisdiction}
            onChange={(e) => onToggleUnknownJurisdiction(e.target.checked)}
          />
          <span>
            Show unknown-jurisdiction notices ({summary.excludedReasons.unknownQuarantined} quarantined)
          </span>
        </label>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title={copy.states.emptyNoticesTitle}
          message={copy.states.emptyNoticesMessage}
          actionLabel="Reset filters"
          onAction={() => {
            onStateChange('all');
            onCategoryChange('all');
            onStatusFilterChange('all');
            onOriginFilterChange('all');
            onSearchQueryChange('');
            onToggleSuperseded(true);
            onToggleUnknownJurisdiction(true);
          }}
        />
      ) : (
        <div className="cpr-card-list">
          {items.map(({ notice, authority, category, evaluation, scopeExplanation }) => {
            const originMeta = originBadgeMeta(notice.recordOrigin);
            const statusMeta = statusBadgeMeta(notice.status);
            const confMeta = confidenceBadgeMeta(evaluation.confidenceBand);
            return (
              <article
                key={notice.id}
                className={`cpr-card${evaluation.hasConflict ? ' cpr-card--conflict' : ''}`}
              >
                <div className="cpr-badge-row">
                  <span className={`cpr-badge ${originMeta.cls}`}>{originMeta.label}</span>
                  <span className={`cpr-badge ${statusMeta.cls}`}>{statusMeta.label}</span>
                  <span className={`cpr-badge ${confMeta.cls}`}>{confMeta.label}</span>
                  {notice.isIllustrativePractice && (
                    <span className="cpr-badge cpr-badge--neutral">Illustrative Record</span>
                  )}
                </div>

                <h3>
                  {notice.id}: {notice.title}
                </h3>
                <p>{notice.hazardSummary}</p>

                <div className="cpr-meta-grid">
                  <div>
                    <strong>Authority:</strong> {authority?.shortCode || notice.authorityId}
                  </div>
                  <div>
                    <strong>Category:</strong> {category?.label || notice.categoryId}
                  </div>
                  <div>
                    <strong>Scope:</strong> {formatLabel(notice.jurisdictionScope)}
                    {notice.districtLabel ? ` — ${notice.districtLabel}` : ''}
                  </div>
                  <div>
                    <strong>Published:</strong> {notice.sourceDates?.publicationDate || 'Missing'}
                  </div>
                  <div>
                    <strong>Verified:</strong>{' '}
                    {notice.sourceDates?.verificationDate || 'Missing (unverified)'}
                    {evaluation.ageDays !== null ? ` (${evaluation.ageDays}d before ${referenceDate})` : ''}
                  </div>
                  <div>
                    <strong>Batches:</strong>{' '}
                    {(notice.batchCodes || []).length > 0
                      ? notice.batchCodes.join(', ')
                      : 'Not specified in source'}
                  </div>
                  <div>
                    <strong>Remedy:</strong> {formatLabel(notice.remedyType)}
                  </div>
                  <div>
                    <strong>Deadline:</strong>{' '}
                    {notice.remedyDeadline || 'Not specified — check official portal'}
                  </div>
                </div>

                <p className="cpr-muted">
                  <strong>Remedy note:</strong> {notice.remedySummary}
                </p>
                <p className="cpr-muted">
                  <strong>Why shown:</strong> {scopeExplanation}
                </p>

                {evaluation.missingFields.length > 0 && (
                  <div className="cpr-banner cpr-banner--warning">
                    <strong>Missing source fields:</strong> {evaluation.missingFields.join(', ')}.
                    Values are never inferred or invented.
                  </div>
                )}

                {evaluation.uncertaintyReasons.length > 0 && (
                  <ul className="cpr-audit-list">
                    {evaluation.uncertaintyReasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                )}

                {notice.supersessionHistory.length > 0 && (
                  <p className="cpr-muted">
                    <strong>History:</strong>{' '}
                    {notice.supersessionHistory
                      .map((h) => `${h.noticeId} (${h.date}): ${h.note}`)
                      .join(' → ')}
                  </p>
                )}

                <div className="cpr-btn-row">
                  <SafeExternalLink href={notice.officialSourceUrl}>
                    Open official agency portal ({authority?.shortCode || 'source'})
                  </SafeExternalLink>
                  {evaluation.hasConflict && (
                    <button
                      type="button"
                      className="cpr-btn cpr-btn--secondary"
                      onClick={() => onJumpToTab('conflicts')}
                    >
                      Inspect conflict review
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function BatchMatcherPanel({
  notices,
  stateId,
  referenceDate,
  onBatchCheckRun,
}) {
  const [productQuery, setProductQuery] = useState('');
  const [batchCode, setBatchCode] = useState('');
  const [result, setResult] = useState(null);

  const handleCheck = (event) => {
    event.preventDefault();
    const res = matchProductBatchReadiness({
      notices,
      productQuery,
      batchCode,
      stateId,
      referenceDate,
    });
    setResult(res);
    onBatchCheckRun(res.outcome);
  };

  return (
    <section className="cpr-panel" aria-labelledby="cpr-matcher-heading">
      <h2 id="cpr-matcher-heading">Multi-Step Product &amp; Batch Readiness Check</h2>
      <p className="cpr-muted">
        Compare a printed model number or batch/lot code against dated notices. This check{' '}
        <strong>never</strong> issues a government safety clearance when a record is missing,
        stale, conflicting, or absent from this local catalogue.
      </p>

      <form onSubmit={handleCheck}>
        <div className="cpr-form-grid">
          <div className="cpr-field">
            <label htmlFor="cpr-match-product">Product name or model number</label>
            <input
              id="cpr-match-product"
              type="text"
              placeholder="e.g. VoltFast, HH-PC5L-24, MC-SYR-60ML"
              value={productQuery}
              onChange={(e) => setProductQuery(e.target.value)}
            />
          </div>
          <div className="cpr-field">
            <label htmlFor="cpr-match-batch">Printed batch / lot code (optional)</label>
            <input
              id="cpr-match-batch"
              type="text"
              placeholder="e.g. VF25A3, MED26-042"
              value={batchCode}
              onChange={(e) => setBatchCode(e.target.value)}
            />
          </div>
        </div>
        <div className="cpr-btn-row">
          <button type="submit" className="cpr-btn">
            Run multi-step check
          </button>
          <button
            type="button"
            className="cpr-btn cpr-btn--secondary"
            onClick={() => {
              setProductQuery('MC-SYR-60ML');
              setBatchCode('MED26-042');
            }}
          >
            Load conflict example
          </button>
          <button
            type="button"
            className="cpr-btn cpr-btn--secondary"
            onClick={() => {
              setProductQuery('VF-65C-IN');
              setBatchCode('VF25A2');
            }}
          >
            Load supersession example
          </button>
        </div>
      </form>

      {result && (
        <div
          className={`cpr-banner ${
            result.outcome === 'matched_conflicting_notice' ||
            result.outcome === 'matched_active_recall' ||
            result.outcome === 'matched_superseded_check_replacement'
              ? 'cpr-banner--warning'
              : 'cpr-banner--safeguard'
          }`}
          role="status"
          aria-live="polite"
        >
          <h3>{result.headline}</h3>
          <p className="cpr-muted">
            Outcome code: <code>{result.outcome}</code> • Official safety clearance:{' '}
            <strong>No (never granted by this tool)</strong>
          </p>
          <ol className="cpr-audit-list">
            {result.trace.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>

          {result.matches.length > 0 && (
            <div className="cpr-card-list">
              {result.matches.map((m) => (
                <article key={m.notice.id} className="cpr-card">
                  <strong>
                    {m.notice.id} — {m.notice.title}
                  </strong>
                  <p className="cpr-muted">
                    Status: {formatLabel(m.notice.status)} • Batch match:{' '}
                    {m.batchHit
                      ? 'Exact batch match'
                      : m.batchMissingInSource
                        ? 'Batch missing in source (uncertain)'
                        : 'Not matched'}{' '}
                    • Freshness: {formatLabel(m.evaluation.freshnessState)}
                  </p>
                  <SafeExternalLink href={m.notice.officialSourceUrl}>
                    Verify on official portal
                  </SafeExternalLink>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export function ConflictReviewPanel({
  notices,
  conflictDecisions,
  onUpdateConflictDecision,
  referenceDate,
}) {
  const [drafts, setDrafts] = useState({});
  const [errorMsg, setErrorMsg] = useState('');

  const handleTransition = (clusterId, toDecision) => {
    const current = conflictDecisions[clusterId];
    const draft = drafts[clusterId] || {};
    const res = transitionAuditReviewItem(current, {
      toDecision,
      actorRole: draft.actorRole || 'local_reviewer',
      rationale: draft.rationale || '',
      referenceUrl: draft.referenceUrl || '',
      referenceDate,
    });
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setErrorMsg('');
    onUpdateConflictDecision(clusterId, res.item);
    setDrafts((prev) => ({ ...prev, [clusterId]: { rationale: '', referenceUrl: '', actorRole: draft.actorRole || 'local_reviewer' } }));
  };

  return (
    <section className="cpr-panel" aria-labelledby="cpr-conflict-heading">
      <h2 id="cpr-conflict-heading">Conflicting Information Review &amp; Immutable Audit History</h2>
      <p className="cpr-muted">
        When dated sources disagree on batch scope, severity, jurisdiction, or remedy, both records
        are displayed side by side. Record human-review decisions with rationale and official HTTPS
        citation URLs — previous audit entries are never overwritten.
      </p>

      {errorMsg && (
        <div className="cpr-banner cpr-banner--emergency" role="alert">
          {errorMsg}
        </div>
      )}

      <div className="cpr-card-list">
        {CONFLICT_CLUSTERS.map((cluster) => {
          const comparison = buildConflictComparison(cluster, notices, referenceDate);
          const decisionState = conflictDecisions[cluster.id];
          if (!comparison || !decisionState) return null;
          const allowed = ALLOWED_REVIEW_TRANSITIONS[decisionState.reviewDecision] || [];
          const draft = drafts[cluster.id] || {};

          return (
            <article key={cluster.id} className="cpr-card cpr-card--conflict">
              <div className="cpr-badge-row">
                <span className="cpr-badge cpr-badge--warn">
                  {comparison.diffCount} disagreeing field(s)
                </span>
                <span className="cpr-badge cpr-badge--official">
                  Review state: {formatLabel(decisionState.reviewDecision)}
                </span>
              </div>
              <h3>{cluster.title}</h3>
              <p className="cpr-muted">{cluster.summary}</p>

              <div className="cpr-table-wrap">
                <table className="cpr-table">
                  <thead>
                    <tr>
                      <th scope="col">Field</th>
                      <th scope="col">Source A ({comparison.primary.id})</th>
                      <th scope="col">Source B ({comparison.competing.id})</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparison.fields.map((row) => (
                      <tr key={row.field} className={row.differs ? 'cpr-row-diff' : ''}>
                        <th scope="row">{row.field}</th>
                        <td>{row.primaryValue}</td>
                        <td>{row.competingValue}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="cpr-form-grid">
                <div className="cpr-field">
                  <label htmlFor={`cpr-crole-${cluster.id}`}>Reviewer role (no personal name)</label>
                  <input
                    id={`cpr-crole-${cluster.id}`}
                    type="text"
                    placeholder="local_reviewer"
                    value={draft.actorRole || ''}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [cluster.id]: { ...draft, actorRole: e.target.value },
                      }))
                    }
                  />
                </div>
                <div className="cpr-field">
                  <label htmlFor={`cpr-curl-${cluster.id}`}>
                    Official HTTPS citation URL (required to corroborate)
                  </label>
                  <input
                    id={`cpr-curl-${cluster.id}`}
                    type="url"
                    placeholder="https://cdsco.gov.in"
                    value={draft.referenceUrl || ''}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [cluster.id]: { ...draft, referenceUrl: e.target.value },
                      }))
                    }
                  />
                </div>
                <div className="cpr-field">
                  <label htmlFor={`cpr-crat-${cluster.id}`}>Review rationale (min 8 chars)</label>
                  <textarea
                    id={`cpr-crat-${cluster.id}`}
                    rows={2}
                    placeholder="Explain which official bulletin needs follow-up and why."
                    value={draft.rationale || ''}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [cluster.id]: { ...draft, rationale: e.target.value },
                      }))
                    }
                  />
                </div>
              </div>

              <div className="cpr-btn-row">
                {allowed.map((next) => (
                  <button
                    key={next}
                    type="button"
                    className="cpr-btn cpr-btn--secondary"
                    onClick={() => handleTransition(cluster.id, next)}
                  >
                    Mark: {formatLabel(next)}
                  </button>
                ))}
              </div>

              <h4 style={{ margin: '0.9rem 0 0.2rem', fontSize: '0.92rem' }}>
                Append-only Audit History ({decisionState.auditHistory.length})
              </h4>
              <ol className="cpr-audit-list">
                {decisionState.auditHistory.map((entry) => (
                  <li key={entry.id}>
                    <strong>{entry.timestampDate}</strong> • {entry.actorRole} •{' '}
                    {formatLabel(entry.toDecision || entry.action)} — {entry.rationale}
                    {entry.referenceUrl ? (
                      <>
                        {' '}
                        (<SafeExternalLink href={entry.referenceUrl}>source</SafeExternalLink>)
                      </>
                    ) : null}
                  </li>
                ))}
              </ol>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function AuthorityRoutingPanel({
  stateId,
  onStateChange,
  categoryId,
  onCategoryChange,
  isAcuteHazard,
  onToggleAcuteHazard,
  isSellerRefusingRemedy,
  onToggleSellerRefusal,
}) {
  const effectiveCategory = categoryId === 'all' ? 'kitchen_household' : categoryId;
  const routing = resolveAuthorityRouting({
    stateId,
    categoryId: effectiveCategory,
    isAcuteHazard,
    isSellerRefusingRemedy,
  });

  return (
    <section className="cpr-panel" aria-labelledby="cpr-routing-heading">
      <h2 id="cpr-routing-heading">Jurisdiction-Aware Authority Routing</h2>
      <p className="cpr-muted">
        Identify the primary national regulator, applicable state food/drug enforcement wing, and
        escalation path. Civic Help Setu does not submit complaints or represent any agency.
      </p>

      <div className="cpr-filter-grid">
        <div className="cpr-field">
          <label htmlFor="cpr-route-state">State / UT</label>
          <select id="cpr-route-state" value={stateId} onChange={(e) => onStateChange(e.target.value)}>
            {JURISDICTION_PROFILES.map((j) => (
              <option key={j.id} value={j.id}>
                {j.label}
              </option>
            ))}
          </select>
        </div>
        <div className="cpr-field">
          <label htmlFor="cpr-route-category">Product category</label>
          <select
            id="cpr-route-category"
            value={effectiveCategory}
            onChange={(e) => onCategoryChange(e.target.value)}
          >
            {PRODUCT_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="cpr-toggle-row">
        <label className="cpr-checkbox-control">
          <input
            type="checkbox"
            checked={isAcuteHazard}
            onChange={(e) => onToggleAcuteHazard(e.target.checked)}
          />
          <span>Injury, burn, poisoning, or electric shock involved</span>
        </label>
        <label className="cpr-checkbox-control">
          <input
            type="checkbox"
            checked={isSellerRefusingRemedy}
            onChange={(e) => onToggleSellerRefusal(e.target.checked)}
          />
          <span>Seller or manufacturer refused recall remedy</span>
        </label>
      </div>

      {routing.emergencyBanner && (
        <div className="cpr-banner cpr-banner--emergency" role="alert">
          <strong>{routing.emergencyBanner.title}</strong>
          <p style={{ margin: '0.35rem 0 0' }}>{routing.emergencyBanner.body}</p>
        </div>
      )}

      <div className="cpr-card-list">
        {routing.routeChain.map((item) => (
          <article key={`${item.step}-${item.authority.id}`} className="cpr-card">
            <div className="cpr-badge-row">
              <span className="cpr-badge cpr-badge--official">Step {item.step}</span>
              <span className="cpr-badge cpr-badge--neutral">{item.role}</span>
            </div>
            <h3>
              {item.authority.name} ({item.authority.shortCode})
            </h3>
            <p className="cpr-muted">{item.reason}</p>
            <div className="cpr-meta-grid">
              <div>
                <strong>Helpline:</strong> {item.authority.helpline || 'Check official portal'}
              </div>
              <div>
                <strong>Verified:</strong> {item.authority.verificationDate || 'Missing'}
              </div>
              <div>
                <strong>Deadlines:</strong> {item.authority.deadlineNote}
              </div>
              <div>
                <strong>Fees:</strong> {item.authority.feeNote}
              </div>
            </div>
            <div className="cpr-btn-row">
              <SafeExternalLink href={item.authority.officialPortalUrl}>
                Official portal
              </SafeExternalLink>
              {item.authority.complaintPortalUrl &&
                item.authority.complaintPortalUrl !== item.authority.officialPortalUrl && (
                  <SafeExternalLink href={item.authority.complaintPortalUrl}>
                    Complaint / helpline portal
                  </SafeExternalLink>
                )}
            </div>
          </article>
        ))}
      </div>

      <div className="cpr-banner cpr-banner--safeguard">
        <strong>Boundary notice:</strong> {routing.platformBoundary}
      </div>
    </section>
  );
}

export function UserReportsPanel({
  userReports,
  onAddUserReport,
  onUpdateUserReport,
  stateId,
  referenceDate,
}) {
  const [productSummary, setProductSummary] = useState('');
  const [observedBatchCode, setObservedBatchCode] = useState('');
  const [categoryId, setCategoryId] = useState('electronics_chargers');
  const [reportState, setReportState] = useState(stateId === 'all' ? 'maharashtra' : stateId);
  const [observationType, setObservationType] = useState('still_on_sale');
  const [observationNote, setObservationNote] = useState('');
  const [formFeedback, setFormFeedback] = useState('');
  const [reviewDrafts, setReviewDrafts] = useState({});

  const liveFindings = detectSensitivePatterns(`${productSummary}\n${observedBatchCode}\n${observationNote}`);

  const handleSubmit = (event) => {
    event.preventDefault();
    const res = createCitizenObservationReport(
      {
        categoryId,
        stateId: reportState,
        productSummary,
        observedBatchCode,
        observationType,
        observationNote,
      },
      referenceDate
    );
    if (!res.ok) {
      setFormFeedback(res.error);
      return;
    }
    onAddUserReport(res.report);
    setProductSummary('');
    setObservedBatchCode('');
    setObservationNote('');
    setFormFeedback(
      res.redactedFindings.length > 0
        ? `Saved locally in unverified queue with privacy redaction (${res.redactedFindings.join(', ')}).`
        : 'Saved locally in unverified user-report queue. Never treated as an official recall.'
    );
  };

  const handleReviewTransition = (report, toDecision) => {
    const draft = reviewDrafts[report.id] || {};
    const res = transitionAuditReviewItem(report, {
      toDecision,
      actorRole: draft.actorRole || 'local_reviewer',
      rationale: draft.rationale || '',
      referenceUrl: draft.referenceUrl || '',
      referenceDate,
    });
    if (!res.ok) {
      setFormFeedback(res.error);
      return;
    }
    setFormFeedback(`Updated ${report.id} to ${formatLabel(toDecision)}. Origin remains user_report.`);
    onUpdateUserReport(res.item);
    setReviewDrafts((prev) => ({ ...prev, [report.id]: {} }));
  };

  return (
    <section className="cpr-panel" aria-labelledby="cpr-reports-heading">
      <h2 id="cpr-reports-heading">Unverified Citizen Observation Queue (Strictly Separated)</h2>
      <div className="cpr-banner cpr-banner--privacy">
        <strong>Separation &amp; Privacy Guarantee:</strong> Entries here stay{' '}
        <code>recordOrigin: user_report</code> permanently — even if corroborated with a link, they
        never silently merge into official regulator notices. Personal details (phone, email,
        Aadhaar, PAN, UPI, order/invoice IDs, addresses, IMEIs) are automatically redacted before
        local storage.
      </div>

      <form onSubmit={handleSubmit}>
        <div className="cpr-form-grid">
          <div className="cpr-field">
            <label htmlFor="cpr-rep-product">Product summary (no personal info)</label>
            <input
              id="cpr-rep-product"
              type="text"
              placeholder="e.g. SampleBrand 65W charger seen in market"
              value={productSummary}
              onChange={(e) => setProductSummary(e.target.value)}
            />
          </div>
          <div className="cpr-field">
            <label htmlFor="cpr-rep-batch">Batch code if visible</label>
            <input
              id="cpr-rep-batch"
              type="text"
              placeholder="e.g. VF25A3"
              value={observedBatchCode}
              onChange={(e) => setObservedBatchCode(e.target.value)}
            />
          </div>
          <div className="cpr-field">
            <label htmlFor="cpr-rep-cat">Category</label>
            <select
              id="cpr-rep-cat"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {PRODUCT_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="cpr-field">
            <label htmlFor="cpr-rep-state">State / UT</label>
            <select
              id="cpr-rep-state"
              value={reportState}
              onChange={(e) => setReportState(e.target.value)}
            >
              {JURISDICTION_PROFILES.filter((j) => j.id !== 'all').map((j) => (
                <option key={j.id} value={j.id}>
                  {j.label}
                </option>
              ))}
            </select>
          </div>
          <div className="cpr-field">
            <label htmlFor="cpr-rep-type">Observation type</label>
            <select
              id="cpr-rep-type"
              value={observationType}
              onChange={(e) => setObservationType(e.target.value)}
            >
              <option value="still_on_sale">Reportedly still on sale</option>
              <option value="label_missing_or_worn">Batch label missing / worn</option>
              <option value="remedy_refused">Seller refused stated remedy</option>
              <option value="suspected_hazard">Suspected defect (unverified)</option>
            </select>
          </div>
        </div>
        <div className="cpr-field">
          <label htmlFor="cpr-rep-note">Observation note (auto-redacted before save)</label>
          <textarea
            id="cpr-rep-note"
            rows={3}
            placeholder="Describe the observation without names, phone numbers, emails, addresses, or invoice IDs."
            value={observationNote}
            onChange={(e) => setObservationNote(e.target.value)}
          />
        </div>

        {liveFindings.length > 0 && (
          <div className="cpr-banner cpr-banner--warning" role="status" aria-live="polite">
            Privacy shield detected: <strong>{liveFindings.join(', ')}</strong>. These values will
            be automatically redacted before saving locally.
          </div>
        )}

        <div className="cpr-btn-row">
          <button type="submit" className="cpr-btn">
            Save local unverified report
          </button>
        </div>
      </form>

      {formFeedback && (
        <div className="cpr-banner cpr-banner--success" role="status" aria-live="polite">
          {formFeedback}
        </div>
      )}

      <div className="cpr-card-list">
        {userReports.map((report) => {
          const allowed = ALLOWED_REVIEW_TRANSITIONS[report.reviewDecision] || [];
          const draft = reviewDrafts[report.id] || {};
          return (
            <article key={report.id} className="cpr-card cpr-card--user">
              <div className="cpr-badge-row">
                <span className="cpr-badge cpr-badge--user">Unverified User Report</span>
                <span className="cpr-badge cpr-badge--neutral">
                  {formatLabel(report.reviewDecision)}
                </span>
                {report.redactedFindings?.length > 0 && (
                  <span className="cpr-badge cpr-badge--ok">Privacy redacted</span>
                )}
              </div>
              <h3>
                {report.id}: {report.productSummary}
              </h3>
              <p>{report.observationNote}</p>
              <p className="cpr-muted">
                State: {formatLabel(report.stateId)} • Batch:{' '}
                {report.observedBatchCode || 'Missing / unreadable'} • Submitted:{' '}
                {report.submittedDate}
              </p>

              <div className="cpr-form-grid">
                <div className="cpr-field">
                  <label htmlFor={`cpr-rurl-${report.id}`}>Official HTTPS URL (to corroborate)</label>
                  <input
                    id={`cpr-rurl-${report.id}`}
                    type="url"
                    placeholder="https://www.bis.gov.in"
                    value={draft.referenceUrl || ''}
                    onChange={(e) =>
                      setReviewDrafts((prev) => ({
                        ...prev,
                        [report.id]: { ...draft, referenceUrl: e.target.value },
                      }))
                    }
                  />
                </div>
                <div className="cpr-field">
                  <label htmlFor={`cpr-rrat-${report.id}`}>Reviewer rationale</label>
                  <input
                    id={`cpr-rrat-${report.id}`}
                    type="text"
                    placeholder="Brief rationale (min 8 chars)"
                    value={draft.rationale || ''}
                    onChange={(e) =>
                      setReviewDrafts((prev) => ({
                        ...prev,
                        [report.id]: { ...draft, rationale: e.target.value },
                      }))
                    }
                  />
                </div>
              </div>

              <div className="cpr-btn-row">
                {allowed.map((next) => (
                  <button
                    key={next}
                    type="button"
                    className="cpr-btn cpr-btn--secondary"
                    onClick={() => handleReviewTransition(report, next)}
                  >
                    {formatLabel(next)}
                  </button>
                ))}
              </div>

              <ol className="cpr-audit-list">
                {(report.auditHistory || []).map((a) => (
                  <li key={a.id}>
                    <strong>{a.timestampDate}</strong> • {a.actorRole} •{' '}
                    {formatLabel(a.toDecision || a.action)} — {a.rationale}
                  </li>
                ))}
              </ol>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function ChecklistAndExportPanel({
  aggregated,
  checkedChecklistIds,
  onToggleChecklist,
  referenceDate,
  onResetWorkspace,
}) {
  const [exportStatus, setExportStatus] = useState('');

  const handleDownloadCsv = () => {
    const csv = exportPrivacySafeCsv(aggregated.items, referenceDate);
    try {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `product-recall-summary-${referenceDate}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setExportStatus(`Exported ${aggregated.items.length} privacy-safe official record(s) to CSV.`);
    } catch {
      setExportStatus('CSV download is unavailable in this environment; preview generated below.');
    }
  };

  return (
    <section className="cpr-panel" aria-labelledby="cpr-checklist-heading">
      <h2 id="cpr-checklist-heading">Safety Action Checklist, Printable Summary &amp; CSV Export</h2>
      <p className="cpr-muted">
        Complete practical safety steps locally on your device. CSV exports include formula-injection
        protection and exclude unverified citizen observations.
      </p>

      <div className="cpr-card-list">
        {SAFETY_CHECKLIST_ITEMS.map((item) => {
          const checked = checkedChecklistIds.includes(item.id);
          return (
            <label key={item.id} className="cpr-checklist-item">
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onToggleChecklist(item.id)}
              />
              <span>
                <strong>{item.title}</strong>
                <br />
                <span className="cpr-muted">{item.detail}</span>
              </span>
            </label>
          );
        })}
      </div>

      <div className="cpr-btn-row no-print">
        <button type="button" className="cpr-btn" onClick={handleDownloadCsv}>
          Export official notices CSV
        </button>
        <button
          type="button"
          className="cpr-btn cpr-btn--secondary"
          onClick={() => {
            if (typeof window !== 'undefined' && typeof window.print === 'function') {
              window.print();
            }
          }}
        >
          Print privacy-safe summary
        </button>
        <button type="button" className="cpr-btn cpr-btn--danger" onClick={onResetWorkspace}>
          Clear local workspace data
        </button>
      </div>

      {exportStatus && (
        <div className="cpr-banner cpr-banner--success" role="status" aria-live="polite">
          {exportStatus}
        </div>
      )}
    </section>
  );
}

export function SourcesDirectoryPanel() {
  const list = Object.values(AUTHORITIES);
  return (
    <section className="cpr-panel" aria-labelledby="cpr-sources-heading">
      <h2 id="cpr-sources-heading">Official Authorities &amp; Source Directory</h2>
      <p className="cpr-muted">
        External regulator portals, verification dates, and explicit notes where fees or deadlines
        vary and must be checked directly on the official portal.
      </p>
      <div className="cpr-card-list">
        {list.map((auth) => (
          <article key={auth.id} className="cpr-card">
            <div className="cpr-badge-row">
              <span className="cpr-badge cpr-badge--official">{auth.shortCode}</span>
              <span className="cpr-badge cpr-badge--neutral">
                {formatLabel(auth.jurisdictionScope)}
              </span>
              <span className="cpr-badge cpr-badge--neutral">
                Verified: {auth.verificationDate || 'Missing'}
              </span>
            </div>
            <h3>{auth.name}</h3>
            <p className="cpr-muted">{auth.mandate}</p>
            <div className="cpr-meta-grid">
              <div>
                <strong>Helpline:</strong> {auth.helpline || 'Not specified'}
              </div>
              <div>
                <strong>Deadlines:</strong> {auth.deadlineNote}
              </div>
            </div>
            <SafeExternalLink href={auth.officialPortalUrl}>
              Visit {auth.shortCode} official portal
            </SafeExternalLink>
          </article>
        ))}
      </div>
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="cpr-panel" aria-labelledby="cpr-glossary-heading">
      <h2 id="cpr-glossary-heading">Plain-Language Glossary</h2>
      <div className="cpr-card-list">
        {GLOSSARY_ITEMS.map((item) => (
          <article key={item.id} className="cpr-card">
            <h3>{item.term}</h3>
            <p>{item.plainMeaning}</p>
            <p className="cpr-muted">
              <strong>Why it matters:</strong> {item.whyItMatters}
            </p>
            <SafeExternalLink href={item.sourceUrl}>{item.sourceLabel}</SafeExternalLink>
          </article>
        ))}
      </div>
    </section>
  );
}
