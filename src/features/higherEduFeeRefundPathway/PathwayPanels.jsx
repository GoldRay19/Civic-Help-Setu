import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  RACI_MATRIX,
  RELATED_INTERNAL_LINKS,
} from './catalog.js';
import {
  computeReadinessBlockers,
  deriveCertaintyState,
  diffSnapshots,
  estimateRefundWindow,
  evaluateSourceFreshness,
  getChecklistForIssue,
  resolveJurisdictionProfile,
} from './engine.js';
import {
  detectBlockedCredentialOrUpload,
  isAllowedOfficialUrl,
  redactPii,
  validateMaskedCaseRef,
} from './privacy.js';
import {
  AMBIGUITY_STATUSES,
  CERTAINTY_LABELS,
  CERTAINTY_STATES,
  COMMUNITY_REPORT_CATEGORIES,
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_LABELS,
  ISSUE_TYPES,
  REVIEW_STATE_LABELS,
  ROLES,
  STAGE_TRANSITIONS,
  WORKFLOW_STAGES,
  checkRolePermission,
} from './schema.js';

const stageLabel = (id) => WORKFLOW_STAGES.find((s) => s.id === id)?.label || id;
const issueLabel = (id) => ISSUE_TYPES.find((i) => i.id === id)?.label || id;
const jurisdictionName = (id) => JURISDICTION_PROFILES.find((j) => j.id === id)?.name || id;
const roleLabel = (id) => ROLES.find((r) => r.id === id)?.label || id;
const communityCategoryLabel = (id) =>
  COMMUNITY_REPORT_CATEGORIES.find((c) => c.id === id)?.label || id;

export function CaseQueuePanel({
  cases,
  selectedCaseId,
  filters,
  onFilterChange,
  onSelectCase,
  overrides,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  return (
    <section className="hefr-panel" aria-labelledby="hefr-queue-heading">
      <div className="hefr-card">
        <h2 id="hefr-queue-heading">Filter local planning cases</h2>
        <div className="hefr-grid-3">
          <div className="hefr-field">
            <label htmlFor="hefr-filter-query">Search masked ref / title</label>
            <input
              id="hefr-filter-query"
              className="hefr-input"
              type="search"
              value={filters.query}
              onChange={(e) => onFilterChange({ ...filters, query: e.target.value })}
              placeholder="e.g., HFR-UGC-2026-01"
            />
          </div>
          <div className="hefr-field">
            <label htmlFor="hefr-filter-jurisdiction">Jurisdiction / regulator</label>
            <select
              id="hefr-filter-jurisdiction"
              className="hefr-select"
              value={filters.jurisdictionId}
              onChange={(e) => onFilterChange({ ...filters, jurisdictionId: e.target.value })}
            >
              <option value="all">All jurisdictions</option>
              {JURISDICTION_PROFILES.map((j) => (
                <option key={j.id} value={j.id}>{j.name}</option>
              ))}
            </select>
          </div>
          <div className="hefr-field">
            <label htmlFor="hefr-filter-certainty">Certainty state</label>
            <select
              id="hefr-filter-certainty"
              className="hefr-select"
              value={filters.certaintyState}
              onChange={(e) => onFilterChange({ ...filters, certaintyState: e.target.value })}
            >
              <option value="all">All certainty states</option>
              {Object.values(CERTAINTY_STATES).map((state) => (
                <option key={state} value={state}>{CERTAINTY_LABELS[state]}</option>
              ))}
            </select>
          </div>
          <div className="hefr-field">
            <label htmlFor="hefr-filter-issue">Issue type</label>
            <select
              id="hefr-filter-issue"
              className="hefr-select"
              value={filters.issueType}
              onChange={(e) => onFilterChange({ ...filters, issueType: e.target.value })}
            >
              <option value="all">All issue types</option>
              {ISSUE_TYPES.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>
          <div className="hefr-field">
            <label htmlFor="hefr-filter-stage">Workflow stage</label>
            <select
              id="hefr-filter-stage"
              className="hefr-select"
              value={filters.stage}
              onChange={(e) => onFilterChange({ ...filters, stage: e.target.value })}
            >
              <option value="all">All stages</option>
              {WORKFLOW_STAGES.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </div>
          <div className="hefr-field" style={{ justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="hefr-btn"
              onClick={() =>
                onFilterChange({
                  query: '',
                  jurisdictionId: 'all',
                  issueType: 'all',
                  certaintyState: 'all',
                  stage: 'all',
                })
              }
            >
              Clear filters
            </button>
          </div>
        </div>
      </div>

      <div className="hefr-card">
        <h3>Local cases ({cases.length})</h3>
        {cases.length === 0 ? (
          <p className="hefr-hint">No local planning cases match the active filters. Adjust filters or create a new draft.</p>
        ) : (
          <div className="hefr-case-list">
            {cases.map((record) => {
              const resolved = resolveJurisdictionProfile(record.jurisdictionId, overrides, referenceDate);
              const certainty = deriveCertaintyState(record, resolved);
              const isSelected = record.id === selectedCaseId;
              return (
                <article
                  key={record.id}
                  className={`hefr-case-row${isSelected ? ' hefr-case-row--selected' : ''}`}
                >
                  <div style={{ minWidth: 0, flex: '1 1 320px' }}>
                    <strong>{record.maskedRef}</strong> — {record.title}
                    <div className="hefr-meta-row">
                      <span className="hefr-meta-pill">{jurisdictionName(record.jurisdictionId)}</span>
                      <span className="hefr-meta-pill">{issueLabel(record.issueType)}</span>
                      <span className="hefr-meta-pill">Stage: {stageLabel(record.stage)}</span>
                      <span className={`hefr-badge hefr-badge--${certainty}`}>
                        {CERTAINTY_LABELS[certainty]}
                      </span>
                      {record.ambiguityHold?.status === AMBIGUITY_STATUSES.OPEN && (
                        <span className="hefr-badge hefr-badge--conflicting">Open Ambiguity Hold</span>
                      )}
                      <span className="hefr-badge hefr-badge--superseded">Informational Only</span>
                    </div>
                  </div>
                  <div className="hefr-actions">
                    <button
                      type="button"
                      className="hefr-btn hefr-btn--primary"
                      onClick={() => onSelectCase(record.id, true)}
                    >
                      Open pathway
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export function PathwayReviewPanel({
  record,
  actorRole,
  overrides,
  referenceDate = DEFAULT_REFERENCE_DATE,
  onToggleDoc,
  onTransitionStage,
  onRaiseHold,
  onResolveHold,
}) {
  const [holdReason, setHoldReason] = useState('');
  const [resolutionNote, setResolutionNote] = useState('');
  const [stageNote, setStageNote] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [estWithdrawalDate, setEstWithdrawalDate] = useState(record?.withdrawalDate || '');
  const [estCutoffDate, setEstCutoffDate] = useState(record?.lastNotifiedAdmissionDate || '');
  const [estFeePaid, setEstFeePaid] = useState(
    record?.illustrativeFeePaid !== '' && record?.illustrativeFeePaid !== undefined
      ? String(record.illustrativeFeePaid)
      : '',
  );
  const [estCaution, setEstCaution] = useState(Boolean(record?.isCautionDeposit));
  const [estScholarship, setEstScholarship] = useState(Boolean(record?.hasScholarshipAdjustment));
  const [lastRecordId, setLastRecordId] = useState(record?.id);

  if (record && record.id !== lastRecordId) {
    setLastRecordId(record.id);
    setEstWithdrawalDate(record.withdrawalDate || '');
    setEstCutoffDate(record.lastNotifiedAdmissionDate || '');
    setEstFeePaid(
      record.illustrativeFeePaid !== '' && record.illustrativeFeePaid !== undefined
        ? String(record.illustrativeFeePaid)
        : '',
    );
    setEstCaution(Boolean(record.isCautionDeposit));
    setEstScholarship(Boolean(record.hasScholarshipAdjustment));
    setFeedback(null);
  }

  const resolved = useMemo(
    () => (record ? resolveJurisdictionProfile(record.jurisdictionId, overrides, referenceDate) : null),
    [record, overrides, referenceDate],
  );

  const estimate = useMemo(
    () =>
      estimateRefundWindow({
        withdrawalDate: estWithdrawalDate,
        lastNotifiedAdmissionDate: estCutoffDate,
        illustrativeFeePaid: estFeePaid,
        isCautionDeposit: estCaution,
        hasScholarshipAdjustment: estScholarship,
        resolvedProfile: resolved,
      }),
    [estWithdrawalDate, estCutoffDate, estFeePaid, estCaution, estScholarship, resolved],
  );

  if (!record || !resolved) {
    return (
      <section className="hefr-panel">
        <div className="hefr-card">
          <p>Select a case from the Case Queue tab to inspect its authority pathway, refund estimator, checklist, and ambiguity controls.</p>
        </div>
      </section>
    );
  }

  const certainty = deriveCertaintyState(record, resolved);
  const checklist = getChecklistForIssue(record.issueType);
  const blockers = computeReadinessBlockers(record, resolved);
  const allowedTargets = STAGE_TRANSITIONS[record.stage] || [];
  const hasOpenHold = record.ambiguityHold?.status === AMBIGUITY_STATUSES.OPEN;
  const officialDecisionPerm = checkRolePermission(actorRole, 'canIssueOfficialDecision');

  const runAction = (result, successMsg) => {
    if (!result.ok) {
      setFeedback({ type: 'error', text: result.error });
    } else {
      setFeedback({ type: 'ok', text: successMsg });
      setHoldReason('');
      setResolutionNote('');
      setStageNote('');
    }
  };

  return (
    <section className="hefr-panel" aria-labelledby="hefr-review-heading">
      <div className="hefr-card">
        <h2 id="hefr-review-heading">
          {record.maskedRef} — {record.title}
        </h2>
        <div className="hefr-meta-row">
          <span className="hefr-meta-pill">{resolved.name}</span>
          <span className="hefr-meta-pill">Regulator: {resolved.regulatorLabel}</span>
          <span className="hefr-meta-pill">Current stage: {stageLabel(record.stage)}</span>
          <span className={`hefr-badge hefr-badge--${certainty}`}>
            {CERTAINTY_LABELS[certainty]}
          </span>
        </div>
        <p style={{ marginTop: '0.75rem' }}>{record.notes}</p>
        <p className="hefr-hint">
          <strong>Governance boundary:</strong> {officialDecisionPerm.reason}
        </p>
        {resolved.effectiveAuthorityNote && (
          <div className="hefr-banner hefr-banner--info" style={{ marginTop: '0.6rem' }}>
            <strong>Local jurisdiction override note:</strong>
            {resolved.effectiveAuthorityNote}
          </div>
        )}
      </div>

      {blockers.length > 0 && (
        <div className="hefr-card" role="region" aria-label="Readiness blockers and warnings">
          <h3>Readiness blockers & provenance warnings</h3>
          <ul>
            {blockers.map((b) => (
              <li key={b.code}>
                <span className={`hefr-badge hefr-badge--${b.severity === 'blocking' ? 'conflicting' : 'stale'}`}>
                  {b.severity === 'blocking' ? 'Blocking' : 'Warning'}
                </span>{' '}
                {b.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="hefr-grid-2">
        <div className="hefr-card">
          <h3>Authority & escalation matrix</h3>
          <ol className="hefr-authority-list">
            {resolved.authorityChain.map((tier) => (
              <li key={tier.level} className="hefr-authority-item">
                <span className="hefr-meta-pill">Level {tier.level}</span>
                <div>
                  <strong>{tier.body}</strong>
                  <div className="hefr-hint">{tier.role}</div>
                </div>
              </li>
            ))}
          </ol>
          <p className="hefr-hint" style={{ marginTop: '0.75rem' }}>
            <strong>Jurisdiction note:</strong> {resolved.effectiveDeadlineNote}
          </p>
        </div>

        <div className="hefr-card">
          <h3>Illustrative refund-window estimator</h3>
          <p className="hefr-hint">
            Uses configurable day-window slabs for planning only. Output is <strong>never</strong> an officially confirmed payout or legal ruling.
          </p>
          <div className="hefr-grid-2">
            <div className="hefr-field">
              <label htmlFor="hefr-est-withdrawal">Written withdrawal date</label>
              <input
                id="hefr-est-withdrawal"
                type="date"
                className="hefr-input"
                value={estWithdrawalDate}
                onChange={(e) => setEstWithdrawalDate(e.target.value)}
              />
            </div>
            <div className="hefr-field">
              <label htmlFor="hefr-est-cutoff">Notified last date of admission</label>
              <input
                id="hefr-est-cutoff"
                type="date"
                className="hefr-input"
                value={estCutoffDate}
                onChange={(e) => setEstCutoffDate(e.target.value)}
              />
            </div>
          </div>
          <div className="hefr-field">
            <label htmlFor="hefr-est-fee">Illustrative tuition amount (optional, rounded INR)</label>
            <input
              id="hefr-est-fee"
              type="number"
              min="0"
              max="50000000"
              className="hefr-input"
              value={estFeePaid}
              onChange={(e) => setEstFeePaid(e.target.value)}
              placeholder="e.g., 42000"
            />
          </div>
          <div className="hefr-meta-row" style={{ marginBottom: '0.75rem' }}>
            <label className="hefr-control-inline">
              <input
                type="checkbox"
                checked={estCaution}
                onChange={(e) => setEstCaution(e.target.checked)}
              />
              Caution / security deposit
            </label>
            <label className="hefr-control-inline">
              <input
                type="checkbox"
                checked={estScholarship}
                onChange={(e) => setEstScholarship(e.target.checked)}
              />
              Scholarship adjustment / clawback
            </label>
          </div>
          <div className="hefr-banner hefr-banner--warning">
            <strong>
              <span className={`hefr-badge hefr-badge--${estimate.certaintyState}`}>
                {CERTAINTY_LABELS[estimate.certaintyState]}
              </span>
            </strong>
            {estimate.matchedSlab ? (
              <div>
                <div><strong>Indicative band:</strong> {estimate.matchedSlab.label}</div>
                <div><strong>Offset vs cutoff:</strong> {estimate.daysRelativeToCutoff} day(s)</div>
                <div><strong>Reference percentage (unconfirmed):</strong> {estimate.matchedSlab.indicativePercent}% — {estimate.matchedSlab.deductionNote}</div>
                {estimate.illustrativeAmountEstimate !== null && (
                  <div><strong>Illustrative arithmetic only:</strong> INR {estimate.illustrativeAmountEstimate.toLocaleString('en-IN')} (NOT a confirmed entitlement)</div>
                )}
              </div>
            ) : (
              <div>No automated refund slab matched for the current inputs or jurisdiction.</div>
            )}
            {estimate.warnings.map((w, idx) => (
              <div key={idx} className="hefr-hint" style={{ marginTop: '0.35rem' }}>• {w}</div>
            ))}
          </div>
        </div>
      </div>

      <div className="hefr-grid-2">
        <div className="hefr-card">
          <h3>Evidence & preparation checklist</h3>
          <p className="hefr-hint">Saved locally in this browser. Do not upload or paste identity/bank documents.</p>
          <ul className="hefr-checklist">
            {checklist.map((item) => {
              const checked = (record.checkedDocs || []).includes(item.id);
              return (
                <li key={item.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        runAction(
                          onToggleDoc(record.id, item.id),
                          `Updated checklist item: ${item.label}`,
                        )
                      }
                    />
                    <span>
                      {item.label}{' '}
                      <span className="hefr-meta-pill">{item.required ? 'Required' : 'Optional'}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="hefr-card">
          <h3>Workflow transitions & ambiguity hold</h3>
          <div className="hefr-field">
            <label htmlFor="hefr-stage-note">Transition note (optional, PII auto-redacted)</label>
            <input
              id="hefr-stage-note"
              type="text"
              className="hefr-input"
              value={stageNote}
              onChange={(e) => setStageNote(e.target.value)}
              placeholder="e.g., Received written withdrawal receipt"
            />
          </div>
          <div className="hefr-actions" style={{ marginBottom: '1rem' }}>
            {allowedTargets.map((target) => (
              <button
                key={target}
                type="button"
                className="hefr-btn"
                onClick={() =>
                  runAction(
                    onTransitionStage(record.id, target, stageNote, resolved),
                    `Moved case ${record.maskedRef} to "${stageLabel(target)}".`,
                  )
                }
              >
                Move to: {stageLabel(target)}
              </button>
            ))}
          </div>

          <hr style={{ border: 0, borderTop: '1px solid var(--border-main, #cbd5e1)', margin: '0.85rem 0' }} />

          {hasOpenHold ? (
            <div>
              <div className="hefr-banner hefr-banner--error" style={{ marginBottom: '0.65rem' }}>
                <strong>Open Ambiguity Hold</strong>
                <div>Raised by: <code>{record.ambiguityHold.raisedByRole}</code> ({roleLabel(record.ambiguityHold.raisedByRole)})</div>
                <div>Reason: {record.ambiguityHold.reason}</div>
              </div>
              <div className="hefr-field">
                <label htmlFor="hefr-resolve-note">Resolution note (requires a different authorized role, min 8 chars)</label>
                <textarea
                  id="hefr-resolve-note"
                  className="hefr-textarea"
                  value={resolutionNote}
                  onChange={(e) => setResolutionNote(e.target.value)}
                  placeholder="Document which verified official circular resolved the conflict..."
                />
              </div>
              <button
                type="button"
                className="hefr-btn hefr-btn--primary"
                onClick={() =>
                  runAction(
                    onResolveHold(record.id, resolutionNote),
                    `Resolved ambiguity hold on ${record.maskedRef} as ${roleLabel(actorRole)}.`,
                  )
                }
              >
                Resolve ambiguity hold
              </button>
            </div>
          ) : (
            <div>
              <div className="hefr-field">
                <label htmlFor="hefr-hold-reason">Raise ambiguity / conflicting-rule hold (min 8 chars)</label>
                <textarea
                  id="hefr-hold-reason"
                  className="hefr-textarea"
                  value={holdReason}
                  onChange={(e) => setHoldReason(e.target.value)}
                  placeholder="Describe conflicting circular dates, missing syllabus/fee order, or unclear jurisdiction..."
                />
              </div>
              <button
                type="button"
                className="hefr-btn hefr-btn--danger"
                onClick={() =>
                  runAction(
                    onRaiseHold(record.id, holdReason),
                    `Placed ${record.maskedRef} on ambiguity hold.`,
                  )
                }
              >
                Raise ambiguity hold
              </button>
            </div>
          )}

          {feedback && (
            <div
              className={`hefr-feedback ${feedback.type === 'error' ? 'hefr-feedback--error' : 'hefr-feedback--ok'}`}
              role={feedback.type === 'error' ? 'alert' : 'status'}
            >
              {feedback.text}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function SourcesAndConfigPanel({
  actorRole,
  overrides,
  referenceDate = DEFAULT_REFERENCE_DATE,
  onSaveOverride,
  onRevertOverride,
}) {
  const [selectedJurisdiction, setSelectedJurisdiction] = useState(JURISDICTION_PROFILES[0].id);
  const existing = overrides[selectedJurisdiction] || {};
  const [customDeadlineNote, setCustomDeadlineNote] = useState(existing.customDeadlineNote || '');
  const [customAuthorityNote, setCustomAuthorityNote] = useState(existing.customAuthorityNote || '');
  const [verifiedLastCheckedDate, setVerifiedLastCheckedDate] = useState(existing.verifiedLastCheckedDate || '');
  const [feedback, setFeedback] = useState(null);

  const handleSelectJurisdiction = (id) => {
    setSelectedJurisdiction(id);
    const next = overrides[id] || {};
    setCustomDeadlineNote(next.customDeadlineNote || '');
    setCustomAuthorityNote(next.customAuthorityNote || '');
    setVerifiedLastCheckedDate(next.verifiedLastCheckedDate || '');
    setFeedback(null);
  };

  return (
    <section className="hefr-panel" aria-labelledby="hefr-sources-heading">
      <div className="hefr-card">
        <h2 id="hefr-sources-heading">Official source provenance & freshness catalog</h2>
        <p className="hefr-hint">
          Every external link is verified against an HTTPS official-host allowlist. Stale, conflicting, superseded, and missing records are highlighted explicitly and never treated as confirmed facts.
        </p>
        <div className="hefr-table-wrap">
          <table className="hefr-table">
            <thead>
              <tr>
                <th>Source & publisher</th>
                <th>Published / last checked</th>
                <th>Freshness & review state</th>
                <th>Caveats / scope</th>
              </tr>
            </thead>
            <tbody>
              {OFFICIAL_SOURCES.map((src) => {
                const freshness = evaluateSourceFreshness(src, referenceDate);
                const urlCheck = isAllowedOfficialUrl(src.url);
                return (
                  <tr key={src.id}>
                    <td>
                      <strong>{src.title}</strong>
                      <div className="hefr-hint">{src.publisher}</div>
                      {urlCheck.allowed ? (
                        <a href={urlCheck.normalizedUrl} target="_blank" rel="noopener noreferrer">
                          {urlCheck.hostname}
                        </a>
                      ) : (
                        <span className="hefr-badge hefr-badge--conflicting">Blocked URL</span>
                      )}
                    </td>
                    <td>
                      <div>Published: {src.publishedDate || 'Unavailable'}</div>
                      <div>Checked: {freshness.effectiveLastCheckedDate || 'Unknown'}</div>
                      {freshness.ageDays !== null && (
                        <div className="hefr-hint">{freshness.ageDays}d old (max {src.maxFreshnessDays}d)</div>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'grid', gap: '0.3rem', justifyItems: 'start' }}>
                        <span className={`hefr-badge hefr-badge--${freshness.freshnessState}`}>
                          {FRESHNESS_LABELS[freshness.freshnessState]}
                        </span>
                        <span className={`hefr-badge hefr-badge--${src.reviewState}`}>
                          {REVIEW_STATE_LABELS[src.reviewState]}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div>{src.jurisdictionScope}</div>
                      <div className="hefr-hint" style={{ marginTop: '0.25rem' }}>{freshness.warning || src.caveat}</div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="hefr-grid-2">
        <div className="hefr-card">
          <h3>Local jurisdiction rule override (configurable)</h3>
          <p className="hefr-hint">
            Requires <strong>Policy & Source Verifier</strong> or <strong>Local Registry Maintainer</strong> simulated role. Stored only in this browser.
          </p>
          <div className="hefr-field">
            <label htmlFor="hefr-override-jurisdiction">Jurisdiction profile</label>
            <select
              id="hefr-override-jurisdiction"
              className="hefr-select"
              value={selectedJurisdiction}
              onChange={(e) => handleSelectJurisdiction(e.target.value)}
            >
              {JURISDICTION_PROFILES.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name}{overrides[j.id] ? ' (override active)' : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="hefr-field">
            <label htmlFor="hefr-override-date">Local verified last-checked date</label>
            <input
              id="hefr-override-date"
              type="date"
              className="hefr-input"
              value={verifiedLastCheckedDate}
              onChange={(e) => setVerifiedLastCheckedDate(e.target.value)}
            />
          </div>
          <div className="hefr-field">
            <label htmlFor="hefr-override-deadline">Custom session deadline / timeline note</label>
            <textarea
              id="hefr-override-deadline"
              className="hefr-textarea"
              value={customDeadlineNote}
              onChange={(e) => setCustomDeadlineNote(e.target.value)}
              placeholder="e.g., University issued revised admission cutoff circular dated..."
            />
          </div>
          <div className="hefr-field">
            <label htmlFor="hefr-override-authority">Local authority routing note</label>
            <input
              id="hefr-override-authority"
              type="text"
              className="hefr-input"
              value={customAuthorityNote}
              onChange={(e) => setCustomAuthorityNote(e.target.value)}
              placeholder="e.g., Nodal SGRC office updated on official university portal"
            />
          </div>
          <div className="hefr-actions">
            <button
              type="button"
              className="hefr-btn hefr-btn--primary"
              onClick={() => {
                const res = onSaveOverride({
                  jurisdictionId: selectedJurisdiction,
                  customDeadlineNote,
                  customAuthorityNote,
                  verifiedLastCheckedDate,
                });
                setFeedback(
                  res.ok
                    ? { type: 'ok', text: `Saved local override for ${jurisdictionName(selectedJurisdiction)} as ${roleLabel(actorRole)}.` }
                    : { type: 'error', text: res.error },
                );
              }}
            >
              Save local override
            </button>
            <button
              type="button"
              className="hefr-btn"
              onClick={() => {
                const res = onRevertOverride(selectedJurisdiction);
                if (res.ok) {
                  setCustomDeadlineNote('');
                  setCustomAuthorityNote('');
                  setVerifiedLastCheckedDate('');
                  setFeedback({ type: 'ok', text: 'Reverted local override to catalog defaults.' });
                } else {
                  setFeedback({ type: 'error', text: res.error });
                }
              }}
            >
              Revert override
            </button>
          </div>
          {feedback && (
            <div
              className={`hefr-feedback ${feedback.type === 'error' ? 'hefr-feedback--error' : 'hefr-feedback--ok'}`}
              role={feedback.type === 'error' ? 'alert' : 'status'}
            >
              {feedback.text}
            </div>
          )}
        </div>

        <div className="hefr-card">
          <h3>Related Civic Help Setu pathways</h3>
          <p className="hefr-hint">Cross-linked to existing platform tools to avoid duplication.</p>
          <ul>
            {RELATED_INTERNAL_LINKS.map((item) => (
              <li key={item.to} style={{ marginBottom: '0.6rem' }}>
                <Link to={item.to}><strong>{item.label}</strong></Link>
                <div className="hefr-hint">{item.note}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function CommunityReportsPanel({
  reports,
  onSubmitReport,
  onFlagNeedsVerification,
}) {
  const [jurisdictionId, setJurisdictionId] = useState(JURISDICTION_PROFILES[0].id);
  const [category, setCategory] = useState(COMMUNITY_REPORT_CATEGORIES[0].id);
  const [summary, setSummary] = useState('');
  const [feedback, setFeedback] = useState(null);

  const previewRedaction = useMemo(() => redactPii(summary), [summary]);

  return (
    <section className="hefr-panel" aria-labelledby="hefr-community-heading">
      <div className="hefr-card hefr-card--community">
        <div className="hefr-meta-row" style={{ marginBottom: '0.5rem' }}>
          <span className="hefr-badge hefr-badge--unverified">UNVERIFIED — NOT OFFICIAL</span>
          <span className="hefr-meta-pill">Strictly separated from official guidance</span>
        </div>
        <h2 id="hefr-community-heading">Community Reports (Unverified)</h2>
        <p>
          Anecdotal student observations are stored separately from the official source catalog and <strong>never</strong> alter official authority matrices, refund percentages, or escalation checklists. Personal identifiers are auto-redacted.
        </p>

        <div className="hefr-grid-2">
          <div className="hefr-field">
            <label htmlFor="hefr-comm-jurisdiction">Jurisdiction</label>
            <select
              id="hefr-comm-jurisdiction"
              className="hefr-select"
              value={jurisdictionId}
              onChange={(e) => setJurisdictionId(e.target.value)}
            >
              {JURISDICTION_PROFILES.map((j) => (
                <option key={j.id} value={j.id}>{j.name}</option>
              ))}
            </select>
          </div>
          <div className="hefr-field">
            <label htmlFor="hefr-comm-category">Observation category</label>
            <select
              id="hefr-comm-category"
              className="hefr-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {COMMUNITY_REPORT_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="hefr-field">
          <label htmlFor="hefr-comm-summary">Anonymous observation (no names, phone, email, roll no., or bank info)</label>
          <textarea
            id="hefr-comm-summary"
            className="hefr-textarea"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe the reported refund delay, portal discrepancy, or SGRC contact gap..."
          />
          {previewRedaction.hadRedaction && (
            <div className="hefr-hint">
              Auto-redaction preview ({previewRedaction.redactedTypes.join(', ')}): {previewRedaction.sanitized}
            </div>
          )}
        </div>
        <button
          type="button"
          className="hefr-btn"
          onClick={() => {
            const res = onSubmitReport({ jurisdictionId, category, summary });
            if (!res.ok) {
              setFeedback({ type: 'error', text: res.errors.join(' ') });
            } else {
              const redactedNote =
                res.redactedTypes && res.redactedTypes.length > 0
                  ? ` Auto-redacted: ${res.redactedTypes.join(', ')}.`
                  : '';
              setFeedback({ type: 'ok', text: `Saved unverified community observation locally.${redactedNote}` });
              setSummary('');
            }
          }}
        >
          Submit unverified observation (local only)
        </button>

        {feedback && (
          <div
            className={`hefr-feedback ${feedback.type === 'error' ? 'hefr-feedback--error' : 'hefr-feedback--ok'}`}
            role={feedback.type === 'error' ? 'alert' : 'status'}
          >
            {feedback.text}
          </div>
        )}
      </div>

      <div className="hefr-case-list">
        {reports.map((report) => (
          <article key={report.id} className="hefr-card hefr-card--community" style={{ marginBottom: 0 }}>
            <div className="hefr-meta-row" style={{ marginBottom: '0.45rem' }}>
              <span className="hefr-badge hefr-badge--unverified">UNVERIFIED — NOT OFFICIAL</span>
              <span className="hefr-meta-pill">{jurisdictionName(report.jurisdictionId)}</span>
              <span className="hefr-meta-pill">{communityCategoryLabel(report.category)}</span>
              <span className="hefr-hint">Logged: {report.submittedDate}</span>
            </div>
            <p style={{ margin: '0.4rem 0' }}>{report.summary}</p>
            <div className="hefr-actions">
              <button
                type="button"
                className="hefr-btn"
                onClick={() => onFlagNeedsVerification(report.id)}
              >
                Flag as needs verification ({report.needsVerificationVotes})
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function VersionsAndRaciPanel({ record, onRestoreVersion }) {
  const [feedback, setFeedback] = useState(null);
  const history = record?.versionHistory || [];
  const latest = history[history.length - 1];
  const previous = history.length >= 2 ? history[history.length - 2] : null;
  const diffs = previous && latest ? diffSnapshots(previous.snapshot, latest.snapshot) : [];

  return (
    <section className="hefr-panel" aria-labelledby="hefr-versions-heading">
      <div className="hefr-card">
        <h2 id="hefr-versions-heading">Immutable audit trail & snapshot diff</h2>
        {!record ? (
          <p>Select a case from Case Queue to view its version history.</p>
        ) : (
          <>
            <p className="hefr-hint">
              Active case: <strong>{record.maskedRef}</strong>. Restoring a snapshot is non-destructive and creates a new <code>intake_draft</code> version entry.
            </p>
            {diffs.length > 0 && (
              <div className="hefr-banner hefr-banner--info" style={{ marginBottom: '0.9rem' }}>
                <strong>Diff ({previous.versionId} → {latest.versionId})</strong>
                <ul>
                  {diffs.map((d) => (
                    <li key={d.field}>
                      <strong>{d.field}:</strong> <code>{d.before}</code> → <code>{d.after}</code>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="hefr-table-wrap">
              <table className="hefr-table">
                <thead>
                  <tr>
                    <th>Version</th>
                    <th>Timestamp</th>
                    <th>Role</th>
                    <th>Action</th>
                    <th>Restore</th>
                  </tr>
                </thead>
                <tbody>
                  {[...history].reverse().map((entry) => (
                    <tr key={entry.versionId}>
                      <td><code>{entry.versionId}</code></td>
                      <td>{entry.timestamp}</td>
                      <td>{roleLabel(entry.actorRole)}</td>
                      <td>{entry.action}</td>
                      <td>
                        <button
                          type="button"
                          className="hefr-btn"
                          onClick={() => {
                            const res = onRestoreVersion(record.id, entry.versionId);
                            setFeedback(
                              res.ok
                                ? { type: 'ok', text: `Restored ${entry.versionId} as a new intake_draft entry.` }
                                : { type: 'error', text: res.error },
                            );
                          }}
                        >
                          Restore as new draft
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {feedback && (
              <div
                className={`hefr-feedback ${feedback.type === 'error' ? 'hefr-feedback--error' : 'hefr-feedback--ok'}`}
                role={feedback.type === 'error' ? 'alert' : 'status'}
              >
                {feedback.text}
              </div>
            )}
          </>
        )}
      </div>

      <div className="hefr-card">
        <h3>Responsibility matrix (RACI)</h3>
        <p className="hefr-hint">Official fee-refund orders and grievance rulings remain strictly external to Civic Help Setu.</p>
        <div className="hefr-table-wrap">
          <table className="hefr-table">
            <thead>
              <tr>
                <th>Activity</th>
                <th>Student</th>
                <th>Facilitator</th>
                <th>Policy Verifier</th>
                <th>Compliance Reviewer</th>
                <th>Legal Aid</th>
                <th>External Authority</th>
              </tr>
            </thead>
            <tbody>
              {RACI_MATRIX.map((row) => (
                <tr key={row.activity}>
                  <td>{row.activity}</td>
                  <td>{row.student_citizen}</td>
                  <td>{row.intake_facilitator}</td>
                  <td>{row.policy_verifier}</td>
                  <td>{row.compliance_reviewer}</td>
                  <td>{row.legal_aid_observer}</td>
                  <td><strong>{row.external_authority}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export function NewDraftIntakePanel({ onCreateDraft }) {
  const [maskedRef, setMaskedRef] = useState('HFR-UGC-2026-05');
  const [title, setTitle] = useState('');
  const [jurisdictionId, setJurisdictionId] = useState(JURISDICTION_PROFILES[0].id);
  const [issueType, setIssueType] = useState(ISSUE_TYPES[0].id);
  const [withdrawalDate, setWithdrawalDate] = useState('');
  const [lastNotifiedAdmissionDate, setLastNotifiedAdmissionDate] = useState('');
  const [illustrativeFeePaid, setIllustrativeFeePaid] = useState('');
  const [isCautionDeposit, setIsCautionDeposit] = useState(false);
  const [hasScholarshipAdjustment, setHasScholarshipAdjustment] = useState(false);
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState(null);

  const refCheck = validateMaskedCaseRef(maskedRef);
  const blockedCheck = detectBlockedCredentialOrUpload(`${title} ${notes}`);
  const piiPreview = redactPii(notes);

  const handleSubmit = (event) => {
    event.preventDefault();
    const res = onCreateDraft({
      maskedRef,
      title,
      jurisdictionId,
      issueType,
      withdrawalDate,
      lastNotifiedAdmissionDate,
      illustrativeFeePaid,
      isCautionDeposit,
      hasScholarshipAdjustment,
      notes,
    });
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.errors.join(' ') });
      return;
    }
    const redactedNotice =
      res.redactedTypes && res.redactedTypes.length > 0
        ? ` Auto-redacted: ${res.redactedTypes.join(', ')}.`
        : '';
    setFeedback({
      type: 'ok',
      text: `Created local privacy-safe draft ${res.record.maskedRef}.${redactedNotice}`,
    });
    setTitle('');
    setNotes('');
    setIllustrativeFeePaid('');
  };

  return (
    <section className="hefr-panel" aria-labelledby="hefr-intake-heading">
      <div className="hefr-card">
        <h2 id="hefr-intake-heading">Create privacy-safe local planning draft</h2>
        <p className="hefr-hint">
          Minimise personal data. Use a masked code like <code>HFR-UGC-2026-05</code>; never enter Aadhaar, PAN, bank account numbers, OTPs, passwords, or upload prompts.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="hefr-grid-2">
            <div className="hefr-field">
              <label htmlFor="hefr-intake-ref">Masked reference code</label>
              <input
                id="hefr-intake-ref"
                className="hefr-input"
                type="text"
                value={maskedRef}
                onChange={(e) => setMaskedRef(e.target.value)}
                required
              />
              {!refCheck.valid && <span className="hefr-hint" style={{ color: '#991b1b' }}>{refCheck.reason}</span>}
            </div>
            <div className="hefr-field">
              <label htmlFor="hefr-intake-title">Short summary title</label>
              <input
                id="hefr-intake-title"
                className="hefr-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., BSc withdrawal refund acknowledgement pending"
                required
              />
            </div>
          </div>

          <div className="hefr-grid-2">
            <div className="hefr-field">
              <label htmlFor="hefr-intake-jurisdiction">Jurisdiction / regulator profile</label>
              <select
                id="hefr-intake-jurisdiction"
                className="hefr-select"
                value={jurisdictionId}
                onChange={(e) => setJurisdictionId(e.target.value)}
              >
                {JURISDICTION_PROFILES.map((j) => (
                  <option key={j.id} value={j.id}>{j.name}</option>
                ))}
              </select>
            </div>
            <div className="hefr-field">
              <label htmlFor="hefr-intake-issue">Issue type</label>
              <select
                id="hefr-intake-issue"
                className="hefr-select"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
              >
                {ISSUE_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="hefr-grid-3">
            <div className="hefr-field">
              <label htmlFor="hefr-intake-withdrawal">Withdrawal date (optional)</label>
              <input
                id="hefr-intake-withdrawal"
                className="hefr-input"
                type="date"
                value={withdrawalDate}
                onChange={(e) => setWithdrawalDate(e.target.value)}
              />
            </div>
            <div className="hefr-field">
              <label htmlFor="hefr-intake-cutoff">Notified last admission date (optional)</label>
              <input
                id="hefr-intake-cutoff"
                className="hefr-input"
                type="date"
                value={lastNotifiedAdmissionDate}
                onChange={(e) => setLastNotifiedAdmissionDate(e.target.value)}
              />
            </div>
            <div className="hefr-field">
              <label htmlFor="hefr-intake-fee">Illustrative fee amount (optional)</label>
              <input
                id="hefr-intake-fee"
                className="hefr-input"
                type="number"
                min="0"
                max="50000000"
                value={illustrativeFeePaid}
                onChange={(e) => setIllustrativeFeePaid(e.target.value)}
              />
            </div>
          </div>

          <div className="hefr-meta-row" style={{ marginBottom: '0.75rem' }}>
            <label className="hefr-control-inline">
              <input
                type="checkbox"
                checked={isCautionDeposit}
                onChange={(e) => setIsCautionDeposit(e.target.checked)}
              />
              Involves caution / security deposit
            </label>
            <label className="hefr-control-inline">
              <input
                type="checkbox"
                checked={hasScholarshipAdjustment}
                onChange={(e) => setHasScholarshipAdjustment(e.target.checked)}
              />
              Involves scholarship adjustment / clawback
            </label>
          </div>

          <div className="hefr-field">
            <label htmlFor="hefr-intake-notes">Notes (auto-redacted for phone, email, Aadhaar, PAN, roll numbers)</label>
            <textarea
              id="hefr-intake-notes"
              className="hefr-textarea"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Summarize dates, correspondence status, and any rule conflict..."
            />
            {blockedCheck.blocked && (
              <div className="hefr-feedback hefr-feedback--error" role="alert">
                Blocked sensitive phrase detected: {blockedCheck.matches.join(', ')}. Remove secrets or upload prompts before saving.
              </div>
            )}
            {!blockedCheck.blocked && piiPreview.hadRedaction && (
              <div className="hefr-banner hefr-banner--warning" style={{ marginTop: '0.45rem' }}>
                <strong>Auto-redaction preview ({piiPreview.redactedTypes.join(', ')})</strong>
                <div>{piiPreview.sanitized}</div>
              </div>
            )}
          </div>

          <button type="submit" className="hefr-btn hefr-btn--primary">
            Save local planning draft
          </button>
        </form>

        {feedback && (
          <div
            className={`hefr-feedback ${feedback.type === 'error' ? 'hefr-feedback--error' : 'hefr-feedback--ok'}`}
            role={feedback.type === 'error' ? 'alert' : 'status'}
          >
            {feedback.text}
          </div>
        )}
      </div>
    </section>
  );
}
