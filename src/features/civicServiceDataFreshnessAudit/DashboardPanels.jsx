import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CIVIC_SERVICES,
  GLOSSARY_TERMS,
  JURISDICTIONS,
  RELATED_INTERNAL_LINKS,
} from './catalog.js';
import {
  AUDIT_STATUS,
  AUDIT_STATUS_META,
  LINK_CHECK_OUTCOMES,
  REVIEWER_ROLES,
  REVIEW_QUEUE_STATES,
  safeExternalOfficialUrl,
} from './schema.js';
import {
  prioritizeReviewQueue,
  validateCorrectionDraftInput,
  validateEvidenceSnapshotInput,
  validateReviewTransition,
} from './engine.js';

function StatusBadge({ status }) {
  const meta = AUDIT_STATUS_META[status] || AUDIT_STATUS_META.missing_source;
  return (
    <span className={`fa-badge fa-badge--${meta.tone}`} data-status={status}>
      {meta.shortLabel}
    </span>
  );
}

function OfficialSourceLink({ source }) {
  if (!source) {
    return (
      <span className="fa-missing-text">
        No official source linked (missing / unverified).
      </span>
    );
  }
  const safeUrl = safeExternalOfficialUrl(source.url);
  if (!safeUrl) {
    return (
      <span className="fa-missing-text">
        Source URL failed official HTTPS domain validation.
      </span>
    );
  }
  return (
    <a
      href={safeUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="fa-official-link"
    >
      {source.title} <span aria-hidden="true">↗</span>
      <span className="fa-sr-only"> (opens official portal in a new tab)</span>
    </a>
  );
}

function RuleCard({ item }) {
  const source = item.source;
  return (
    <article className="fa-card" data-rule-id={item.id}>
      <div className="fa-card__top">
        <div className="fa-chip-row">
          <span className="fa-chip">{item.jurisdictionCode}</span>
          <span className="fa-chip fa-chip--muted">{item.attribute.replace(/_/g, ' ')}</span>
          <StatusBadge status={item.effectiveStatus} />
        </div>
        <span className="fa-priority" title="Deterministic triage priority score (not a public trust rating)">
          Priority {item.priorityScore}
        </span>
      </div>

      <h3 className="fa-card__title">{item.label}</h3>

      <p className="fa-card__value">
        <strong>Published value: </strong>
        {item.hasMissingValue ? (
          <span className="fa-missing-text">
            Not verified / missing from official source (no value invented).
          </span>
        ) : (
          <span>{item.displayValue}</span>
        )}
      </p>

      <p className="fa-card__text">{item.plainExplanation}</p>

      <dl className="fa-meta-grid">
        <div>
          <dt>Issuing authority</dt>
          <dd>{item.authorityName || 'Not verified'}</dd>
        </div>
        <div>
          <dt>Last verified date</dt>
          <dd>
            {item.lastVerifiedDate || source?.lastVerifiedDate || 'No verified date on file'}
            {item.ageDays !== null && item.ageDays >= 0 ? ` (${item.ageDays} days ago)` : ''}
          </dd>
        </div>
        <div>
          <dt>Official source</dt>
          <dd>
            <OfficialSourceLink source={source} />
          </dd>
        </div>
        <div>
          <dt>Recorded link check</dt>
          <dd>
            {source ? (
              <span>
                <code>{source.lastCheckOutcome}</code>
                {source.httpStatus ? ` (HTTP ${source.httpStatus})` : ''} on{' '}
                {source.lastCheckedDate || 'unknown date'} — snapshot only
              </span>
            ) : (
              <span className="fa-missing-text">Not checked</span>
            )}
          </dd>
        </div>
      </dl>

      {item.requiresCitizenWarning && item.citizenWarningText && (
        <div
          className={`fa-inline-alert fa-inline-alert--${item.statusMeta.tone}`}
          role="note"
        >
          <strong>Citizen-facing notice: </strong>
          {item.citizenWarningText}
        </div>
      )}

      <p className="fa-followup">
        <strong>Follow-up step: </strong>
        {item.followUpStep}
      </p>
    </article>
  );
}

export function OverviewRoutingPanel({
  plan,
  jurisdictionCode,
  onJurisdictionChange,
  serviceId,
  onServiceChange,
  referenceDate,
  onReferenceDateChange,
  customJurisdiction,
  onCustomJurisdictionChange,
  copy,
}) {
  const { summary } = plan;
  const safePortalUrl = safeExternalOfficialUrl(plan.resolvedJurisdiction.portalUrl);
  const safeGrievanceUrl = safeExternalOfficialUrl(plan.resolvedJurisdiction.grievancePortalUrl);

  return (
    <section aria-labelledby="fa-overview-heading" className="fa-panel">
      <div className="fa-section-header">
        <h2 id="fa-overview-heading">Summary metrics &amp; jurisdiction-aware routing</h2>
        <span className="fa-snapshot-pill">{copy.labels.noLiveStatus}</span>
      </div>

      <div className="fa-kpi-grid" role="list" aria-label="Audit summary metrics">
        <div className="fa-kpi" role="listitem">
          <span className="fa-kpi__num">{summary.totalRules}</span>
          <span className="fa-kpi__label">Tracked rule details</span>
        </div>
        <div className="fa-kpi fa-kpi--danger" role="listitem">
          <span className="fa-kpi__num">{summary.byStatus.broken_link}</span>
          <span className="fa-kpi__label">Broken links (recorded)</span>
        </div>
        <div className="fa-kpi fa-kpi--danger" role="listitem">
          <span className="fa-kpi__num">{summary.conflictGroupCount}</span>
          <span className="fa-kpi__label">Conflict groups</span>
        </div>
        <div className="fa-kpi fa-kpi--warning" role="listitem">
          <span className="fa-kpi__num">{summary.byStatus.stale + summary.byStatus.expired}</span>
          <span className="fa-kpi__label">Stale or expired</span>
        </div>
        <div className="fa-kpi fa-kpi--warning" role="listitem">
          <span className="fa-kpi__num">{summary.missingValueCount}</span>
          <span className="fa-kpi__label">Missing / withheld values</span>
        </div>
        <div className="fa-kpi" role="listitem">
          <span className="fa-kpi__num">{summary.openQueueCount}</span>
          <span className="fa-kpi__label">Open review items</span>
        </div>
      </div>

      <div className="fa-controls-grid">
        <div className="fa-field">
          <label htmlFor="fa-jurisdiction-select">{copy.labels.jurisdiction}</label>
          <select
            id="fa-jurisdiction-select"
            value={jurisdictionCode}
            onChange={(e) => onJurisdictionChange(e.target.value)}
          >
            {JURISDICTIONS.map((j) => (
              <option key={j.code} value={j.code}>
                {j.name} ({j.code})
              </option>
            ))}
            <option value="CUSTOM">Other / unverified code (test fallback)</option>
          </select>
        </div>

        {jurisdictionCode === 'CUSTOM' && (
          <div className="fa-field">
            <label htmlFor="fa-custom-jurisdiction">Custom code (e.g., XX)</label>
            <input
              id="fa-custom-jurisdiction"
              type="text"
              maxLength={12}
              value={customJurisdiction}
              onChange={(e) => onCustomJurisdictionChange(e.target.value)}
              placeholder="e.g., KL or XX"
            />
          </div>
        )}

        <div className="fa-field">
          <label htmlFor="fa-service-select">{copy.labels.service}</label>
          <select
            id="fa-service-select"
            value={serviceId}
            onChange={(e) => onServiceChange(e.target.value)}
          >
            <option value="all">All tracked civic services</option>
            {CIVIC_SERVICES.map((svc) => (
              <option key={svc.id} value={svc.id}>
                {svc.name}
              </option>
            ))}
          </select>
        </div>

        <div className="fa-field">
          <label htmlFor="fa-ref-date">{copy.labels.referenceDate}</label>
          <input
            id="fa-ref-date"
            type="date"
            value={referenceDate}
            onChange={(e) => onReferenceDateChange(e.target.value)}
          />
        </div>
      </div>

      {plan.unknownJurisdictionFallback && (
        <div className="fa-inline-alert fa-inline-alert--warning" role="status">
          <strong>Jurisdiction fallback active:</strong> Code{' '}
          <code>{plan.requestedJurisdictionCode}</code> is not yet covered in this catalog. Showing
          Central / Union baseline rules instead of guessing state-specific fees or deadlines.
        </div>
      )}

      <div className="fa-routing-box">
        <h3>
          Routing: {plan.resolvedJurisdiction.name} ({plan.resolvedJurisdiction.code})
        </h3>
        <p>{plan.resolvedJurisdiction.serviceDeliveryNote}</p>
        <p>
          <strong>Lead authority:</strong> {plan.resolvedJurisdiction.authorityLead}
        </p>
        <div className="fa-link-row">
          {safePortalUrl && (
            <a href={safePortalUrl} target="_blank" rel="noopener noreferrer" className="fa-btn fa-btn--secondary">
              {plan.resolvedJurisdiction.portalName} ↗
            </a>
          )}
          {safeGrievanceUrl && (
            <a href={safeGrievanceUrl} target="_blank" rel="noopener noreferrer" className="fa-btn fa-btn--secondary">
              {plan.resolvedJurisdiction.grievancePortalName} ↗
            </a>
          )}
        </div>
        {plan.service && (
          <p className="fa-card__text">
            <strong>Selected service scope ({plan.service.name}):</strong> {plan.service.plainSummary}
          </p>
        )}
      </div>

      <h3>Primary rules for this route ({plan.primaryItems.length})</h3>
      {plan.primaryItems.length === 0 ? (
        <EmptyState
          compact
          title="No state-specific rules indexed for this filter"
          message="No rule entries match the selected jurisdiction and service combination yet. Refer to the Central baseline references below or open Sources & Follow-Up to draft a missing-source report."
        />
      ) : (
        <div className="fa-card-grid">
          {plan.primaryItems.map((item) => (
            <RuleCard key={item.id} item={item} />
          ))}
        </div>
      )}

      {plan.centralFallbackItems.length > 0 && (
        <>
          <h3>Central / Union baseline references ({plan.centralFallbackItems.length})</h3>
          <div className="fa-card-grid">
            {plan.centralFallbackItems.map((item) => (
              <RuleCard key={`fallback-${item.id}`} item={item} />
            ))}
          </div>
        </>
      )}

      <div className="fa-callout">
        <h3>Recommended follow-up steps</h3>
        <ol>
          {plan.followUpSteps.map((step, idx) => (
            <li key={idx}>{step}</li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function ReviewQueuePanel({
  dataset,
  onSaveDecision,
  referenceDate,
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [queueFilter, setQueueFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(() => dataset.items[0]?.id || '');

  const [nextStatus, setNextStatus] = useState('in_review');
  const [reviewerRole, setReviewerRole] = useState('auditor');
  const [reviewerAlias, setReviewerAlias] = useState('local-auditor');
  const [verifiedSourceUrl, setVerifiedSourceUrl] = useState('');
  const [rationale, setRationale] = useState('');
  const [formErrors, setFormErrors] = useState([]);
  const [formSuccess, setFormSuccess] = useState('');

  const filteredQueue = useMemo(
    () =>
      prioritizeReviewQueue(dataset.items, {
        status: statusFilter,
        jurisdiction: jurisdictionFilter,
        queueState: queueFilter,
        search,
      }),
    [dataset.items, statusFilter, jurisdictionFilter, queueFilter, search],
  );

  const selectedItem =
    filteredQueue.find((i) => i.id === selectedId) ||
    dataset.items.find((i) => i.id === selectedId) ||
    filteredQueue[0] ||
    null;

  const handleSelectItem = (item) => {
    setSelectedId(item.id);
    setNextStatus(item.queueState === 'verified_resolved' ? 'in_review' : item.queueState);
    setVerifiedSourceUrl(item.source?.url || '');
    setFormErrors([]);
    setFormSuccess('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFormErrors([]);
    setFormSuccess('');
    const result = validateReviewTransition({
      item: selectedItem,
      currentStatus: selectedItem?.queueState,
      nextStatus,
      reviewerRole,
      reviewerAlias,
      rationale,
      verifiedSourceUrl,
      referenceDate,
    });
    if (!result.ok) {
      setFormErrors(result.errors);
      return;
    }
    onSaveDecision(selectedItem, result.decision);
    const redactedCount = result.decision.redactions.reduce((sum, r) => sum + r.count, 0);
    setFormSuccess(
      `Saved local review decision "${nextStatus}" for ${selectedItem.label}.` +
        (redactedCount > 0 ? ` (${redactedCount} sensitive item(s) auto-redacted.)` : ''),
    );
    setRationale('');
  };

  const resetFilters = () => {
    setStatusFilter('all');
    setJurisdictionFilter('all');
    setQueueFilter('all');
    setSearch('');
  };

  return (
    <section aria-labelledby="fa-queue-heading" className="fa-panel">
      <div className="fa-section-header">
        <h2 id="fa-queue-heading">Human review queue</h2>
        <span className="fa-snapshot-pill">Local-only triage — no auto-publish</span>
      </div>

      <div className="fa-controls-grid">
        <div className="fa-field">
          <label htmlFor="fa-q-status">Freshness / health status</label>
          <select id="fa-q-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            {Object.values(AUDIT_STATUS).map((s) => (
              <option key={s} value={s}>
                {AUDIT_STATUS_META[s].label}
              </option>
            ))}
          </select>
        </div>
        <div className="fa-field">
          <label htmlFor="fa-q-jurisdiction">Jurisdiction</label>
          <select
            id="fa-q-jurisdiction"
            value={jurisdictionFilter}
            onChange={(e) => setJurisdictionFilter(e.target.value)}
          >
            <option value="all">All jurisdictions</option>
            {JURISDICTIONS.map((j) => (
              <option key={j.code} value={j.code}>
                {j.name} ({j.code})
              </option>
            ))}
          </select>
        </div>
        <div className="fa-field">
          <label htmlFor="fa-q-state">Queue workflow state</label>
          <select id="fa-q-state" value={queueFilter} onChange={(e) => setQueueFilter(e.target.value)}>
            <option value="all">All queue states</option>
            <option value="actionable">Actionable only (hide resolved/dismissed)</option>
            {REVIEW_QUEUE_STATES.map((st) => (
              <option key={st} value={st}>
                {st.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </div>
        <div className="fa-field">
          <label htmlFor="fa-q-search">Search</label>
          <input
            id="fa-q-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by rule, URL, or authority"
          />
        </div>
      </div>

      {filteredQueue.length === 0 ? (
        <EmptyState
          compact
          title="No queue items match your filters"
          message="Try clearing search text or widening the status and jurisdiction filters."
          actionLabel="Reset filters"
          onAction={resetFilters}
        />
      ) : (
        <div className="fa-split-layout">
          <div className="fa-queue-list" role="region" aria-label="Prioritized review queue items">
            <p className="fa-muted">{filteredQueue.length} item(s) sorted by deterministic triage priority.</p>
            <ul className="fa-list-plain">
              {filteredQueue.map((item) => {
                const isSelected = selectedItem?.id === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`fa-queue-item${isSelected ? ' fa-queue-item--active' : ''}`}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectItem(item)}
                    >
                      <div className="fa-chip-row">
                        <span className="fa-chip">{item.jurisdictionCode}</span>
                        <StatusBadge status={item.effectiveStatus} />
                        <span className="fa-chip fa-chip--muted">{item.queueState.replace(/_/g, ' ')}</span>
                      </div>
                      <span className="fa-queue-item__title">{item.label}</span>
                      <span className="fa-queue-item__meta">
                        Priority {item.priorityScore} · Last verified:{' '}
                        {item.lastVerifiedDate || item.source?.lastVerifiedDate || 'none'}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="fa-queue-detail">
            {selectedItem && (
              <>
                <RuleCard item={selectedItem} />

                <form className="fa-form" onSubmit={handleSubmit} noValidate>
                  <h3>Record local review decision</h3>
                  <p className="fa-muted">
                    Decisions are saved in your browser only and never auto-publish changes to live guidance.
                  </p>

                  {formErrors.length > 0 && (
                    <div className="fa-inline-alert fa-inline-alert--danger" role="alert">
                      <strong>Please fix the following:</strong>
                      <ul>
                        {formErrors.map((err, idx) => (
                          <li key={idx}>{err}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {formSuccess && (
                    <div className="fa-inline-alert fa-inline-alert--success" role="status">
                      {formSuccess}
                    </div>
                  )}

                  <div className="fa-controls-grid">
                    <div className="fa-field">
                      <label htmlFor="fa-rev-status">Next queue state</label>
                      <select id="fa-rev-status" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                        {REVIEW_QUEUE_STATES.map((st) => (
                          <option key={st} value={st}>
                            {st.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="fa-field">
                      <label htmlFor="fa-rev-role">Reviewer role</label>
                      <select id="fa-rev-role" value={reviewerRole} onChange={(e) => setReviewerRole(e.target.value)}>
                        {REVIEWER_ROLES.map((role) => (
                          <option key={role} value={role}>
                            {role.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="fa-field">
                      <label htmlFor="fa-rev-alias">Reviewer alias (no PII)</label>
                      <input
                        id="fa-rev-alias"
                        type="text"
                        value={reviewerAlias}
                        onChange={(e) => setReviewerAlias(e.target.value)}
                        maxLength={40}
                      />
                    </div>
                  </div>

                  <div className="fa-field">
                    <label htmlFor="fa-rev-url">Verified official HTTPS URL (required to resolve)</label>
                    <input
                      id="fa-rev-url"
                      type="url"
                      value={verifiedSourceUrl}
                      onChange={(e) => setVerifiedSourceUrl(e.target.value)}
                      placeholder="https://example.gov.in/notification"
                    />
                  </div>

                  <div className="fa-field">
                    <label htmlFor="fa-rev-rationale">Review rationale (sensitive values auto-redacted)</label>
                    <textarea
                      id="fa-rev-rationale"
                      rows={3}
                      value={rationale}
                      onChange={(e) => setRationale(e.target.value)}
                      placeholder="State what was checked on the official notification and why this status applies."
                    />
                  </div>

                  <button type="submit" className="fa-btn fa-btn--primary">
                    Save local review decision
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export function ConflictsAndStalePanel({ dataset }) {
  const flaggedItems = dataset.items.filter(
    (item) =>
      item.effectiveStatus === AUDIT_STATUS.BROKEN_LINK ||
      item.effectiveStatus === AUDIT_STATUS.EXPIRED ||
      item.effectiveStatus === AUDIT_STATUS.STALE ||
      item.effectiveStatus === AUDIT_STATUS.MISSING_SOURCE ||
      item.effectiveStatus === AUDIT_STATUS.UNAVAILABLE,
  );

  return (
    <section aria-labelledby="fa-conflicts-heading" className="fa-panel">
      <div className="fa-section-header">
        <h2 id="fa-conflicts-heading">Conflicting official details &amp; stale records</h2>
        <span className="fa-snapshot-pill">Never auto-reconciled</span>
      </div>

      <p className="fa-muted">
        When two official sources disagree, both entries stay visible side by side until a human
        reviewer verifies the active order. Missing or broken-link values are never guessed.
      </p>

      <h3>Active conflict groups ({dataset.conflictGroups.length})</h3>
      {dataset.conflictGroups.length === 0 ? (
        <EmptyState
          compact
          title="No conflicting rule groups detected"
          message="All linked rule entries in this dataset currently have non-conflicting values."
        />
      ) : (
        <div className="fa-conflict-stack">
          {dataset.conflictGroups.map((group) => (
            <article key={group.key} className="fa-conflict-group">
              <div className="fa-chip-row">
                <span className="fa-chip">{group.jurisdictionCode}</span>
                <span className="fa-chip fa-chip--muted">{group.serviceId.replace(/_/g, ' ')}</span>
                <span className="fa-chip fa-chip--muted">{group.attribute}</span>
                <StatusBadge status={AUDIT_STATUS.CONFLICTING} />
              </div>
              <h4>{group.reason}</h4>
              <div className="fa-conflict-compare">
                {group.items.map((raw) => {
                  const enriched = dataset.items.find((i) => i.id === raw.id) || raw;
                  return (
                    <div key={enriched.id} className="fa-conflict-side">
                      <h5>{enriched.label}</h5>
                      <p>
                        <strong>Stated value: </strong>
                        {enriched.displayValue || (
                          <span className="fa-missing-text">Missing / not verified</span>
                        )}
                      </p>
                      <p>
                        <strong>Last verified: </strong>
                        {enriched.lastVerifiedDate || enriched.source?.lastVerifiedDate || 'none'}
                        {enriched.expired ? ' (Expired circular)' : ''}
                      </p>
                      <p>
                        <strong>Official source: </strong>
                        <OfficialSourceLink source={enriched.source} />
                      </p>
                    </div>
                  );
                })}
              </div>
            </article>
          ))}
        </div>
      )}

      <h3>Broken, expired, missing, unavailable, and stale entries ({flaggedItems.length})</h3>
      {flaggedItems.length === 0 ? (
        <EmptyState
          compact
          title="No stale or broken entries"
          message="All rules are currently fresh as of the selected audit reference date."
        />
      ) : (
        <div className="fa-card-grid">
          {flaggedItems.map((item) => (
            <RuleCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </section>
  );
}

export function EvidenceSnapshotsPanel({
  dataset,
  snapshots,
  auditLog,
  onAddSnapshot,
  referenceDate,
}) {
  const [itemId, setItemId] = useState(() => dataset.items[0]?.id || '');
  const [sourceUrl, setSourceUrl] = useState(() => dataset.items[0]?.source?.url || 'https://www.india.gov.in/');
  const [snapshotDate, setSnapshotDate] = useState(referenceDate);
  const [checkOutcome, setCheckOutcome] = useState('ok_200');
  const [httpStatus, setHttpStatus] = useState('200');
  const [checksumNote, setChecksumNote] = useState('');
  const [capturedByAlias, setCapturedByAlias] = useState('local-auditor');
  const [excerpt, setExcerpt] = useState('');
  const [errors, setErrors] = useState([]);
  const [success, setSuccess] = useState('');

  const handleItemChange = (nextId) => {
    setItemId(nextId);
    const match = dataset.items.find((i) => i.id === nextId);
    if (match?.source?.url) setSourceUrl(match.source.url);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrors([]);
    setSuccess('');
    const matched = dataset.items.find((i) => i.id === itemId);
    const result = validateEvidenceSnapshotInput({
      itemId,
      ruleId: itemId,
      jurisdictionCode: matched?.jurisdictionCode || 'IN',
      sourceUrl,
      snapshotDate,
      checkOutcome,
      httpStatus,
      checksumNote,
      excerpt,
      capturedByAlias,
    });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    onAddSnapshot(result.snapshot);
    const redacted = result.redactions.reduce((sum, r) => sum + r.count, 0);
    setSuccess(
      'Evidence snapshot saved locally in this browser.' +
        (redacted > 0 ? ` ${redacted} sensitive identifier(s) were automatically redacted.` : ''),
    );
    setExcerpt('');
    setChecksumNote('');
  };

  return (
    <section aria-labelledby="fa-snapshots-heading" className="fa-panel">
      <div className="fa-section-header">
        <h2 id="fa-snapshots-heading">Evidence snapshots &amp; local audit log</h2>
        <span className="fa-snapshot-pill">PII auto-scrubbed · local only</span>
      </div>

      <form className="fa-form" onSubmit={handleSubmit} noValidate>
        <h3>Capture manual verification snapshot</h3>
        <p className="fa-muted">
          Record what you observed on an official government portal. Do not paste citizen Aadhaar,
          PAN, phone numbers, emails, bank numbers, or personal application PDFs.
        </p>

        {errors.length > 0 && (
          <div className="fa-inline-alert fa-inline-alert--danger" role="alert">
            <ul>
              {errors.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          </div>
        )}
        {success && (
          <div className="fa-inline-alert fa-inline-alert--success" role="status">
            {success}
          </div>
        )}

        <div className="fa-controls-grid">
          <div className="fa-field">
            <label htmlFor="fa-snap-item">Linked rule item</label>
            <select id="fa-snap-item" value={itemId} onChange={(e) => handleItemChange(e.target.value)}>
              {dataset.items.map((item) => (
                <option key={item.id} value={item.id}>
                  [{item.jurisdictionCode}] {item.label}
                </option>
              ))}
            </select>
          </div>
          <div className="fa-field">
            <label htmlFor="fa-snap-date">Snapshot date</label>
            <input
              id="fa-snap-date"
              type="date"
              value={snapshotDate}
              onChange={(e) => setSnapshotDate(e.target.value)}
            />
          </div>
          <div className="fa-field">
            <label htmlFor="fa-snap-outcome">Observed outcome</label>
            <select id="fa-snap-outcome" value={checkOutcome} onChange={(e) => setCheckOutcome(e.target.value)}>
              {LINK_CHECK_OUTCOMES.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
          <div className="fa-field">
            <label htmlFor="fa-snap-http">HTTP status (optional)</label>
            <input
              id="fa-snap-http"
              type="number"
              min="100"
              max="599"
              value={httpStatus}
              onChange={(e) => setHttpStatus(e.target.value)}
              placeholder="200, 404, 504"
            />
          </div>
        </div>

        <div className="fa-controls-grid">
          <div className="fa-field">
            <label htmlFor="fa-snap-url">Official HTTPS URL</label>
            <input
              id="fa-snap-url"
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://portal.gov.in/notice.pdf"
            />
          </div>
          <div className="fa-field">
            <label htmlFor="fa-snap-checksum">Checksum / reference note (optional)</label>
            <input
              id="fa-snap-checksum"
              type="text"
              value={checksumNote}
              onChange={(e) => setChecksumNote(e.target.value)}
              placeholder="e.g., sha256:8f41c2d9"
            />
          </div>
          <div className="fa-field">
            <label htmlFor="fa-snap-alias">Captured by alias</label>
            <input
              id="fa-snap-alias"
              type="text"
              value={capturedByAlias}
              onChange={(e) => setCapturedByAlias(e.target.value)}
              maxLength={40}
            />
          </div>
        </div>

        <div className="fa-field">
          <label htmlFor="fa-snap-excerpt">Public excerpt / verification note</label>
          <textarea
            id="fa-snap-excerpt"
            rows={3}
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            placeholder="Summarize the official circular clause, date, fee, or HTTP error observed."
          />
        </div>

        <button type="submit" className="fa-btn fa-btn--primary">
          Save evidence snapshot locally
        </button>
      </form>

      <h3>Recorded snapshots ({snapshots.length})</h3>
      {snapshots.length === 0 ? (
        <EmptyState compact title="No evidence snapshots saved yet" message="Add a manual verification snapshot above to keep an audit trail." />
      ) : (
        <div className="fa-card-grid">
          {snapshots.map((snap) => {
            const safeUrl = safeExternalOfficialUrl(snap.sourceUrl);
            return (
              <article key={snap.id} className="fa-card">
                <div className="fa-chip-row">
                  <span className="fa-chip">{snap.jurisdictionCode}</span>
                  <span className="fa-chip fa-chip--muted">{snap.checkOutcome}</span>
                  {snap.httpStatus ? <span className="fa-chip fa-chip--muted">HTTP {snap.httpStatus}</span> : null}
                </div>
                <p className="fa-card__text">
                  <strong>Rule ID:</strong> <code>{snap.itemId}</code> · <strong>Date:</strong>{' '}
                  {snap.snapshotDate} · <strong>By:</strong> {snap.capturedByAlias}
                </p>
                {safeUrl && (
                  <p className="fa-card__text">
                    <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="fa-official-link">
                      {safeUrl} ↗
                    </a>
                  </p>
                )}
                {snap.checksumNote && (
                  <p className="fa-card__text">
                    <strong>Checksum note:</strong> <code>{snap.checksumNote}</code>
                  </p>
                )}
                <p className="fa-card__text">{snap.excerpt}</p>
                {snap.redactedCount > 0 && (
                  <p className="fa-muted">Auto-redacted {snap.redactedCount} sensitive pattern(s).</p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {auditLog.length > 0 && (
        <div className="fa-callout">
          <h3>Session &amp; local audit log ({auditLog.length})</h3>
          <ul className="fa-list-plain">
            {auditLog.slice(0, 12).map((evt) => (
              <li key={evt.id} className="fa-log-row">
                <code>{evt.timestamp}</code> — <strong>{evt.action}</strong> ({evt.actorAlias}):{' '}
                {evt.summary}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function ChecklistsAndWarningsPanel({
  plan,
  checkedChecklistIds,
  onToggleChecklist,
  onClearChecklists,
}) {
  const [selectedWarningId, setSelectedWarningId] = useState(
    () => plan.warnings[0]?.itemId || '',
  );
  const [copyStatus, setCopyStatus] = useState('');

  const allChecklist = [...plan.auditorChecklist, ...plan.citizenChecklist];
  const checkedSet = new Set(checkedChecklistIds);
  const doneCount = allChecklist.filter((c) => checkedSet.has(c.id)).length;
  const pct = allChecklist.length ? Math.round((doneCount / allChecklist.length) * 100) : 0;

  const activeWarning =
    plan.warnings.find((w) => w.itemId === selectedWarningId) || plan.warnings[0] || null;

  const handleCopyWarning = async () => {
    if (!activeWarning) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(activeWarning.text);
        setCopyStatus('Citizen-facing warning copied to clipboard.');
      } else {
        setCopyStatus('Clipboard API unavailable — select and copy the notice text manually.');
      }
    } catch {
      setCopyStatus('Unable to copy automatically — select and copy the notice text manually.');
    }
  };

  return (
    <section aria-labelledby="fa-checklists-heading" className="fa-panel">
      <div className="fa-section-header">
        <h2 id="fa-checklists-heading">Verification checklists &amp; citizen-facing warnings</h2>
        <span className="fa-snapshot-pill">
          {doneCount}/{allChecklist.length} checked ({pct}%)
        </span>
      </div>

      <div className="fa-progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Checklist completion">
        <div className="fa-progress__fill" style={{ width: `${pct}%` }} />
      </div>

      <div className="fa-split-layout">
        <div>
          <h3>Auditor verification checklist</h3>
          <ul className="fa-checklist">
            {plan.auditorChecklist.map((item) => (
              <li key={item.id}>
                <label className="fa-check-label">
                  <input
                    type="checkbox"
                    checked={checkedSet.has(item.id)}
                    onChange={() => onToggleChecklist(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>
                    <span className="fa-check-detail">{item.detail}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Citizen readiness checklist</h3>
          <ul className="fa-checklist">
            {plan.citizenChecklist.map((item) => (
              <li key={item.id}>
                <label className="fa-check-label">
                  <input
                    type="checkbox"
                    checked={checkedSet.has(item.id)}
                    onChange={() => onToggleChecklist(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>
                    <span className="fa-check-detail">{item.detail}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="fa-link-row">
        <button type="button" className="fa-btn fa-btn--secondary" onClick={onClearChecklists}>
          Reset checklist progress
        </button>
      </div>

      <div className="fa-callout">
        <h3>Citizen-facing warning preview ({plan.warnings.length} for selected route)</h3>
        {plan.warnings.length === 0 ? (
          <p className="fa-muted">
            No warning banners are triggered for the currently selected jurisdiction and service route.
          </p>
        ) : (
          <>
            <div className="fa-field">
              <label htmlFor="fa-warning-select">Select warning to preview</label>
              <select
                id="fa-warning-select"
                value={activeWarning?.itemId || ''}
                onChange={(e) => {
                  setSelectedWarningId(e.target.value);
                  setCopyStatus('');
                }}
              >
                {plan.warnings.map((w) => (
                  <option key={w.itemId} value={w.itemId}>
                    [{w.status}] {w.itemId}
                  </option>
                ))}
              </select>
            </div>
            {activeWarning && (
              <div
                className={`fa-inline-alert fa-inline-alert--${
                  activeWarning.level === 'high' ? 'danger' : 'warning'
                }`}
                role="region"
                aria-label="Preview of citizen-facing warning banner"
              >
                <p style={{ margin: 0 }}>{activeWarning.text}</p>
              </div>
            )}
            <div className="fa-link-row">
              <button type="button" className="fa-btn fa-btn--primary" onClick={handleCopyWarning}>
                Copy plain-language warning
              </button>
              {copyStatus && (
                <span role="status" className="fa-muted">
                  {copyStatus}
                </span>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

export function SourcesAndFollowUpPanel({
  dataset,
  correctionDrafts,
  onAddDraft,
  referenceDate,
}) {
  const [jurisdictionCode, setJurisdictionCode] = useState('MH');
  const [serviceId, setServiceId] = useState('income_certificate');
  const [issueType, setIssueType] = useState('broken_link');
  const [sourceUrl, setSourceUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState([]);
  const [success, setSuccess] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrors([]);
    setSuccess('');
    const result = validateCorrectionDraftInput({
      jurisdictionCode,
      serviceId,
      issueType,
      sourceUrl,
      summary,
      referenceDate,
    });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    onAddDraft(result.draft);
    const redacted = result.redactions.reduce((sum, r) => sum + r.count, 0);
    setSuccess(
      'Correction report draft saved locally (not submitted to any external service).' +
        (redacted > 0 ? ` ${redacted} sensitive pattern(s) auto-redacted.` : ''),
    );
    setSummary('');
    setSourceUrl('');
  };

  return (
    <section aria-labelledby="fa-sources-heading" className="fa-panel">
      <div className="fa-section-header">
        <h2 id="fa-sources-heading">Official source directory, update process &amp; glossary</h2>
        <span className="fa-snapshot-pill">{dataset.sources.length} tracked sources</span>
      </div>

      <div className="fa-table-wrap" role="region" aria-label="Official source directory table">
        <table className="fa-table">
          <thead>
            <tr>
              <th>Jurisdiction</th>
              <th>Source &amp; Publisher</th>
              <th>Status</th>
              <th>Last Verified</th>
              <th>Recorded Check</th>
            </tr>
          </thead>
          <tbody>
            {dataset.sources.map((src) => (
              <tr key={src.id}>
                <td>
                  <span className="fa-chip">{src.jurisdictionCode}</span>
                </td>
                <td>
                  <OfficialSourceLink source={src} />
                  <div className="fa-muted">{src.publisher}</div>
                  {src.validUntil && (
                    <div className="fa-muted">Valid until: {src.validUntil}</div>
                  )}
                </td>
                <td>
                  <StatusBadge status={src.effectiveStatus} />
                </td>
                <td>{src.lastVerifiedDate || 'Missing'}</td>
                <td>
                  <code>{src.lastCheckOutcome}</code>
                  {src.httpStatus ? ` (${src.httpStatus})` : ''}
                  <div className="fa-muted">{src.lastCheckedDate || 'Date unknown'}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form className="fa-form" onSubmit={handleSubmit} noValidate>
        <h3>Draft a local source correction note</h3>
        <p className="fa-muted">
          Prepare a privacy-scrubbed note to attach to a repository issue or PR. Saved locally only.
        </p>

        {errors.length > 0 && (
          <div className="fa-inline-alert fa-inline-alert--danger" role="alert">
            <ul>
              {errors.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          </div>
        )}
        {success && (
          <div className="fa-inline-alert fa-inline-alert--success" role="status">
            {success}
          </div>
        )}

        <div className="fa-controls-grid">
          <div className="fa-field">
            <label htmlFor="fa-draft-jur">Jurisdiction</label>
            <select id="fa-draft-jur" value={jurisdictionCode} onChange={(e) => setJurisdictionCode(e.target.value)}>
              {JURISDICTIONS.map((j) => (
                <option key={j.code} value={j.code}>
                  {j.name} ({j.code})
                </option>
              ))}
            </select>
          </div>
          <div className="fa-field">
            <label htmlFor="fa-draft-svc">Service</label>
            <select id="fa-draft-svc" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
              {CIVIC_SERVICES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="fa-field">
            <label htmlFor="fa-draft-type">Issue type</label>
            <select id="fa-draft-type" value={issueType} onChange={(e) => setIssueType(e.target.value)}>
              <option value="broken_link">Broken link</option>
              <option value="stale">Stale guidance (&gt;180 days)</option>
              <option value="conflicting">Conflicting details</option>
              <option value="expired">Expired circular</option>
              <option value="missing_source">Missing official source</option>
              <option value="unavailable">Portal unavailable</option>
            </select>
          </div>
        </div>

        <div className="fa-field">
          <label htmlFor="fa-draft-url">Replacement official HTTPS URL (optional)</label>
          <input
            id="fa-draft-url"
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://example.gov.in/updated-order.pdf"
          />
        </div>

        <div className="fa-field">
          <label htmlFor="fa-draft-summary">Discrepancy summary (no PII)</label>
          <textarea
            id="fa-draft-summary"
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Explain what changed, which clause applies, or which link returned 404."
          />
        </div>

        <button type="submit" className="fa-btn fa-btn--primary">
          Save correction draft locally
        </button>

        {correctionDrafts.length > 0 && (
          <div style={{ marginTop: '1rem' }}>
            <h4>Saved drafts ({correctionDrafts.length})</h4>
            <ul className="fa-list-plain">
              {correctionDrafts.map((d) => (
                <li key={d.id} className="fa-log-row">
                  <span className="fa-chip">{d.jurisdictionCode}</span>{' '}
                  <strong>{d.issueType}</strong> ({d.serviceId}): {d.summary}
                </li>
              ))}
            </ul>
          </div>
        )}
      </form>

      <div className="fa-split-layout">
        <div className="fa-callout">
          <h3>Related Civic Help Setu tools</h3>
          <ul className="fa-list-plain">
            {RELATED_INTERNAL_LINKS.map((link) => (
              <li key={link.to} className="fa-related-item">
                <Link to={link.to} className="fa-official-link">
                  {link.label}
                </Link>
                <p className="fa-muted">{link.description}</p>
              </li>
            ))}
          </ul>
        </div>
        <div className="fa-callout">
          <h3>Plain-language glossary</h3>
          <dl className="fa-glossary">
            {GLOSSARY_TERMS.map((item) => (
              <div key={item.term}>
                <dt>{item.term}</dt>
                <dd>{item.definition}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
