/**
 * @file GovernancePanels.jsx
 * @description Accessible, responsive panel views for the Child Welfare Service
 * Referral Directory Governance System (#7503).
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ALLOWED_TRANSITIONS,
  AMBIGUITY_STATUS,
  AMBIGUITY_TYPE_LABELS,
  AMBIGUITY_TYPES,
  GOVERNANCE_ROLES,
  JURISDICTION_TIER_LABELS,
  JURISDICTION_TIERS,
  POLICY_BOUNDS,
  REVIEW_GATE_KEYS,
  REVIEW_GATE_META,
  REVIEW_GATE_STATUS,
  ROLE_DEFINITIONS,
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_LABELS,
  SOURCE_TYPE_LABELS,
  SOURCE_TYPES,
  UNCERTAINTY_META,
  WORKFLOW_STAGE_META,
  WORKFLOW_STAGES,
  validateJurisdictionConfig,
} from './schema.js';
import {
  AUTHORITY_RELATIONSHIPS,
  RACI_MATRIX,
  RELATED_CIVIC_ROUTES,
} from './catalog.js';
import {
  buildVersionDiff,
  checkSeparationOfDuties,
  deriveUncertaintyFlags,
  evaluatePublishReadiness,
  exportAuditLogAsCsv,
  exportAuditLogAsJson,
  exportSummaryAsText,
  filterDirectoryRecords,
} from './engine.js';
import {
  containsCredentialRequestPrompt,
  detectMinorIdentityRisk,
  redactSensitiveText,
} from './privacy.js';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';

function StageBadge({ stage, lang }) {
  const meta = WORKFLOW_STAGE_META[stage] || { label: stage, labelHi: stage, tone: 'neutral' };
  return (
    <span className={`cwg-badge cwg-badge--${meta.tone}`}>
      {lang === 'hi' ? meta.labelHi : meta.label}
    </span>
  );
}

function UncertaintyBadge({ state, lang }) {
  const meta = UNCERTAINTY_META[state] || { label: state, labelHi: state, tone: 'neutral' };
  return (
    <span className={`cwg-badge cwg-badge--${meta.tone}`}>
      {lang === 'hi' ? meta.labelHi : meta.label}
    </span>
  );
}

export function DirectoryQueuePanel({
  records,
  selectedRecordId,
  onSelectRecord,
  onOpenReview,
  lang,
  asOfDate,
}) {
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [uncertaintyFilter, setUncertaintyFilter] = useState('all');

  const filtered = useMemo(
    () =>
      filterDirectoryRecords(
        records,
        {
          query,
          stage: stageFilter,
          jurisdictionTier: tierFilter,
          category: categoryFilter,
          uncertainty: uncertaintyFilter,
        },
        asOfDate,
      ),
    [records, query, stageFilter, tierFilter, categoryFilter, uncertaintyFilter, asOfDate],
  );

  return (
    <section aria-labelledby="cwg-dir-heading">
      <h2 id="cwg-dir-heading">Child Welfare Referral Directory &amp; Governance Queue</h2>
      <p>
        Every entry shows its official <code>.gov.in</code> / <code>.nic.in</code> source link,
        published/effective/verified dates, and uncertainty state. Entries remain informational
        guidance only — never an official decision or submission.
      </p>

      <div className="cwg-filters" role="search" aria-label="Filter referral directory">
        <div className="cwg-field">
          <label htmlFor="cwg-search-input">Search directory</label>
          <input
            id="cwg-search-input"
            className="cwg-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ID, CWC, DCPU, helpline, state…"
          />
        </div>
        <div className="cwg-field">
          <label htmlFor="cwg-stage-filter">Workflow stage</label>
          <select
            id="cwg-stage-filter"
            className="cwg-select"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
          >
            <option value="all">All stages</option>
            {Object.values(WORKFLOW_STAGES).map((stage) => (
              <option key={stage} value={stage}>
                {WORKFLOW_STAGE_META[stage].label}
              </option>
            ))}
          </select>
        </div>
        <div className="cwg-field">
          <label htmlFor="cwg-tier-filter">Jurisdiction tier</label>
          <select
            id="cwg-tier-filter"
            className="cwg-select"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
          >
            <option value="all">All tiers</option>
            {Object.values(JURISDICTION_TIERS).map((tier) => (
              <option key={tier} value={tier}>
                {JURISDICTION_TIER_LABELS[tier]}
              </option>
            ))}
          </select>
        </div>
        <div className="cwg-field">
          <label htmlFor="cwg-category-filter">Service category</label>
          <select
            id="cwg-category-filter"
            className="cwg-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">All categories</option>
            {SERVICE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {SERVICE_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>
        <div className="cwg-field">
          <label htmlFor="cwg-uncertainty-filter">Source uncertainty</label>
          <select
            id="cwg-uncertainty-filter"
            className="cwg-select"
            value={uncertaintyFilter}
            onChange={(e) => setUncertaintyFilter(e.target.value)}
          >
            <option value="all">All states</option>
            {Object.keys(UNCERTAINTY_META).map((state) => (
              <option key={state} value={state}>
                {UNCERTAINTY_META[state].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching referral records"
          message="Try clearing filters or broadening your search term."
          actionLabel="Clear Filters"
          onAction={() => {
            setQuery('');
            setStageFilter('all');
            setTierFilter('all');
            setCategoryFilter('all');
            setUncertaintyFilter('all');
          }}
        />
      ) : (
        filtered.map((record) => {
          const uncertainty = deriveUncertaintyFlags(record, asOfDate);
          const isSelected = record.id === selectedRecordId;
          return (
            <article
              key={record.id}
              className={`cwg-card${isSelected ? ' cwg-card--selected' : ''}`}
            >
              <div className="cwg-record-header">
                <div>
                  <h3 className="cwg-record-title">
                    {record.id} — {record.title}
                  </h3>
                  <small>
                    {JURISDICTION_TIER_LABELS[record.jurisdictionTier]} · {record.districtLabel} · v
                    {record.version}
                  </small>
                </div>
                <div className="cwg-badges">
                  <StageBadge stage={record.stage} lang={lang} />
                  {uncertainty.flags.map((flag) => (
                    <UncertaintyBadge key={flag} state={flag} lang={lang} />
                  ))}
                  {uncertainty.openBlockingCount > 0 && (
                    <span className="cwg-badge cwg-badge--danger">
                      {uncertainty.openBlockingCount} Blocking Ambiguity
                    </span>
                  )}
                </div>
              </div>

              <p>{record.summary}</p>

              <div className="cwg-meta-grid">
                <div className="cwg-meta-item">
                  <strong>Authority:</strong> {record.governingAuthority}
                </div>
                <div className="cwg-meta-item">
                  <strong>Category:</strong> {SERVICE_CATEGORY_LABELS[record.category]}
                </div>
                <div className="cwg-meta-item">
                  <strong>Public Helpline:</strong> {record.publicHelpline}
                </div>
                <div className="cwg-meta-item">
                  <strong>Official Source:</strong>{' '}
                  {record.source?.url ? (
                    <a
                      href={record.source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {record.source.label || record.source.url}
                    </a>
                  ) : (
                    <span>Unavailable / Missing</span>
                  )}
                </div>
                <div className="cwg-meta-item">
                  <strong>Published:</strong> {record.source?.publishedDate || 'Missing'} ·{' '}
                  <strong>Effective:</strong> {record.source?.effectiveDate || 'Missing'}
                </div>
                <div className="cwg-meta-item">
                  <strong>Last Verified:</strong> {record.source?.lastVerifiedDate || 'Missing'} (
                  {uncertainty.reason})
                </div>
              </div>

              <p style={{ fontSize: '0.84rem', margin: '0.4rem 0 0', fontStyle: 'italic' }}>
                <strong>Boundary Notice:</strong> {record.publicDisclaimer}
              </p>
              {record.source?.offlineFallbackNote && (
                <p style={{ fontSize: '0.82rem', margin: '0.25rem 0 0' }}>
                  <strong>Offline Fallback:</strong> {record.source.offlineFallbackNote}
                </p>
              )}

              <div className="cwg-actions">
                <button
                  type="button"
                  className="cwg-btn cwg-btn--primary"
                  onClick={() => onOpenReview(record.id)}
                >
                  Open in Review Workbench
                </button>
                <button
                  type="button"
                  className="cwg-btn"
                  onClick={() => onSelectRecord(record.id)}
                >
                  {isSelected ? 'Selected' : 'Select Record'}
                </button>
              </div>
            </article>
          );
        })
      )}

      <div className="cwg-card">
        <h3>Related Civic Help Setu Workflows</h3>
        <div className="cwg-cross-links">
          {RELATED_CIVIC_ROUTES.map((item) => (
            <Link key={item.to} to={item.to} className="cwg-cross-link">
              <strong>{item.label}</strong>
              <p style={{ margin: '0.25rem 0 0', fontSize: '0.83rem' }}>{item.note}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ReviewAmbiguityPanel({
  records,
  selectedRecord,
  onSelectRecord,
  activeRole,
  actorHandle,
  jurisdictionConfigs,
  onTransition,
  onRaiseAmbiguity,
  onResolveAmbiguity,
  lang,
  asOfDate,
}) {
  const [transitionNote, setTransitionNote] = useState('');
  const [ambType, setAmbType] = useState(AMBIGUITY_TYPES.CONFLICTING_NOTIFICATION);
  const [ambSummary, setAmbSummary] = useState('');
  const [ambBlocking, setAmbBlocking] = useState(true);
  const [ambAutoHold, setAmbAutoHold] = useState(true);
  const [resolutionNotes, setResolutionNotes] = useState({});

  if (!selectedRecord) {
    return <EmptyState title="No record selected" message="Select a directory record to review." />;
  }

  const readiness = evaluatePublishReadiness(selectedRecord, jurisdictionConfigs, asOfDate);
  const availableTransitions = ALLOWED_TRANSITIONS.filter(
    (entry) => entry.from === selectedRecord.stage,
  );
  const roleDef = ROLE_DEFINITIONS[activeRole];

  return (
    <section aria-labelledby="cwg-review-heading">
      <div className="cwg-record-header">
        <h2 id="cwg-review-heading">Review Gates &amp; Ambiguity Workbench</h2>
        <div className="cwg-field" style={{ minWidth: '250px' }}>
          <label htmlFor="cwg-review-record-select">Active record</label>
          <select
            id="cwg-review-record-select"
            className="cwg-select"
            value={selectedRecord.id}
            onChange={(e) => onSelectRecord(e.target.value)}
          >
            {records.map((r) => (
              <option key={r.id} value={r.id}>
                {r.id} — {r.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="cwg-card">
        <div className="cwg-record-header">
          <div>
            <h3>
              {selectedRecord.id} · {selectedRecord.title}
            </h3>
            <small>
              Drafter Handle: <code>{selectedRecord.drafterHandle}</code> · Version: v
              {selectedRecord.version} · Source:{' '}
              <a href={selectedRecord.source.url} target="_blank" rel="noopener noreferrer">
                {selectedRecord.source.url}
              </a>
            </small>
          </div>
          <div className="cwg-badges">
            <StageBadge stage={selectedRecord.stage} lang={lang} />
            <UncertaintyBadge state={readiness.uncertainty.primaryState} lang={lang} />
          </div>
        </div>

        <p style={{ fontSize: '0.88rem' }}>
          <strong>Distinct Reviewer Quorum:</strong> {readiness.distinctReviewerCount} /{' '}
          {readiness.requiredReviewerCount} required for{' '}
          {JURISDICTION_TIER_LABELS[selectedRecord.jurisdictionTier]}
        </p>

        {readiness.blockers.length > 0 && (
          <div className="cwg-feedback cwg-feedback--error" role="status">
            <strong>Publication Blockers:</strong>
            <ul className="cwg-list-alert cwg-list-alert--error">
              {readiness.blockers.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </div>
        )}

        {readiness.warnings.length > 0 && (
          <div className="cwg-feedback" style={{ background: 'rgba(245,158,11,0.12)', borderColor: 'rgba(245,158,11,0.4)' }}>
            <strong>Warnings:</strong>
            <ul className="cwg-list-alert cwg-list-alert--warning">
              {readiness.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="cwg-gates-grid">
          {REVIEW_GATE_KEYS.map((key) => {
            const meta = REVIEW_GATE_META[key];
            const gate = selectedRecord.gates[key];
            const sod = checkSeparationOfDuties(selectedRecord, actorHandle, key);
            const tone =
              gate.status === REVIEW_GATE_STATUS.APPROVED
                ? 'success'
                : gate.status === REVIEW_GATE_STATUS.CHANGES_REQUESTED
                  ? 'warning'
                  : 'neutral';
            return (
              <div key={key} className="cwg-gate-card">
                <div className="cwg-record-header" style={{ marginBottom: '0.3rem' }}>
                  <strong>{lang === 'hi' ? meta.labelHi : meta.label}</strong>
                  <span className={`cwg-badge cwg-badge--${tone}`}>{gate.status}</span>
                </div>
                <p style={{ fontSize: '0.82rem', margin: '0.2rem 0' }}>
                  Required role: {ROLE_DEFINITIONS[meta.requiredRole].label}
                </p>
                <p style={{ fontSize: '0.82rem', margin: '0.2rem 0' }}>
                  Reviewer: <code>{gate.reviewerHandle || 'Pending'}</code>{' '}
                  {gate.reviewedAt ? `(${gate.reviewedAt})` : ''}
                </p>
                {gate.note && (
                  <p style={{ fontSize: '0.8rem', margin: '0.25rem 0 0' }}>{gate.note}</p>
                )}
                {!sod.allowed && roleDef?.canApproveGate === key && (
                  <p style={{ fontSize: '0.78rem', color: '#b91c1c', margin: '0.35rem 0 0' }}>
                    {sod.reason}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="cwg-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="cwg-transition-note">
            Reviewer / transition note (no child names, photos, or credentials)
          </label>
          <textarea
            id="cwg-transition-note"
            className="cwg-textarea"
            value={transitionNote}
            onChange={(e) => setTransitionNote(e.target.value)}
            placeholder="State what was verified in the official notification or why changes are requested…"
          />
        </div>

        <div className="cwg-actions">
          {availableTransitions.length === 0 ? (
            <p style={{ fontSize: '0.85rem' }}>
              No further workflow transitions exist from <strong>{selectedRecord.stage}</strong>.
            </p>
          ) : (
            availableTransitions.map((entry) => {
              const roleAllowed = entry.roles.includes(activeRole);
              const sodBlocked =
                entry.gateKey &&
                entry.gateDecision === REVIEW_GATE_STATUS.APPROVED &&
                !checkSeparationOfDuties(selectedRecord, actorHandle, entry.gateKey).allowed;
              const disabled = !roleAllowed || sodBlocked;
              const reason = !roleAllowed
                ? `Requires: ${entry.roles.map((r) => ROLE_DEFINITIONS[r].label).join(' or ')}`
                : sodBlocked
                  ? 'Blocked by separation-of-duties rule (use distinct reviewer handle).'
                  : '';
              return (
                <button
                  key={`${entry.from}-${entry.to}`}
                  type="button"
                  className={`cwg-btn${
                    entry.to === WORKFLOW_STAGES.AMBIGUITY_HOLD ||
                    entry.to === WORKFLOW_STAGES.SUSPENDED_STALE
                      ? ' cwg-btn--danger'
                      : ' cwg-btn--primary'
                  }`}
                  disabled={disabled}
                  title={reason}
                  onClick={() => {
                    onTransition(selectedRecord.id, entry.to, transitionNote);
                    setTransitionNote('');
                  }}
                >
                  {entry.label}
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="cwg-card">
        <h3>Ambiguity Flags &amp; Dispute Handling</h3>
        {(selectedRecord.ambiguities || []).length === 0 ? (
          <p style={{ fontSize: '0.88rem' }}>No ambiguity flags recorded for this entry.</p>
        ) : (
          selectedRecord.ambiguities.map((flag) => (
            <div key={flag.id} className="cwg-gate-card" style={{ marginBottom: '0.75rem' }}>
              <div className="cwg-record-header">
                <strong>
                  {flag.id} — {AMBIGUITY_TYPE_LABELS[flag.type] || flag.type}
                </strong>
                <div className="cwg-badges">
                  <span
                    className={`cwg-badge cwg-badge--${flag.blocking ? 'danger' : 'warning'}`}
                  >
                    {flag.blocking ? 'Blocking' : 'Non-blocking'}
                  </span>
                  <span
                    className={`cwg-badge cwg-badge--${
                      flag.status === AMBIGUITY_STATUS.OPEN ? 'warning' : 'success'
                    }`}
                  >
                    {flag.status}
                  </span>
                </div>
              </div>
              <p style={{ fontSize: '0.86rem', margin: '0.2rem 0' }}>{flag.summary}</p>
              <small>
                Raised by <code>{flag.raisedBy}</code> · {flag.raisedAt.slice(0, 10)}
              </small>
              {flag.resolutionNote && (
                <p style={{ fontSize: '0.84rem', margin: '0.35rem 0 0' }}>
                  <strong>Resolution ({flag.resolvedBy}):</strong> {flag.resolutionNote}
                </p>
              )}

              {flag.status === AMBIGUITY_STATUS.OPEN && (
                <div style={{ marginTop: '0.6rem' }}>
                  <div className="cwg-field">
                    <label htmlFor={`cwg-res-note-${flag.id}`}>Resolution / disclaimer note</label>
                    <input
                      id={`cwg-res-note-${flag.id}`}
                      className="cwg-input"
                      type="text"
                      value={resolutionNotes[flag.id] || ''}
                      onChange={(e) =>
                        setResolutionNotes((prev) => ({ ...prev, [flag.id]: e.target.value }))
                      }
                      placeholder="Explain official reconciliation or disclaimer wording…"
                    />
                  </div>
                  <div className="cwg-actions">
                    <button
                      type="button"
                      className="cwg-btn cwg-btn--primary"
                      disabled={!roleDef?.canResolveAmbiguity}
                      onClick={() =>
                        onResolveAmbiguity(
                          selectedRecord.id,
                          flag.id,
                          AMBIGUITY_STATUS.RESOLVED,
                          resolutionNotes[flag.id] || '',
                        )
                      }
                    >
                      Mark Resolved
                    </button>
                    <button
                      type="button"
                      className="cwg-btn"
                      disabled={!roleDef?.canAcceptWithDisclaimer}
                      onClick={() =>
                        onResolveAmbiguity(
                          selectedRecord.id,
                          flag.id,
                          AMBIGUITY_STATUS.ACCEPTED_WITH_DISCLAIMER,
                          resolutionNotes[flag.id] || '',
                        )
                      }
                    >
                      Accept w/ Public Disclaimer
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}

        <hr style={{ margin: '1rem 0', borderColor: 'var(--border-main, #cbd5e1)' }} />
        <h4>Raise New Ambiguity Flag</h4>
        <div className="cwg-form-grid">
          <div className="cwg-field">
            <label htmlFor="cwg-amb-type">Ambiguity type</label>
            <select
              id="cwg-amb-type"
              className="cwg-select"
              value={ambType}
              onChange={(e) => setAmbType(e.target.value)}
            >
              {Object.entries(AMBIGUITY_TYPE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="cwg-field">
            <label htmlFor="cwg-amb-summary">Summary (no personal/child details)</label>
            <input
              id="cwg-amb-summary"
              className="cwg-input"
              type="text"
              value={ambSummary}
              onChange={(e) => setAmbSummary(e.target.value)}
              placeholder="e.g., Gazette annexure conflicts with district portal address."
            />
          </div>
        </div>
        <div className="cwg-actions" style={{ alignItems: 'center' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.86rem' }}>
            <input
              type="checkbox"
              checked={ambBlocking}
              onChange={(e) => setAmbBlocking(e.target.checked)}
            />
            Blocking flag
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.86rem' }}>
            <input
              type="checkbox"
              checked={ambAutoHold}
              onChange={(e) => setAmbAutoHold(e.target.checked)}
            />
            Auto-move to Ambiguity Hold
          </label>
          <button
            type="button"
            className="cwg-btn cwg-btn--danger"
            onClick={() => {
              onRaiseAmbiguity(selectedRecord.id, {
                type: ambType,
                summary: ambSummary,
                blocking: ambBlocking,
                autoHold: ambAutoHold,
              });
              setAmbSummary('');
            }}
          >
            Raise Ambiguity Flag
          </button>
        </div>
      </div>
    </section>
  );
}

export function VersionsAuditPanel({
  records,
  selectedRecord,
  onSelectRecord,
  auditLog,
  activeRole,
  onRollback,
}) {
  const history = useMemo(() => selectedRecord?.versionHistory || [], [selectedRecord]);
  const [fromVer, setFromVer] = useState(history[0]?.version || 1);
  const [toVer, setToVer] = useState(history[history.length - 1]?.version || 1);
  const [rollbackReason, setRollbackReason] = useState('');
  const [exportFormat, setExportFormat] = useState('json');

  const safeFrom = history.some((h) => h.version === Number(fromVer))
    ? Number(fromVer)
    : history[0]?.version || 1;
  const safeTo = history.some((h) => h.version === Number(toVer))
    ? Number(toVer)
    : history[history.length - 1]?.version || 1;

  const diffRows = useMemo(
    () => buildVersionDiff(history, safeFrom, safeTo),
    [history, safeFrom, safeTo],
  );

  const exportPreview = useMemo(() => {
    if (exportFormat === 'csv') return exportAuditLogAsCsv(auditLog);
    if (exportFormat === 'txt') return exportSummaryAsText(records, auditLog);
    return exportAuditLogAsJson(records, auditLog);
  }, [exportFormat, records, auditLog]);

  const canRollback = Boolean(ROLE_DEFINITIONS[activeRole]?.canRollback);

  return (
    <section aria-labelledby="cwg-versions-heading">
      <div className="cwg-record-header">
        <h2 id="cwg-versions-heading">Version History, Diff &amp; Local Audit Trail</h2>
        <div className="cwg-field" style={{ minWidth: '240px' }}>
          <label htmlFor="cwg-ver-record-select">Record</label>
          <select
            id="cwg-ver-record-select"
            className="cwg-select"
            value={selectedRecord?.id || ''}
            onChange={(e) => onSelectRecord(e.target.value)}
          >
            {records.map((r) => (
              <option key={r.id} value={r.id}>
                {r.id} (v{r.version})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="cwg-card">
        <h3>Snapshot Comparison &amp; Non-Destructive Rollback Draft</h3>
        <div className="cwg-form-grid">
          <div className="cwg-field">
            <label htmlFor="cwg-diff-from">Compare from version</label>
            <select
              id="cwg-diff-from"
              className="cwg-select"
              value={safeFrom}
              onChange={(e) => setFromVer(Number(e.target.value))}
            >
              {history.map((h) => (
                <option key={h.version} value={h.version}>
                  v{h.version} — {h.timestamp.slice(0, 10)} ({h.actorHandle})
                </option>
              ))}
            </select>
          </div>
          <div className="cwg-field">
            <label htmlFor="cwg-diff-to">Compare to version</label>
            <select
              id="cwg-diff-to"
              className="cwg-select"
              value={safeTo}
              onChange={(e) => setToVer(Number(e.target.value))}
            >
              {history.map((h) => (
                <option key={h.version} value={h.version}>
                  v{h.version} — {h.timestamp.slice(0, 10)} ({h.actorHandle})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="cwg-table-wrap" style={{ marginTop: '0.75rem' }}>
          <table className="cwg-table">
            <caption>Field differences between v{safeFrom} and v{safeTo}</caption>
            <thead>
              <tr>
                <th scope="col">Field</th>
                <th scope="col">v{safeFrom}</th>
                <th scope="col">v{safeTo}</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {diffRows.map((row) => (
                <tr key={row.key}>
                  <th scope="row">{row.label}</th>
                  <td>{row.before || '—'}</td>
                  <td>{row.after || '—'}</td>
                  <td>
                    <span
                      className={`cwg-badge cwg-badge--${row.changed ? 'warning' : 'neutral'}`}
                    >
                      {row.changed ? 'Changed' : 'Unchanged'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="cwg-form-grid" style={{ marginTop: '0.9rem' }}>
          <div className="cwg-field">
            <label htmlFor="cwg-rollback-reason">
              Rollback rationale (creates a new Draft version, keeps history intact)
            </label>
            <input
              id="cwg-rollback-reason"
              className="cwg-input"
              type="text"
              value={rollbackReason}
              onChange={(e) => setRollbackReason(e.target.value)}
              placeholder="e.g., Restore verified v1 disclaimer while portal is checked."
            />
          </div>
        </div>
        <div className="cwg-actions">
          <button
            type="button"
            className="cwg-btn"
            disabled={!canRollback || history.length === 0}
            title={
              canRollback
                ? ''
                : 'Switch to Directory Custodian or Publishing Approver to roll back.'
            }
            onClick={() => {
              onRollback(selectedRecord.id, safeFrom, rollbackReason);
              setRollbackReason('');
            }}
          >
            Create Non-Destructive Rollback Draft from v{safeFrom}
          </button>
        </div>
      </div>

      <div className="cwg-card">
        <h3>Audit Log ({auditLog.length} events)</h3>
        <div className="cwg-table-wrap">
          <table className="cwg-table">
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col">Record</th>
                <th scope="col">Actor</th>
                <th scope="col">Action</th>
                <th scope="col">Transition</th>
                <th scope="col">Note</th>
              </tr>
            </thead>
            <tbody>
              {auditLog.slice(0, 30).map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.timestamp.slice(0, 16).replace('T', ' ')}</td>
                  <td><code>{entry.recordId}</code></td>
                  <td><code>{entry.actorHandle}</code></td>
                  <td>{entry.action}</td>
                  <td>
                    {entry.fromStage || '—'} → {entry.toStage || '—'}
                  </td>
                  <td>{entry.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="cwg-card">
        <h3>Local Safe Export Preview (transmitted: false · CWE-1236 CSV protected)</h3>
        <div className="cwg-actions" style={{ marginTop: 0, marginBottom: '0.75rem' }}>
          {['json', 'csv', 'txt'].map((fmt) => (
            <button
              key={fmt}
              type="button"
              className={`cwg-chip${exportFormat === fmt ? ' cwg-chip--active' : ''}`}
              onClick={() => setExportFormat(fmt)}
            >
              {fmt.toUpperCase()}
            </button>
          ))}
        </div>
        <pre className="cwg-pre">{exportPreview}</pre>
      </div>
    </section>
  );
}

export function PolicyRolesPanel({
  jurisdictionConfigs,
  activeRole,
  onUpdateJurisdictionConfig,
}) {
  const [configError, setConfigError] = useState('');
  const [configSaved, setConfigSaved] = useState('');
  const canEditPolicy = Boolean(ROLE_DEFINITIONS[activeRole]?.canConfigurePolicy);

  function handleFieldChange(tier, field, rawValue) {
    setConfigError('');
    setConfigSaved('');
    const current = jurisdictionConfigs[tier];
    const nextValue =
      field === 'reviewCadenceDays' || field === 'minDistinctReviewers'
        ? Number(rawValue)
        : Boolean(rawValue);
    const candidate = { ...current, [field]: nextValue };
    const check = validateJurisdictionConfig(candidate);
    if (!check.valid) {
      setConfigError(check.errors.join(' '));
      return;
    }
    onUpdateJurisdictionConfig(tier, candidate);
    setConfigSaved(`Updated ${current.label} policy locally.`);
  }

  return (
    <section aria-labelledby="cwg-policy-heading">
      <h2 id="cwg-policy-heading">Roles, Statutory Authorities &amp; Jurisdiction Policy</h2>

      <div className="cwg-card">
        <h3>Jurisdiction-Specific Governance Configuration</h3>
        <p style={{ fontSize: '0.86rem' }}>
          Cadence bounds: {POLICY_BOUNDS.MIN_CADENCE_DAYS}–{POLICY_BOUNDS.MAX_CADENCE_DAYS} days ·
          Quorum bounds: {POLICY_BOUNDS.MIN_DISTINCT_REVIEWERS}–{POLICY_BOUNDS.MAX_DISTINCT_REVIEWERS}{' '}
          distinct reviewer handles. Editing requires the <strong>Publishing Approver</strong> role.
        </p>
        {configError && (
          <div className="cwg-feedback cwg-feedback--error" role="alert">
            {configError}
          </div>
        )}
        {configSaved && (
          <div className="cwg-feedback cwg-feedback--success" role="status">
            {configSaved}
          </div>
        )}
        <div className="cwg-table-wrap">
          <table className="cwg-table">
            <thead>
              <tr>
                <th scope="col">Jurisdiction Tier</th>
                <th scope="col">Review Cadence (days)</th>
                <th scope="col">Min Distinct Reviewers</th>
                <th scope="col">Emergency Check</th>
                <th scope="col">Offline Fallback</th>
                <th scope="col">Escalation Lead</th>
              </tr>
            </thead>
            <tbody>
              {Object.values(jurisdictionConfigs).map((cfg) => (
                <tr key={cfg.tier}>
                  <th scope="row">{cfg.label}</th>
                  <td>
                    <input
                      aria-label={`${cfg.label} review cadence days`}
                      className="cwg-input"
                      type="number"
                      min={POLICY_BOUNDS.MIN_CADENCE_DAYS}
                      max={POLICY_BOUNDS.MAX_CADENCE_DAYS}
                      value={cfg.reviewCadenceDays}
                      disabled={!canEditPolicy}
                      onChange={(e) =>
                        handleFieldChange(cfg.tier, 'reviewCadenceDays', e.target.value)
                      }
                    />
                  </td>
                  <td>
                    <input
                      aria-label={`${cfg.label} minimum distinct reviewers`}
                      className="cwg-input"
                      type="number"
                      min={POLICY_BOUNDS.MIN_DISTINCT_REVIEWERS}
                      max={POLICY_BOUNDS.MAX_DISTINCT_REVIEWERS}
                      value={cfg.minDistinctReviewers}
                      disabled={!canEditPolicy}
                      onChange={(e) =>
                        handleFieldChange(cfg.tier, 'minDistinctReviewers', e.target.value)
                      }
                    />
                  </td>
                  <td>{cfg.requireEmergencyCheck ? 'Required' : 'Optional'}</td>
                  <td>{cfg.requireOfflineFallback ? 'Required' : 'Optional'}</td>
                  <td>{cfg.escalationContactRole}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="cwg-card">
        <h3>Statutory Authority Relationships (India Child Protection Ecosystem)</h3>
        <div className="cwg-table-wrap">
          <table className="cwg-table">
            <thead>
              <tr>
                <th scope="col">Statutory Body</th>
                <th scope="col">Tier</th>
                <th scope="col">Statutory Mandate</th>
                <th scope="col">Directory Relationship</th>
                <th scope="col">Official Link</th>
              </tr>
            </thead>
            <tbody>
              {AUTHORITY_RELATIONSHIPS.map((item) => (
                <tr key={item.body}>
                  <th scope="row">{item.body}</th>
                  <td>{item.tier}</td>
                  <td>{item.mandate}</td>
                  <td>{item.directoryRelationship}</td>
                  <td>
                    <a href={item.officialUrl} target="_blank" rel="noopener noreferrer">
                      {item.statute}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="cwg-card">
        <h3>Governance Roles &amp; RACI Matrix</h3>
        <div className="cwg-table-wrap">
          <table className="cwg-table">
            <thead>
              <tr>
                <th scope="col">Activity</th>
                {Object.values(GOVERNANCE_ROLES).map((role) => (
                  <th scope="col" key={role}>
                    {ROLE_DEFINITIONS[role].label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {RACI_MATRIX.map((row) => (
                <tr key={row.activity}>
                  <th scope="row">{row.activity}</th>
                  {Object.values(GOVERNANCE_ROLES).map((role) => (
                    <td key={role}>{row[role]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export function IntakePrivacyPanel({ onCreateRecord, onBuildCorrectionDraft }) {
  const [form, setForm] = useState({
    title: '',
    summary: '',
    category: 'protection_unit',
    jurisdictionTier: JURISDICTION_TIERS.DISTRICT,
    stateCode: 'KA',
    districtLabel: '',
    governingAuthority: '',
    publicHelpline: '1098 / 112',
    sourceType: SOURCE_TYPES[3],
    sourceLabel: '',
    sourceUrl: '',
    publishedDate: '',
    effectiveDate: '',
    lastVerifiedDate: '',
    offlineFallbackNote: '',
  });
  const [formErrors, setFormErrors] = useState([]);
  const [corrRecordId, setCorrRecordId] = useState('CW-DL-DCPU05');
  const [corrSummary, setCorrSummary] = useState('');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrResult, setCorrResult] = useState(null);

  const combinedText = `${form.title} ${form.summary} ${form.districtLabel} ${form.governingAuthority}`;
  const liveCredRisk = containsCredentialRequestPrompt(combinedText);
  const liveMinorRisk = detectMinorIdentityRisk(combinedText);
  const liveRedaction = redactSensitiveText(combinedText);

  function handleSubmit(e) {
    e.preventDefault();
    const res = onCreateRecord(form);
    if (!res.ok) {
      setFormErrors(res.errors || ['Unable to save draft record.']);
      return;
    }
    setFormErrors([]);
    setForm((prev) => ({
      ...prev,
      title: '',
      summary: '',
      districtLabel: '',
      governingAuthority: '',
      sourceLabel: '',
      sourceUrl: '',
      publishedDate: '',
      effectiveDate: '',
      lastVerifiedDate: '',
      offlineFallbackNote: '',
    }));
  }

  return (
    <section aria-labelledby="cwg-intake-heading">
      <h2 id="cwg-intake-heading">New Referral Record &amp; Section 74 Privacy Intake</h2>
      <p>
        Records created here stay local as <strong>Draft</strong> entries and require independent
        source, safeguarding, and accessibility/legal approvals before publishing. Never enter
        credentials, OTPs, or any child’s personal details.
      </p>

      {(liveCredRisk || liveMinorRisk.flagged || liveRedaction.modified) && (
        <div className="cwg-feedback cwg-feedback--error" role="alert">
          <strong>Live Privacy Safeguard Alert:</strong>
          <ul className="cwg-list-alert cwg-list-alert--error">
            {liveCredRisk && (
              <li>Credential request detected — remove prompts asking for passwords or OTPs.</li>
            )}
            {liveMinorRisk.flagged && (
              <li>
                Section 74 JJ Act violation risk detected ({liveMinorRisk.flags.join(', ')}) — remove
                minor-identifying details or photo requests.
              </li>
            )}
            {liveRedaction.modified && !liveMinorRisk.flagged && (
              <li>
                Personal data detected ({liveRedaction.flags.join(', ')}) — will be automatically
                redacted if saved.
              </li>
            )}
          </ul>
        </div>
      )}

      {formErrors.length > 0 && (
        <div className="cwg-feedback cwg-feedback--error" role="alert">
          <strong>Validation Blocked Save:</strong>
          <ul className="cwg-list-alert cwg-list-alert--error">
            {formErrors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <form className="cwg-card" onSubmit={handleSubmit} noValidate>
        <div className="cwg-form-grid">
          <div className="cwg-field">
            <label htmlFor="cwg-in-title">Record title *</label>
            <input
              id="cwg-in-title"
              className="cwg-input"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., District Child Protection Unit — Mysuru"
            />
          </div>
          <div className="cwg-field">
            <label htmlFor="cwg-in-category">Service category</label>
            <select
              id="cwg-in-category"
              className="cwg-select"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {SERVICE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {SERVICE_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>
          <div className="cwg-field">
            <label htmlFor="cwg-in-tier">Jurisdiction tier</label>
            <select
              id="cwg-in-tier"
              className="cwg-select"
              value={form.jurisdictionTier}
              onChange={(e) => setForm({ ...form, jurisdictionTier: e.target.value })}
            >
              {Object.values(JURISDICTION_TIERS).map((tier) => (
                <option key={tier} value={tier}>
                  {JURISDICTION_TIER_LABELS[tier]}
                </option>
              ))}
            </select>
          </div>
          <div className="cwg-field">
            <label htmlFor="cwg-in-state">State/UT code *</label>
            <input
              id="cwg-in-state"
              className="cwg-input"
              value={form.stateCode}
              onChange={(e) => setForm({ ...form, stateCode: e.target.value.toUpperCase() })}
              maxLength={4}
            />
          </div>
          <div className="cwg-field">
            <label htmlFor="cwg-in-district">District / jurisdiction label *</label>
            <input
              id="cwg-in-district"
              className="cwg-input"
              value={form.districtLabel}
              onChange={(e) => setForm({ ...form, districtLabel: e.target.value })}
              placeholder="e.g., Mysuru, Karnataka"
            />
          </div>
          <div className="cwg-field">
            <label htmlFor="cwg-in-authority">Governing statutory authority *</label>
            <input
              id="cwg-in-authority"
              className="cwg-input"
              value={form.governingAuthority}
              onChange={(e) => setForm({ ...form, governingAuthority: e.target.value })}
              placeholder="e.g., DWCD Karnataka"
            />
          </div>
          <div className="cwg-field">
            <label htmlFor="cwg-in-source-type">Official source type</label>
            <select
              id="cwg-in-source-type"
              className="cwg-select"
              value={form.sourceType}
              onChange={(e) => setForm({ ...form, sourceType: e.target.value })}
            >
              {Object.entries(SOURCE_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="cwg-field">
            <label htmlFor="cwg-in-url">Official HTTPS source URL *</label>
            <input
              id="cwg-in-url"
              className="cwg-input"
              type="url"
              value={form.sourceUrl}
              onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
              placeholder="https://dwcd.karnataka.gov.in/"
            />
          </div>
          <div className="cwg-field">
            <label htmlFor="cwg-in-pub">Published date (YYYY-MM-DD)</label>
            <input
              id="cwg-in-pub"
              className="cwg-input"
              type="date"
              value={form.publishedDate}
              onChange={(e) => setForm({ ...form, publishedDate: e.target.value })}
            />
          </div>
          <div className="cwg-field">
            <label htmlFor="cwg-in-eff">Effective date (YYYY-MM-DD)</label>
            <input
              id="cwg-in-eff"
              className="cwg-input"
              type="date"
              value={form.effectiveDate}
              onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })}
            />
          </div>
          <div className="cwg-field">
            <label htmlFor="cwg-in-ver">Last verified date (YYYY-MM-DD)</label>
            <input
              id="cwg-in-ver"
              className="cwg-input"
              type="date"
              value={form.lastVerifiedDate}
              onChange={(e) => setForm({ ...form, lastVerifiedDate: e.target.value })}
            />
          </div>
          <div className="cwg-field">
            <label htmlFor="cwg-in-helpline">Public helpline</label>
            <input
              id="cwg-in-helpline"
              className="cwg-input"
              value={form.publicHelpline}
              onChange={(e) => setForm({ ...form, publicHelpline: e.target.value })}
            />
          </div>
        </div>
        <div className="cwg-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="cwg-in-summary">Informational service summary *</label>
          <textarea
            id="cwg-in-summary"
            className="cwg-textarea"
            value={form.summary}
            onChange={(e) => setForm({ ...form, summary: e.target.value })}
            placeholder="Describe referral scope without any personal or child case data."
          />
        </div>
        <div className="cwg-actions">
          <button type="submit" className="cwg-btn cwg-btn--primary">
            Save Local Draft Record
          </button>
        </div>
      </form>

      <div className="cwg-card">
        <h3>Local Source Correction Report Draft (never transmitted)</h3>
        <div className="cwg-form-grid">
          <div className="cwg-field">
            <label htmlFor="cwg-corr-id">Record ID</label>
            <input
              id="cwg-corr-id"
              className="cwg-input"
              value={corrRecordId}
              onChange={(e) => setCorrRecordId(e.target.value)}
            />
          </div>
          <div className="cwg-field">
            <label htmlFor="cwg-corr-url">Proposed official HTTPS URL (optional)</label>
            <input
              id="cwg-corr-url"
              className="cwg-input"
              value={corrUrl}
              onChange={(e) => setCorrUrl(e.target.value)}
              placeholder="https://wcd.delhi.gov.in/"
            />
          </div>
        </div>
        <div className="cwg-field" style={{ marginTop: '0.65rem' }}>
          <label htmlFor="cwg-corr-summary">Issue summary</label>
          <input
            id="cwg-corr-summary"
            className="cwg-input"
            value={corrSummary}
            onChange={(e) => setCorrSummary(e.target.value)}
            placeholder="Describe broken link, outdated office circular, or boundary mismatch…"
          />
        </div>
        <div className="cwg-actions">
          <button
            type="button"
            className="cwg-btn"
            onClick={() =>
              setCorrResult(
                onBuildCorrectionDraft({
                  recordId: corrRecordId,
                  issueSummary: corrSummary,
                  proposedUrl: corrUrl,
                }),
              )
            }
          >
            Generate Local Correction Draft
          </button>
        </div>
        {corrResult && (
          <pre className="cwg-pre" style={{ marginTop: '0.75rem' }}>
            {corrResult.ok ? JSON.stringify(corrResult.draft, null, 2) : corrResult.error}
          </pre>
        )}
      </div>
    </section>
  );
}
