/**
 * @file TrackerPanels.jsx
 * @description Accessible, responsive panel views for Issue #7485:
 * Road Excavation Permit and Utility Restoration Accountability Tracker.
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  ACCOUNTABILITY_STAGES_DETAIL,
  DOCUMENT_CHECKLIST,
  GLOSSARY_TERMS,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  AUTHORITY_TIER_LABELS,
  CONFLICT_CATEGORIES,
  LIFECYCLE_STAGES,
  PERMIT_STATUSES,
  RECORD_ORIGIN_TYPES,
  REVIEW_TRANSITIONS,
  ROAD_CUSTODIAN_TYPES,
  UTILITY_TYPES,
} from './schema.js';
import {
  buildExportBundleJson,
  buildFieldReportsCsv,
  evaluatePermitTimeline,
  evaluateSourceFreshness,
} from './engine.js';
import {
  redactSensitiveText,
  sanitizePlainLine,
  validateMaskedRef,
  validateOfficialUrl,
} from './privacy.js';

function SafeExternalLink({ url, label }) {
  const check = validateOfficialUrl(url);
  if (!check.valid || !check.normalizedUrl) {
    return (
      <span className="rexat-badge rexat-badge--missing">
        Official link unavailable
      </span>
    );
  }
  return (
    <a
      href={check.normalizedUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="rexat-ext-link"
    >
      {label}{' '}
      <span className="rexat-ext-note">(leaves Civic Help Setu)</span>
    </a>
  );
}

function StatusBadge({ status, label }) {
  const safeStatus = sanitizePlainLine(status || 'unverified', 32).toLowerCase();
  return (
    <span className={`rexat-badge rexat-badge--${safeStatus}`}>
      {label || safeStatus.replace(/_/g, ' ')}
    </span>
  );
}

function triggerLocalDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(href);
}

export function AccountabilityPathwayPanel({
  jurisdictionId,
  setJurisdictionId,
  roadCustodianType,
  setRoadCustodianType,
  utilityTypeId,
  setUtilityTypeId,
  permitStatusId,
  setPermitStatusId,
  stageId,
  setStageId,
  routingPlan,
}) {
  return (
    <div className="rexat-panel-stack">
      <section className="rexat-card" aria-labelledby="rexat-routing-heading">
        <h2 id="rexat-routing-heading" className="rexat-h2">
          Configure Road &amp; Permit Context
        </h2>
        <p className="rexat-muted">
          Choose the jurisdiction, road owner, utility type, permit status, and observed stage to generate an explainable authority routing path.
        </p>

        <div className="rexat-form-grid">
          <div className="rexat-field">
            <label htmlFor="rexat-jurisdiction">State / City Jurisdiction</label>
            <select
              id="rexat-jurisdiction"
              value={jurisdictionId}
              onChange={(e) => setJurisdictionId(e.target.value)}
            >
              {JURISDICTIONS.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.stateName} — {j.cityLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="rexat-field">
            <label htmlFor="rexat-custodian">Road Custodian / Owner</label>
            <select
              id="rexat-custodian"
              value={roadCustodianType}
              onChange={(e) => setRoadCustodianType(e.target.value)}
            >
              {ROAD_CUSTODIAN_TYPES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="rexat-field">
            <label htmlFor="rexat-utility">Utility Type</label>
            <select
              id="rexat-utility"
              value={utilityTypeId}
              onChange={(e) => setUtilityTypeId(e.target.value)}
            >
              {UTILITY_TYPES.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>

          <div className="rexat-field">
            <label htmlFor="rexat-permit-status">Observed Permit Status</label>
            <select
              id="rexat-permit-status"
              value={permitStatusId}
              onChange={(e) => setPermitStatusId(e.target.value)}
            >
              {PERMIT_STATUSES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="rexat-field">
            <label htmlFor="rexat-stage">Current Lifecycle Stage</label>
            <select
              id="rexat-stage"
              value={stageId}
              onChange={(e) => setStageId(e.target.value)}
            >
              {LIFECYCLE_STAGES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.order}. {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="rexat-card rexat-card--highlight" aria-labelledby="rexat-plan-heading">
        <div className="rexat-card-head">
          <div>
            <h2 id="rexat-plan-heading" className="rexat-h2">
              Explainable Routing Result
            </h2>
            <p className="rexat-muted">
              Primary tier: <strong>{routingPlan.primaryTierLabel}</strong> • Rule version{' '}
              <code>{routingPlan.ruleVersion}</code> • As of{' '}
              <code>{routingPlan.referenceDate}</code>
            </p>
          </div>
          <StatusBadge
            status={
              routingPlan.uncertaintyFlags.length > 0 ? 'partial' : 'verified'
            }
            label={
              routingPlan.uncertaintyFlags.length > 0
                ? `${routingPlan.uncertaintyFlags.length} uncertainty notice(s)`
                : 'Clear routing path'
            }
          />
        </div>

        <div className="rexat-callout rexat-callout--info">
          <strong>Tier Boundary:</strong> {routingPlan.tierBoundaryWarning}
        </div>

        {routingPlan.uncertaintyFlags.length > 0 && (
          <div className="rexat-callout rexat-callout--warn" role="status">
            <strong>Uncertainty &amp; Coverage Limits:</strong>
            <ul className="rexat-list">
              {routingPlan.uncertaintyFlags.map((flag) => (
                <li key={flag.code}>{flag.message}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="rexat-two-col">
          <div>
            <h3 className="rexat-h3">Why this route was selected</h3>
            <ul className="rexat-list">
              {routingPlan.reasoning.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="rexat-h3">Priority citizen verification steps</h3>
            <ul className="rexat-list">
              {routingPlan.priorityActions.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>
        </div>

        <h3 className="rexat-h3">Official External Channels</h3>
        {routingPlan.channels.length === 0 ? (
          <EmptyState
            compact
            title="No verified portal bundled for this combination"
            message="Civic Help Setu does not invent municipal or district links. Confirm your road custodian directly through your official state/ULB office."
          />
        ) : (
          <div className="rexat-channel-grid">
            {routingPlan.channels.map((ch, idx) => (
              <div key={`${ch.tier}-${idx}`} className="rexat-subcard">
                <div className="rexat-row-between">
                  <span className="rexat-tier-tag">
                    {AUTHORITY_TIER_LABELS[ch.tier] || ch.tier}
                  </span>
                  <StatusBadge status={ch.coverageStatus} />
                </div>
                <p className="rexat-subcard-title">{ch.label}</p>
                <p className="rexat-small">{ch.actionNote}</p>
                <SafeExternalLink url={ch.url} label="Open official site" />
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rexat-card" aria-labelledby="rexat-stages-heading">
        <h2 id="rexat-stages-heading" className="rexat-h2">
          7-Stage Excavation &amp; Restoration Accountability Lifecycle
        </h2>
        <ol className="rexat-stage-list">
          {ACCOUNTABILITY_STAGES_DETAIL.map((st) => {
            const isActive = st.id === stageId;
            return (
              <li
                key={st.id}
                className={`rexat-stage-item${isActive ? ' rexat-stage-item--active' : ''}`}
                aria-current={isActive ? 'step' : undefined}
              >
                <div className="rexat-row-between">
                  <strong>{st.title}</strong>
                  {isActive && <StatusBadge status="verified" label="Selected stage" />}
                </div>
                <p className="rexat-small">
                  <strong>Responsible tier:</strong> {st.actor}
                </p>
                <p className="rexat-small">{st.whatToVerify}</p>
                <p className="rexat-small rexat-redflag">
                  <strong>Red flag:</strong> {st.redFlag}
                </p>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

export function PermitReconciliationPanel({
  permitRecords,
  fieldReports,
  referenceDate,
  copy,
}) {
  const [query, setQuery] = useState('');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('ALL');

  const q = query.trim().toLowerCase();

  const filteredPermits = useMemo(
    () =>
      permitRecords.filter((rec) => {
        if (jurisdictionFilter !== 'ALL' && rec.jurisdictionId !== jurisdictionFilter) {
          return false;
        }
        if (!q) return true;
        return (
          rec.permitRef?.toLowerCase().includes(q) ||
          rec.title?.toLowerCase().includes(q) ||
          rec.stretchLabel?.toLowerCase().includes(q) ||
          rec.utilityAgencyLabel?.toLowerCase().includes(q)
        );
      }),
    [permitRecords, jurisdictionFilter, q],
  );

  const filteredReports = useMemo(
    () =>
      fieldReports.filter((rep) => {
        if (jurisdictionFilter !== 'ALL' && rep.jurisdictionId !== jurisdictionFilter) {
          return false;
        }
        if (!q) return true;
        return (
          rep.maskedRef?.toLowerCase().includes(q) ||
          rep.summary?.toLowerCase().includes(q) ||
          rep.surfaceCondition?.toLowerCase().includes(q)
        );
      }),
    [fieldReports, jurisdictionFilter, q],
  );

  return (
    <div className="rexat-panel-stack">
      <section className="rexat-card" aria-label="Filter permits and reports">
        <div className="rexat-form-grid">
          <div className="rexat-field">
            <label htmlFor="rexat-record-search">Search permit ref, stretch, or notes</label>
            <input
              id="rexat-record-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., DEMO-BMC or water"
            />
          </div>
          <div className="rexat-field">
            <label htmlFor="rexat-record-jur">Filter by jurisdiction</label>
            <select
              id="rexat-record-jur"
              value={jurisdictionFilter}
              onChange={(e) => setJurisdictionFilter(e.target.value)}
            >
              <option value="ALL">All jurisdictions</option>
              {JURISDICTIONS.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.stateName} ({j.id})
                </option>
              ))}
            </select>
          </div>
          <div className="rexat-field rexat-field--end">
            <button
              type="button"
              className="rexat-btn rexat-btn--secondary"
              onClick={() => {
                setQuery('');
                setJurisdictionFilter('ALL');
              }}
            >
              Reset filters
            </button>
          </div>
        </div>
      </section>

      <div className="rexat-two-col rexat-two-col--compare">
        <section className="rexat-card rexat-origin-official" aria-labelledby="rexat-official-col">
          <div className="rexat-card-head">
            <h2 id="rexat-official-col" className="rexat-h2">
              Official / Demo Permit Records
            </h2>
            <StatusBadge status="partial" label="Illustrative demo only" />
          </div>
          <p className="rexat-small">
            Synthetic sample records kept separate from unverified citizen reports. Excavation end dates are displayed separately from restoration deadlines.
          </p>

          {filteredPermits.length === 0 ? (
            <EmptyState
              compact
              title={copy.emptyRecordsTitle}
              message={copy.emptyRecordsBody}
            />
          ) : (
            <div className="rexat-stack-sm">
              {filteredPermits.map((rec) => {
                const timeline = evaluatePermitTimeline(rec, referenceDate);
                return (
                  <article key={rec.id} className="rexat-subcard">
                    <div className="rexat-row-between">
                      <code>{rec.permitRef}</code>
                      <StatusBadge status={rec.verificationStatus} />
                    </div>
                    <h3 className="rexat-subcard-title">{rec.title}</h3>
                    <p className="rexat-small">
                      <strong>Origin:</strong>{' '}
                      <span className="rexat-origin-pill">{rec.dataOrigin}</span> •{' '}
                      <strong>Tier:</strong> {AUTHORITY_TIER_LABELS[rec.authorityTier]}
                    </p>
                    <p className="rexat-small">
                      <strong>Stretch:</strong> {rec.stretchLabel}
                    </p>
                    <dl className="rexat-dates-grid">
                      <div>
                        <dt>Excavation window</dt>
                        <dd>
                          {rec.excavationStartDate} → {rec.excavationEndDate}
                        </dd>
                      </div>
                      <div>
                        <dt>Restoration due</dt>
                        <dd>{rec.restorationDueDate || 'Not published'}</dd>
                      </div>
                      <div>
                        <dt>Completion sign-off</dt>
                        <dd>{rec.completionSignOffDate || 'None recorded'}</dd>
                      </div>
                      <div>
                        <dt>Last verified</dt>
                        <dd>{rec.lastVerifiedDate || 'Unconfirmed'}</dd>
                      </div>
                    </dl>
                    <p className="rexat-small">
                      <strong>Timeline check:</strong> {timeline.explanation}
                    </p>
                    {rec.amendments?.length > 0 && (
                      <p className="rexat-small">
                        <strong>Amendment history:</strong>{' '}
                        {rec.amendments.map((a) => `v${a.version} (${a.date}): ${a.reason}`).join(' | ')}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="rexat-card rexat-origin-user" aria-labelledby="rexat-reports-col">
          <div className="rexat-card-head">
            <h2 id="rexat-reports-col" className="rexat-h2">
              User-Submitted / Unverified Reports
            </h2>
            <StatusBadge status="unverified" label="Requires official verification" />
          </div>
          <p className="rexat-small">
            Citizen observations can never overwrite official status or self-assert verification.
          </p>

          {filteredReports.length === 0 ? (
            <EmptyState
              compact
              title="No unverified reports match this filter"
              message="Try clearing filters or add a new observation in tab 4."
            />
          ) : (
            <div className="rexat-stack-sm">
              {filteredReports.map((rep) => (
                <article key={rep.id} className="rexat-subcard">
                  <div className="rexat-row-between">
                    <code>{rep.maskedRef}</code>
                    <StatusBadge status="unverified" />
                  </div>
                  <p className="rexat-small">
                    <strong>Observed:</strong> {rep.observedDate} •{' '}
                    <strong>Barriers:</strong>{' '}
                    {rep.barriersPresent === false
                      ? 'Missing / Hazard'
                      : rep.barriersPresent === true
                        ? 'Present'
                        : 'Unknown'}
                  </p>
                  <p className="rexat-small">
                    <strong>Origin:</strong>{' '}
                    <span className="rexat-origin-pill">
                      {RECORD_ORIGIN_TYPES.USER_SUBMITTED}
                    </span>
                  </p>
                  {rep.surfaceCondition && (
                    <p className="rexat-small">
                      <strong>Surface condition:</strong> {rep.surfaceCondition}
                    </p>
                  )}
                  <p className="rexat-small">{rep.summary}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export function ConflictReviewPanel({
  conflicts,
  conflictStates,
  auditLog,
  auditIntegrity,
  onReviewAction,
  copy,
}) {
  const [severityFilter, setSeverityFilter] = useState('all');
  const [selectedConflictId, setSelectedConflictId] = useState('');
  const [action, setAction] = useState('accept_for_review');
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState(null);

  const visibleConflicts = useMemo(
    () =>
      conflicts.filter((c) => severityFilter === 'all' || c.severity === severityFilter),
    [conflicts, severityFilter],
  );

  const activeConflict =
    visibleConflicts.find((c) => c.id === selectedConflictId) || visibleConflicts[0] || null;
  const activeStatus = activeConflict
    ? conflictStates[activeConflict.id]?.status || 'open'
    : 'open';
  const allowedActions = REVIEW_TRANSITIONS[activeStatus] || [];

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!activeConflict) return;
    const chosenAction = allowedActions.includes(action) ? action : allowedActions[0];
    const res = onReviewAction({
      conflictId: activeConflict.id,
      action: chosenAction,
      reason,
    });
    if (res.ok) {
      setReason('');
      setFeedback({
        type: 'success',
        message:
          res.piiFindings?.length > 0
            ? 'Audit entry recorded with automatic PII redaction applied.'
            : 'Audit entry appended and hash chain verified.',
      });
    } else {
      setFeedback({ type: 'error', message: res.error });
    }
  };

  return (
    <div className="rexat-panel-stack">
      <section className="rexat-card" aria-labelledby="rexat-conflicts-heading">
        <div className="rexat-card-head">
          <div>
            <h2 id="rexat-conflicts-heading" className="rexat-h2">
              Conflict Detection &amp; Discrepancy Review Queue
            </h2>
            <p className="rexat-muted">
              Automatically flags contradictions between permit timelines and unverified field reports. Triage decisions stay local and never alter official records.
            </p>
          </div>
          <StatusBadge
            status={auditIntegrity.valid ? 'verified' : 'conflicting'}
            label={
              auditIntegrity.valid
                ? `Audit chain intact (${auditIntegrity.entryCount})`
                : 'Audit chain integrity alert'
            }
          />
        </div>

        <div className="rexat-filter-row" role="group" aria-label="Filter conflicts by severity">
          {['all', 'high', 'medium', 'low'].map((sev) => (
            <button
              key={sev}
              type="button"
              className={`rexat-chip${severityFilter === sev ? ' rexat-chip--active' : ''}`}
              aria-pressed={severityFilter === sev}
              onClick={() => setSeverityFilter(sev)}
            >
              {sev === 'all' ? 'All severities' : `${sev} severity`}
            </button>
          ))}
        </div>

        {visibleConflicts.length === 0 ? (
          <EmptyState
            compact
            title={copy.emptyConflictsTitle}
            message={copy.emptyConflictsBody}
          />
        ) : (
          <div className="rexat-stack-sm">
            {visibleConflicts.map((c) => {
              const currentState = conflictStates[c.id]?.status || 'open';
              const category =
                CONFLICT_CATEGORIES.find((cat) => cat.id === c.categoryId)?.label ||
                c.categoryId;
              const isSelected = activeConflict?.id === c.id;
              return (
                <article
                  key={c.id}
                  className={`rexat-subcard${isSelected ? ' rexat-subcard--selected' : ''}`}
                >
                  <div className="rexat-row-between">
                    <div>
                      <strong>{category}</strong> • <code>{c.permitRef}</code>
                    </div>
                    <div className="rexat-badge-group">
                      <StatusBadge
                        status={c.severity === 'high' ? 'conflicting' : 'partial'}
                        label={`${c.severity} severity`}
                      />
                      <StatusBadge status={currentState} />
                    </div>
                  </div>
                  <p className="rexat-small">{c.summary}</p>
                  <div className="rexat-two-col">
                    <p className="rexat-small">
                      <strong>Official / Demo side:</strong> {c.officialClaim}
                    </p>
                    <p className="rexat-small">
                      <strong>Unverified / Field side:</strong> {c.unverifiedClaim}
                    </p>
                  </div>
                  <div className="rexat-row-between">
                    <span className="rexat-small">
                      <strong>Recommended check:</strong> {c.recommendedCheck}
                    </span>
                    <button
                      type="button"
                      className="rexat-btn rexat-btn--secondary"
                      onClick={() => {
                        setSelectedConflictId(c.id);
                        const nextAllowed = REVIEW_TRANSITIONS[currentState] || [];
                        if (nextAllowed[0]) setAction(nextAllowed[0]);
                      }}
                    >
                      {isSelected ? 'Selected for triage' : 'Review item'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {activeConflict && (
        <section className="rexat-card" aria-labelledby="rexat-triage-heading">
          <h2 id="rexat-triage-heading" className="rexat-h2">
            Record Local Triage Action — <code>{activeConflict.id}</code>
          </h2>
          <form onSubmit={handleSubmit} className="rexat-form-stack">
            <div className="rexat-form-grid">
              <div className="rexat-field">
                <label htmlFor="rexat-triage-action">
                  Next allowed transition (from <code>{activeStatus}</code>)
                </label>
                <select
                  id="rexat-triage-action"
                  value={allowedActions.includes(action) ? action : allowedActions[0] || ''}
                  onChange={(e) => setAction(e.target.value)}
                >
                  {allowedActions.map((act) => (
                    <option key={act} value={act}>
                      {act.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
              </div>
              <div className="rexat-field rexat-field--wide">
                <label htmlFor="rexat-triage-reason">
                  Review note (required; PII is auto-redacted)
                </label>
                <input
                  id="rexat-triage-reason"
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g., Confirmed road stretch needs official municipal portal check."
                  required
                />
              </div>
            </div>
            <div>
              <button type="submit" className="rexat-btn">
                Append Hash-Chained Audit Entry
              </button>
            </div>
            {feedback && (
              <p
                role={feedback.type === 'error' ? 'alert' : 'status'}
                className={`rexat-feedback rexat-feedback--${feedback.type}`}
              >
                {feedback.message}
              </p>
            )}
          </form>
        </section>
      )}

      <section className="rexat-card" aria-labelledby="rexat-audit-heading">
        <h2 id="rexat-audit-heading" className="rexat-h2">
          Hash-Chained Audit History
        </h2>
        <p className="rexat-small">
          Every local conflict review transition links to the prior SHA-256 hash.{' '}
          <strong>Verification:</strong> {auditIntegrity.reason}
        </p>
        {auditLog.length === 0 ? (
          <EmptyState
            compact
            title="No audit transitions recorded yet"
            message="Submit a triage action above to create the first tamper-evident audit entry."
          />
        ) : (
          <div className="rexat-table-wrap">
            <table className="rexat-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Conflict</th>
                  <th>Transition</th>
                  <th>Reason</th>
                  <th>Timestamp</th>
                  <th>Entry Hash (short)</th>
                </tr>
              </thead>
              <tbody>
                {[...auditLog].reverse().map((entry) => (
                  <tr key={entry.entryHash}>
                    <td>{entry.seq}</td>
                    <td><code>{entry.conflictId}</code></td>
                    <td>
                      {entry.fromStatus} → <strong>{entry.toStatus}</strong>
                    </td>
                    <td>{entry.reason}</td>
                    <td><code>{entry.timestampIso}</code></td>
                    <td><code>{entry.entryHash.slice(0, 12)}…</code></td>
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

export function FieldReportLogPanel({
  userReports,
  conflictStates,
  auditLog,
  referenceDate,
  onAddReport,
  onDeleteReport,
  onClearAll,
  copy,
}) {
  const [maskedRef, setMaskedRef] = useState('');
  const [jurisdictionId, setJurisdictionId] = useState('MH-BMC');
  const [utilityTypeId, setUtilityTypeId] = useState('water_supply');
  const [reportedStageId, setReportedStageId] = useState('stage_5_restoration');
  const [observedDate, setObservedDate] = useState(referenceDate);
  const [barriersPresent, setBarriersPresent] = useState('false');
  const [surfaceCondition, setSurfaceCondition] = useState('');
  const [summary, setSummary] = useState('');
  const [formMsg, setFormMsg] = useState(null);

  const piiPreview = useMemo(
    () => redactSensitiveText(`${surfaceCondition} ${summary}`),
    [surfaceCondition, summary],
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    const refCheck = validateMaskedRef(maskedRef);
    if (!refCheck.valid) {
      setFormMsg({ type: 'error', text: refCheck.reason });
      return;
    }
    const cleanSurface = redactSensitiveText(sanitizePlainLine(surfaceCondition, 240));
    const cleanSummary = redactSensitiveText(sanitizePlainLine(summary, 500));
    if (cleanSummary.sanitized.length < 5) {
      setFormMsg({
        type: 'error',
        text: 'Observation summary must be at least 5 characters.',
      });
      return;
    }
    const jur = JURISDICTIONS.find((j) => j.id === jurisdictionId) || JURISDICTIONS[0];

    const newReport = {
      id: `RPT-USER-${Date.now()}`,
      maskedRef: refCheck.normalized,
      linkedPermitId: null,
      jurisdictionId: jur.id,
      stateCode: jur.stateCode,
      utilityTypeId,
      reportedStageId,
      observedDate,
      barriersPresent:
        barriersPresent === 'true'
          ? true
          : barriersPresent === 'false'
            ? false
            : null,
      surfaceCondition: cleanSurface.sanitized,
      summary: cleanSummary.sanitized,
      dataOrigin: RECORD_ORIGIN_TYPES.USER_SUBMITTED,
      verificationStatus: 'unverified',
    };

    onAddReport(newReport);
    setMaskedRef('');
    setSurfaceCondition('');
    setSummary('');
    setFormMsg({
      type: 'success',
      text:
        cleanSurface.redacted || cleanSummary.redacted
          ? 'Saved locally as unverified report. Sensitive personal data was automatically redacted.'
          : 'Saved locally as unverified report (never transmitted off-device).',
    });
  };

  return (
    <div className="rexat-panel-stack">
      <section className="rexat-card" aria-labelledby="rexat-add-heading">
        <h2 id="rexat-add-heading" className="rexat-h2">
          Log a Privacy-Minimized Field Report (Local Only)
        </h2>
        <p className="rexat-muted">
          Saved reports are always locked to <code>user_submitted_unverified</code> and <code>unverified</code>. Avoid entering Aadhaar, PAN, phone numbers, emails, vehicle plates, or personal names.
        </p>

        <form onSubmit={handleSubmit} className="rexat-form-stack">
          <div className="rexat-form-grid">
            <div className="rexat-field">
              <label htmlFor="rexat-rpt-ref">Masked permit / ward label *</label>
              <input
                id="rexat-rpt-ref"
                type="text"
                value={maskedRef}
                onChange={(e) => setMaskedRef(e.target.value)}
                placeholder="e.g., RD-WARD12-XX41"
                required
              />
            </div>

            <div className="rexat-field">
              <label htmlFor="rexat-rpt-jur">Jurisdiction</label>
              <select
                id="rexat-rpt-jur"
                value={jurisdictionId}
                onChange={(e) => setJurisdictionId(e.target.value)}
              >
                {JURISDICTIONS.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.stateName} ({j.id})
                  </option>
                ))}
              </select>
            </div>

            <div className="rexat-field">
              <label htmlFor="rexat-rpt-util">Utility type observed</label>
              <select
                id="rexat-rpt-util"
                value={utilityTypeId}
                onChange={(e) => setUtilityTypeId(e.target.value)}
              >
                {UTILITY_TYPES.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="rexat-field">
              <label htmlFor="rexat-rpt-stage">Observed stage</label>
              <select
                id="rexat-rpt-stage"
                value={reportedStageId}
                onChange={(e) => setReportedStageId(e.target.value)}
              >
                {LIFECYCLE_STAGES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.order}. {s.shortLabel}
                  </option>
                ))}
              </select>
            </div>

            <div className="rexat-field">
              <label htmlFor="rexat-rpt-date">Observation date *</label>
              <input
                id="rexat-rpt-date"
                type="date"
                value={observedDate}
                onChange={(e) => setObservedDate(e.target.value)}
                required
              />
            </div>

            <div className="rexat-field">
              <label htmlFor="rexat-rpt-barriers">Safety barriers visible?</label>
              <select
                id="rexat-rpt-barriers"
                value={barriersPresent}
                onChange={(e) => setBarriersPresent(e.target.value)}
              >
                <option value="false">No — open hazard / missing</option>
                <option value="true">Yes — barricaded</option>
                <option value="unknown">Unable to confirm</option>
              </select>
            </div>
          </div>

          <div className="rexat-field">
            <label htmlFor="rexat-rpt-surface">Surface condition</label>
            <input
              id="rexat-rpt-surface"
              type="text"
              value={surfaceCondition}
              onChange={(e) => setSurfaceCondition(e.target.value)}
              placeholder="e.g., Sunken gravel patch, broken footpath slab"
            />
          </div>

          <div className="rexat-field">
            <label htmlFor="rexat-rpt-summary">Observation summary *</label>
            <textarea
              id="rexat-rpt-summary"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe road condition objectively without personal identifiers."
              required
            />
          </div>

          {piiPreview.redacted && (
            <div className="rexat-callout rexat-callout--warn" role="status">
              <strong>Automatic PII redaction will apply:</strong>{' '}
              {piiPreview.findings.map((f) => `${f.label} (${f.count})`).join(', ')}
            </div>
          )}

          <div className="rexat-btn-row">
            <button type="submit" className="rexat-btn">
              Save Unverified Report Locally
            </button>
          </div>

          {formMsg && (
            <p
              role={formMsg.type === 'error' ? 'alert' : 'status'}
              className={`rexat-feedback rexat-feedback--${formMsg.type}`}
            >
              {formMsg.text}
            </p>
          )}
        </form>
      </section>

      <section className="rexat-card" aria-labelledby="rexat-my-reports">
        <div className="rexat-card-head">
          <h2 id="rexat-my-reports" className="rexat-h2">
            Your Saved Local Field Reports ({userReports.length})
          </h2>
          <div className="rexat-btn-row">
            <button
              type="button"
              className="rexat-btn rexat-btn--secondary"
              onClick={() =>
                triggerLocalDownload(
                  'road-excavation-reports.csv',
                  buildFieldReportsCsv(userReports),
                  'text/csv;charset=utf-8',
                )
              }
              disabled={userReports.length === 0}
            >
              Export CSV (Formula-Safe)
            </button>
            <button
              type="button"
              className="rexat-btn rexat-btn--secondary"
              onClick={() =>
                triggerLocalDownload(
                  'road-excavation-accountability-bundle.json',
                  buildExportBundleJson({
                    reports: userReports,
                    conflictStates,
                    auditLog,
                    referenceDate,
                  }),
                  'application/json;charset=utf-8',
                )
              }
            >
              Export JSON Bundle
            </button>
            <button
              type="button"
              className="rexat-btn rexat-btn--danger"
              onClick={onClearAll}
            >
              Clear All Local Data
            </button>
          </div>
        </div>

        {userReports.length === 0 ? (
          <EmptyState
            compact
            title={copy.emptyReportsTitle}
            message={copy.emptyReportsBody}
          />
        ) : (
          <div className="rexat-stack-sm">
            {userReports.map((rep) => (
              <article key={rep.id} className="rexat-subcard">
                <div className="rexat-row-between">
                  <div>
                    <code>{rep.maskedRef}</code> • {rep.observedDate}
                  </div>
                  <div className="rexat-badge-group">
                    <StatusBadge status="unverified" />
                    <button
                      type="button"
                      className="rexat-btn rexat-btn--secondary"
                      onClick={() => onDeleteReport(rep.id)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
                <p className="rexat-small">{rep.summary}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function SourcesAndGuidancePanel({
  checkedDocs,
  onToggleDoc,
  referenceDate,
}) {
  return (
    <div className="rexat-panel-stack">
      <section className="rexat-card" aria-labelledby="rexat-sources-heading">
        <h2 id="rexat-sources-heading" className="rexat-h2">
          Official Reference Directory &amp; Freshness Status
        </h2>
        <p className="rexat-muted">
          Only verified HTTPS <code>.gov.in</code> / <code>.nic.in</code> URLs are linked. Freshness evaluated as of <code>{referenceDate}</code>.
        </p>

        <div className="rexat-table-wrap">
          <table className="rexat-table">
            <thead>
              <tr>
                <th>Source &amp; Authority</th>
                <th>Tier</th>
                <th>Dates (Pub / Verified)</th>
                <th>Status</th>
                <th>Scope Limits &amp; Link</th>
              </tr>
            </thead>
            <tbody>
              {OFFICIAL_SOURCES.map((src) => {
                const freshness = evaluateSourceFreshness(src, referenceDate);
                return (
                  <tr key={src.id}>
                    <td>
                      <strong>{src.title}</strong>
                      <div className="rexat-small">{src.issuingAuthority}</div>
                    </td>
                    <td>{src.authorityTier}</td>
                    <td className="rexat-small">
                      <div>Pub: <code>{src.publicationDate || 'unconfirmed'}</code></div>
                      <div>Ver: <code>{src.lastVerifiedDate || 'none'}</code></div>
                    </td>
                    <td>
                      <StatusBadge status={freshness.status} />
                      <div className="rexat-small">{freshness.note}</div>
                    </td>
                    <td className="rexat-small">
                      <div>{src.scopeLimit}</div>
                      <SafeExternalLink url={src.url} label="Open source" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rexat-card" aria-labelledby="rexat-checklist-heading">
        <h2 id="rexat-checklist-heading" className="rexat-h2">
          Citizen Evidence &amp; Privacy Checklist
        </h2>
        <ul className="rexat-checklist">
          {DOCUMENT_CHECKLIST.map((item) => {
            const checked = checkedDocs.includes(item.id);
            return (
              <li key={item.id}>
                <label className="rexat-check-label">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleDoc(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>
                    <span className="rexat-small rexat-block">{item.why}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="rexat-card" aria-labelledby="rexat-glossary-heading">
        <h2 id="rexat-glossary-heading" className="rexat-h2">
          Key Terms &amp; Definitions
        </h2>
        <dl className="rexat-glossary">
          {GLOSSARY_TERMS.map((g) => (
            <div key={g.term} className="rexat-subcard">
              <dt><strong>{g.term}</strong></dt>
              <dd className="rexat-small">{g.definition}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
