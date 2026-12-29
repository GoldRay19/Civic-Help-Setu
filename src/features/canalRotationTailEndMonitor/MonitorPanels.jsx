/**
 * @file MonitorPanels.jsx
 * @description Accessible, mobile-friendly tab panels for the Canal Rotation
 * Schedule & Tail-End Water Access Monitor (#6447).
 */

import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  PLAIN_LANGUAGE_GLOSSARY,
  REQUIRED_STEPS_CHECKLIST,
  STATE_OPTIONS,
} from './catalog.js';
import {
  buildNoticeHistoryChains,
  evaluateSourceHealth,
  getStateName,
  resolveAuthorityAndEscalation,
} from './engine.js';
import {
  CLOSURE_REASONS,
  CLOSURE_STATUSES,
  COMPLAINT_CATEGORIES,
  COMPLAINT_STAGES,
  DEPARTMENTS,
  NON_SUBMISSION_NOTICE,
  NOTICE_LIFECYCLE_STATES,
  NOTICE_TYPES,
  REACH_POSITIONS,
  ROTATION_MODELS,
  SEASONS,
  SERVICE_VARIATIONS,
  SOURCE_HEALTH_CODES,
} from './schema.js';

const BADGE_PREFIX = Object.freeze({
  [SOURCE_HEALTH_CODES.FRESH]: '[VERIFIED]',
  [SOURCE_HEALTH_CODES.REVIEW_DUE_SOON]: '[REVIEW DUE]',
  [SOURCE_HEALTH_CODES.STALE]: '[STALE]',
  [SOURCE_HEALTH_CODES.CONFLICTING]: '[CONFLICT]',
  [SOURCE_HEALTH_CODES.UNAVAILABLE]: '[UNAVAILABLE]',
  [SOURCE_HEALTH_CODES.MISSING_DATE]: '[DATE MISSING]',
  [SOURCE_HEALTH_CODES.MISSING_PROVENANCE]: '[INCOMPLETE]',
});

export function SourceStatusBadge({ health }) {
  const code = health?.code || SOURCE_HEALTH_CODES.MISSING_PROVENANCE;
  const prefix = BADGE_PREFIX[code] || '[CHECK]';
  return (
    <span className={`crm-badge crm-badge--${code}`}>
      <span aria-hidden="true">{prefix}</span> {health?.label || 'Unverified'}
    </span>
  );
}

export function SourceReferenceLine({ source, health }) {
  if (!source) {
    return (
      <p className="crm-source-line">
        <strong>Official Source:</strong> Missing source metadata — verify locally.
      </p>
    );
  }
  const safeHref = health?.safeHref || '';
  return (
    <div className="crm-source-line">
      <div className="crm-source-line__head">
        <SourceStatusBadge health={health} />
        <span className="crm-muted">
          Jurisdiction: <strong>{source.jurisdiction}</strong> · Last verified:{' '}
          <strong>{source.lastVerifiedDate || 'Not recorded'}</strong>
        </span>
      </div>
      <p className="crm-source-line__body">
        <strong>{source.authority}:</strong>{' '}
        {safeHref ? (
          <a href={safeHref} target="_blank" rel="noopener noreferrer" className="crm-link">
            {source.name}
          </a>
        ) : (
          <span>
            {source.name} (clickable link withheld — source unavailable or HTTPS pending)
          </span>
        )}
      </p>
      {source.rawDomainNote && (
        <p className="crm-small crm-muted">Recorded domain note: {source.rawDomainNote}</p>
      )}
      {health?.code === SOURCE_HEALTH_CODES.CONFLICTING && (
        <p className="crm-callout crm-callout--critical" role="note">
          <strong>Conflicting notices:</strong> {health.note}
        </p>
      )}
      {health?.code === SOURCE_HEALTH_CODES.UNAVAILABLE && (
        <p className="crm-callout crm-callout--critical" role="note">
          <strong>Source unavailable:</strong> {health.note}
        </p>
      )}
      {(health?.code === SOURCE_HEALTH_CODES.STALE ||
        health?.code === SOURCE_HEALTH_CODES.MISSING_DATE) && (
        <p className="crm-callout crm-callout--warning" role="note">
          <strong>Freshness caution:</strong> {health.note}
        </p>
      )}
    </div>
  );
}

function getSeasonLabel(seasonId) {
  return SEASONS.find((s) => s.id === seasonId)?.label || seasonId;
}

function getDeptLabel(deptId) {
  return DEPARTMENTS.find((d) => d.id === deptId)?.label || deptId;
}

function getReachLabel(reachId) {
  return REACH_POSITIONS.find((r) => r.id === reachId)?.label || reachId;
}

export function RotationSchedulesPanel({
  schedules,
  filters,
  onFilterChange,
  onResetFilters,
}) {
  return (
    <section aria-labelledby="crm-schedules-heading" className="crm-panel">
      <div className="crm-panel__header">
        <h2 id="crm-schedules-heading">Published Canal Rotation Schedules</h2>
        <p className="crm-muted">
          Compare seasonal turn rosters across head, middle, and tail-end reaches. Schedules tied to
          conflicting or unavailable sources withhold turn hours rather than guessing.
        </p>
      </div>

      <div className="crm-inline-controls">
        <label className="crm-field">
          <span>Reach Position</span>
          <select
            value={filters.reach}
            onChange={(e) => onFilterChange({ reach: e.target.value })}
          >
            {REACH_POSITIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="crm-field">
          <span>Sort Schedules</span>
          <select
            value={filters.sortBy}
            onChange={(e) => onFilterChange({ sortBy: e.target.value })}
          >
            <option value="verified_desc">Most recently verified</option>
            <option value="state_asc">State (A–Z)</option>
            <option value="cycle_asc">Shortest cycle length</option>
          </select>
        </label>

        <label className="crm-checkbox-row">
          <input
            type="checkbox"
            checked={filters.hideUnverified}
            onChange={(e) => onFilterChange({ hideUnverified: e.target.checked })}
          />
          <span>Hide stale, conflicting, or unavailable sources</span>
        </label>
      </div>

      {schedules.length === 0 ? (
        <EmptyState
          title="No rotation schedules match these filters"
          message="Try clearing your search query, switching season to All Seasons, or showing unverified/stale sources."
          actionLabel="Reset Filters"
          onAction={onResetFilters}
          provenanceNote="Coverage varies by state and command area. Use the Escalation Routes tab if your locality is not yet listed."
        />
      ) : (
        <div className="crm-card-grid">
          {schedules.map((item) => (
            <article key={item.id} className="crm-card">
              <div className="crm-card__top">
                <span className="crm-pill">{getSeasonLabel(item.season)}</span>
                <span className="crm-pill crm-pill--subtle">
                  {getStateName(item.stateCode)} · {item.district}
                </span>
                {item.isIllustrative && (
                  <span className="crm-pill crm-pill--outline">Illustrative record</span>
                )}
              </div>

              <h3>{item.title}</h3>
              <p className="crm-small crm-muted">
                <strong>Command Area:</strong> {item.commandArea?.name || item.commandAreaId} ·{' '}
                <strong>Department:</strong> {getDeptLabel(item.department)}
              </p>
              <p className="crm-small">
                <strong>Model:</strong> {ROTATION_MODELS[item.rotationModel] || item.rotationModel}{' '}
                · <strong>Cycle:</strong> {item.cycleDays} days · <strong>Effective:</strong>{' '}
                {item.effectiveFrom} to {item.effectiveTo}
              </p>
              <p className="crm-small crm-muted">
                <strong>Revision:</strong> {item.revisionNote}
              </p>

              {item.timingsWithheld ? (
                <div className="crm-callout crm-callout--critical" role="note">
                  <strong>Turn timings withheld:</strong> Because the backing official source is{' '}
                  <strong>{item.sourceHealth.label}</strong>, specific gate-opening hours are not
                  shown as confirmed. Check the authority office directly via the Escalation Routes
                  tab.
                </div>
              ) : (
                <div className="crm-table-wrap">
                  <table className="crm-mini-table">
                    <caption className="crm-sr-only">
                      Reach windows for {item.title}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Reach</th>
                        <th scope="col">Outlets</th>
                        <th scope="col">Published Turn Window</th>
                      </tr>
                    </thead>
                    <tbody>
                      {item.reachWindows.map((rw) => (
                        <tr
                          key={`${item.id}-${rw.reach}`}
                          className={rw.reach === 'tail' ? 'crm-row-tail' : ''}
                        >
                          <td>{getReachLabel(rw.reach)}</td>
                          <td>{rw.outletRange}</td>
                          <td>{rw.window}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <p className="crm-small">{item.notes}</p>
              <SourceReferenceLine source={item.source} health={item.sourceHealth} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function NoticesAndClosuresPanel({
  notices,
  allNoticesForHistory,
  closures,
  filters,
  onFilterChange,
  onResetFilters,
}) {
  const [showChainView, setShowChainView] = useState(false);
  const chains = buildNoticeHistoryChains(allNoticesForHistory).filter(
    (chain) => chain.revisionCount > 1
  );

  return (
    <section aria-labelledby="crm-notices-heading" className="crm-panel">
      <div className="crm-panel__header">
        <h2 id="crm-notices-heading">Outlet-Level Notices, History & Maintenance Closures</h2>
        <p className="crm-muted">
          Track active turn advisories alongside superseded, archived, or withdrawn notices so
          changes remain transparent. Review planned desilting and repair closures before filing a
          supply complaint.
        </p>
      </div>

      <div className="crm-inline-controls">
        <label className="crm-checkbox-row">
          <input
            type="checkbox"
            checked={filters.includeHistory}
            onChange={(e) => onFilterChange({ includeHistory: e.target.checked })}
          />
          <span>Include notice history (superseded, archived, withdrawn)</span>
        </label>

        <label className="crm-field">
          <span>Closure Status</span>
          <select
            value={filters.closureStatus}
            onChange={(e) => onFilterChange({ closureStatus: e.target.value })}
          >
            <option value="all">All Closure Statuses</option>
            {Object.entries(CLOSURE_STATUSES).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className="crm-btn crm-btn--secondary"
          onClick={() => setShowChainView((prev) => !prev)}
          aria-pressed={showChainView && filters.includeHistory}
          disabled={!filters.includeHistory}
        >
          {showChainView && filters.includeHistory
            ? 'Hide Revision Chains'
            : `Show Revision Chains (${chains.length})`}
        </button>
      </div>

      {showChainView && filters.includeHistory && chains.length > 0 && (
        <div className="crm-callout crm-callout--info">
          <h3>Notice Revision Chains</h3>
          {chains.map((chain) => (
            <div key={chain.latestNoticeId} className="crm-chain">
              <p className="crm-small">
                <strong>Outlet:</strong> {chain.outletCode} ({chain.revisionCount} versions tracked)
              </p>
              <ol className="crm-chain-list">
                {chain.entries.map((entry) => (
                  <li key={entry.id}>
                    <strong>[{entry.lifecycleState.toUpperCase()}]</strong> {entry.publishedDate} —{' '}
                    {entry.title}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      )}

      <div className="crm-subsection">
        <h3>Outlet-Level Notices ({notices.length})</h3>
        {notices.length === 0 ? (
          <EmptyState
            title="No outlet notices found"
            message="Enable notice history or reset active filters to view available notices."
            actionLabel="Reset Filters"
            onAction={onResetFilters}
          />
        ) : (
          <div className="crm-card-grid">
            {notices.map((notice) => {
              const lifecycleLabel =
                NOTICE_LIFECYCLE_STATES.find((s) => s.id === notice.lifecycleState)?.label ||
                notice.lifecycleState;
              return (
                <article
                  key={notice.id}
                  className={`crm-card ${notice.lifecycleState !== 'active' ? 'crm-card--historical' : ''}`}
                >
                  <div className="crm-card__top">
                    <span className={`crm-pill crm-pill--state-${notice.lifecycleState}`}>
                      [{lifecycleLabel.toUpperCase()}]
                    </span>
                    <span className="crm-pill crm-pill--subtle">
                      {NOTICE_TYPES[notice.noticeType] || notice.noticeType}
                    </span>
                    <span className="crm-pill crm-pill--outline">
                      {getStateName(notice.stateCode)} · {notice.district}
                    </span>
                  </div>
                  <h4>{notice.title}</h4>
                  <p className="crm-small crm-muted">
                    <strong>Outlet / Reach:</strong> {notice.outletCode} ({getReachLabel(notice.reach)}) ·{' '}
                    <strong>Published:</strong> {notice.publishedDate} · <strong>Effective:</strong>{' '}
                    {notice.effectiveDate}
                  </p>
                  <p className="crm-small">{notice.summary}</p>
                  {notice.supersedesId && (
                    <p className="crm-small crm-muted">
                      Replaces earlier notice <code>{notice.supersedesId}</code>.
                    </p>
                  )}
                  {notice.supersededById && (
                    <p className="crm-small crm-muted">
                      Replaced by newer notice <code>{notice.supersededById}</code>.
                    </p>
                  )}
                  <SourceReferenceLine source={notice.source} health={notice.sourceHealth} />
                </article>
              );
            })}
          </div>
        )}
      </div>

      <div className="crm-subsection">
        <h3>Maintenance Closures & Desilting Windows ({closures.length})</h3>
        {closures.length === 0 ? (
          <EmptyState
            title="No maintenance closures match these filters"
            message="Adjust the closure status or state/season filters to view other recorded closures."
            actionLabel="Reset Filters"
            onAction={onResetFilters}
          />
        ) : (
          <div className="crm-card-grid">
            {closures.map((closure) => (
              <article key={closure.id} className="crm-card">
                <div className="crm-card__top">
                  <span className={`crm-pill crm-pill--closure-${closure.status}`}>
                    [{(CLOSURE_STATUSES[closure.status] || closure.status).toUpperCase()}]
                  </span>
                  <span className="crm-pill crm-pill--subtle">
                    {CLOSURE_REASONS[closure.reason] || closure.reason}
                  </span>
                  <span className="crm-pill crm-pill--outline">
                    {getStateName(closure.stateCode)} · {closure.district}
                  </span>
                </div>
                <h4>{closure.title}</h4>
                <p className="crm-small">
                  <strong>Window:</strong> {closure.startDate} to {closure.expectedReopenDate} ·{' '}
                  <strong>Affected Reach:</strong> {closure.affectedReach}
                </p>
                <p className="crm-small crm-muted">
                  <strong>Contingency note:</strong> {closure.contingencyNote}
                </p>
                <SourceReferenceLine source={closure.source} health={closure.sourceHealth} />
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function TailEndComplaintPanel({
  complaints,
  completedStepIds,
  onToggleStep,
  onAddComplaint,
  onAdvanceStage,
  onDeleteComplaint,
  onLoadSamples,
  onExportJson,
  onExportCsv,
  onExportMarkdown,
  referenceDate,
}) {
  const [form, setForm] = useState({
    stateCode: 'MH',
    district: '',
    department: 'wrd_irrigation',
    categoryId: 'tail_end_no_water',
    commandAreaLabel: '',
    outletRef: '',
    observationDate: referenceDate,
    receiptRef: '',
    summary: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [formNotice, setFormNotice] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = onAddComplaint({ ...form, completedStepIds });
    if (!result.ok) {
      setFormErrors(result.errors);
      setFormNotice('');
      return;
    }
    setFormErrors({});
    const redactionNote =
      result.redactedCount > 0
        ? ` Automatic privacy guard redacted ${result.redactedCount} sensitive item(s) (${result.redactedKinds.join(', ')}) before local saving.`
        : '';
    setFormNotice(
      `Saved locally in your browser (NOT submitted to any government department).${redactionNote}`
    );
    setForm((prev) => ({
      ...prev,
      commandAreaLabel: '',
      outletRef: '',
      receiptRef: '',
      summary: '',
    }));
  };

  return (
    <section aria-labelledby="crm-complaints-heading" className="crm-panel">
      <div className="crm-panel__header">
        <h2 id="crm-complaints-heading">Tail-End Supply Complaint Prep & Local Tracker</h2>
        <p className="crm-muted">
          Prepare a structured, privacy-safe log of missed or shortened tail-end turns before filing
          directly with the irrigation office or state grievance portal.
        </p>
        <div className="crm-callout crm-callout--warning" role="note">
          <strong>Important:</strong> {NON_SUBMISSION_NOTICE}
        </div>
      </div>

      <div className="crm-subsection">
        <h3>Required Steps & Documents Checklist</h3>
        <p className="crm-small crm-muted">
          Completed locally: {completedStepIds.length} / {REQUIRED_STEPS_CHECKLIST.length}
        </p>
        <ul className="crm-checklist">
          {REQUIRED_STEPS_CHECKLIST.map((item) => {
            const checked = completedStepIds.includes(item.id);
            return (
              <li key={item.id} className="crm-checklist__item">
                <label className="crm-checkbox-row crm-checkbox-row--block">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleStep(item.id)}
                  />
                  <span>
                    <strong>
                      Step {item.step} [{item.requirementType.toUpperCase()}]:
                    </strong>{' '}
                    {item.label}
                  </span>
                </label>
                <p className="crm-small crm-muted crm-checklist__note">{item.plainExplanation}</p>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="crm-subsection">
        <h3>Create Privacy-Safe Local Supply Log Entry</h3>
        <p className="crm-small crm-muted">
          Do NOT enter Aadhaar, PAN, mobile numbers, bank details, emails, GPS coordinates, or
          private farmer names. Detected patterns are automatically masked before saving in this
          browser only.
        </p>

        <form onSubmit={handleSubmit} className="crm-form" noValidate>
          <div className="crm-form-grid">
            <label className="crm-field">
              <span>State / UT *</span>
              <select
                value={form.stateCode}
                onChange={(e) => setForm((p) => ({ ...p, stateCode: e.target.value }))}
              >
                {STATE_OPTIONS.filter((s) => s.code !== 'ALL').map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))}
              </select>
              {formErrors.stateCode && (
                <span className="crm-error-text" role="alert">
                  {formErrors.stateCode}
                </span>
              )}
            </label>

            <label className="crm-field">
              <span>District / Circle (optional)</span>
              <input
                type="text"
                value={form.district}
                onChange={(e) => setForm((p) => ({ ...p, district: e.target.value }))}
                placeholder="e.g. Pune"
              />
            </label>

            <label className="crm-field">
              <span>Department Track</span>
              <select
                value={form.department}
                onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
              >
                {DEPARTMENTS.filter((d) => d.id !== 'all').map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="crm-field">
              <span>Supply Issue Category *</span>
              <select
                value={form.categoryId}
                onChange={(e) => setForm((p) => ({ ...p, categoryId: e.target.value }))}
              >
                {COMPLAINT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              {formErrors.categoryId && (
                <span className="crm-error-text" role="alert">
                  {formErrors.categoryId}
                </span>
              )}
            </label>

            <label className="crm-field">
              <span>Canal / Command Area Name *</span>
              <input
                type="text"
                value={form.commandAreaLabel}
                onChange={(e) => setForm((p) => ({ ...p, commandAreaLabel: e.target.value }))}
                placeholder="e.g. Distributary D-12"
              />
              {formErrors.commandAreaLabel && (
                <span className="crm-error-text" role="alert">
                  {formErrors.commandAreaLabel}
                </span>
              )}
            </label>

            <label className="crm-field">
              <span>Outlet Code / Reach Landmark *</span>
              <input
                type="text"
                value={form.outletRef}
                onChange={(e) => setForm((p) => ({ ...p, outletRef: e.target.value }))}
                placeholder="e.g. Outlet 44 (Tail Reach)"
              />
              {formErrors.outletRef && (
                <span className="crm-error-text" role="alert">
                  {formErrors.outletRef}
                </span>
              )}
            </label>

            <label className="crm-field">
              <span>Observation Date (YYYY-MM-DD) *</span>
              <input
                type="date"
                value={form.observationDate}
                onChange={(e) => setForm((p) => ({ ...p, observationDate: e.target.value }))}
              />
              {formErrors.observationDate && (
                <span className="crm-error-text" role="alert">
                  {formErrors.observationDate}
                </span>
              )}
            </label>

            <label className="crm-field">
              <span>Receipt / Diary Reference (auto-masked)</span>
              <input
                type="text"
                value={form.receiptRef}
                onChange={(e) => setForm((p) => ({ ...p, receiptRef: e.target.value }))}
                placeholder="e.g. DIV-2026-1094"
              />
              {formErrors.receiptRef && (
                <span className="crm-error-text" role="alert">
                  {formErrors.receiptRef}
                </span>
              )}
            </label>
          </div>

          <label className="crm-field">
            <span>Factual Supply Observation Summary (15–600 chars, no PII) *</span>
            <textarea
              rows={3}
              value={form.summary}
              onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
              placeholder="Describe scheduled turn timing, actual observed flow, and whether a closure notice was displayed..."
            />
            {formErrors.summary && (
              <span className="crm-error-text" role="alert">
                {formErrors.summary}
              </span>
            )}
          </label>

          {formErrors.form && (
            <p className="crm-error-text" role="alert">
              {formErrors.form}
            </p>
          )}
          {formNotice && (
            <p className="crm-callout crm-callout--ok" role="status" aria-live="polite">
              {formNotice}
            </p>
          )}

          <div className="crm-button-row">
            <button type="submit" className="crm-btn crm-btn--primary">
              Save Draft Locally
            </button>
            <button
              type="button"
              className="crm-btn crm-btn--secondary"
              onClick={onLoadSamples}
            >
              Load Synthetic Sample Logs
            </button>
            <button
              type="button"
              className="crm-btn crm-btn--secondary"
              onClick={onExportJson}
              disabled={complaints.length === 0}
            >
              Export JSON
            </button>
            <button
              type="button"
              className="crm-btn crm-btn--secondary"
              onClick={onExportCsv}
              disabled={complaints.length === 0}
            >
              Export CSV
            </button>
          </div>
        </form>
      </div>

      <div className="crm-subsection">
        <h3>Saved Local Logs ({complaints.length})</h3>
        {complaints.length === 0 ? (
          <EmptyState
            title="No local complaint drafts yet"
            message="Create a privacy-safe local draft above or load the non-PII synthetic sample logs to test tracking and exports."
            actionLabel="Load Synthetic Samples"
            onAction={onLoadSamples}
          />
        ) : (
          <div className="crm-card-grid">
            {complaints.map((entry) => {
              const catLabel =
                COMPLAINT_CATEGORIES.find((c) => c.id === entry.categoryId)?.label ||
                entry.categoryId;
              return (
                <article key={entry.id} className="crm-card">
                  <div className="crm-card__top">
                    <span className="crm-pill">
                      {entry.isSyntheticSample ? 'Synthetic sample' : 'Local draft'}
                    </span>
                    <span className="crm-pill crm-pill--outline">
                      {getStateName(entry.stateCode)}
                      {entry.district ? ` · ${entry.district}` : ''}
                    </span>
                    {entry.receiptRef && (
                      <span className="crm-pill crm-pill--subtle">Ref: {entry.receiptRef}</span>
                    )}
                  </div>
                  <h4>{entry.commandAreaLabel}</h4>
                  <p className="crm-small crm-muted">
                    <strong>Outlet:</strong> {entry.outletRef} · <strong>Observed:</strong>{' '}
                    {entry.observationDate} · <strong>Updated:</strong> {entry.updatedAt}
                  </p>
                  <p className="crm-small">
                    <strong>Category:</strong> {catLabel}
                  </p>
                  <p className="crm-small">{entry.summary}</p>
                  <div className="crm-card-actions">
                    <label className="crm-field crm-field--compact">
                      <span>Local Progress Stage</span>
                      <select
                        value={entry.stageId}
                        onChange={(e) => onAdvanceStage(entry.id, e.target.value)}
                      >
                        {COMPLAINT_STAGES.map((stage) => (
                          <option key={stage.id} value={stage.id}>
                            {stage.order}. {stage.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      className="crm-btn crm-btn--secondary"
                      onClick={() => onExportMarkdown(entry)}
                    >
                      Download Prep Sheet (.md)
                    </button>
                    <button
                      type="button"
                      className="crm-btn crm-btn--danger"
                      onClick={() => onDeleteComplaint(entry.id)}
                    >
                      Remove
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

export function EscalationAndAuthorityPanel({ sources, referenceDate, defaultStateCode }) {
  const [stateCode, setStateCode] = useState(
    defaultStateCode && defaultStateCode !== 'ALL' ? defaultStateCode : 'MH'
  );
  const [district, setDistrict] = useState('');
  const [department, setDepartment] = useState('wrd_irrigation');
  const [serviceVariation, setServiceVariation] = useState('tail_end_complaint');
  const [categoryId, setCategoryId] = useState('tail_end_no_water');

  const selectedStateMeta = STATE_OPTIONS.find((s) => s.code === stateCode);
  const resolved = resolveAuthorityAndEscalation(
    { stateCode, district, department, serviceVariation, categoryId },
    { sources, referenceDate }
  );

  return (
    <section aria-labelledby="crm-escalation-heading" className="crm-panel">
      <div className="crm-panel__header">
        <h2 id="crm-escalation-heading">Irrigation Authority & Tiered Escalation Routes</h2>
        <p className="crm-muted">
          Identify the responsible irrigation office hierarchy, required documents, and official
          grievance channel for your state, district, department, and service type.
        </p>
      </div>

      <div className="crm-form-grid">
        <label className="crm-field">
          <span>State / UT</span>
          <select
            value={stateCode}
            onChange={(e) => {
              setStateCode(e.target.value);
              setDistrict('');
            }}
          >
            {STATE_OPTIONS.filter((s) => s.code !== 'ALL').map((s) => (
              <option key={s.code} value={s.code}>
                {s.name}
              </option>
            ))}
          </select>
        </label>

        <label className="crm-field">
          <span>District / Project Zone</span>
          <select value={district} onChange={(e) => setDistrict(e.target.value)}>
            <option value="">All / Unspecified District</option>
            {(selectedStateMeta?.districts || []).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>

        <label className="crm-field">
          <span>Department Track</span>
          <select value={department} onChange={(e) => setDepartment(e.target.value)}>
            {DEPARTMENTS.filter((d) => d.id !== 'all').map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>

        <label className="crm-field">
          <span>Service Variation</span>
          <select
            value={serviceVariation}
            onChange={(e) => setServiceVariation(e.target.value)}
          >
            {SERVICE_VARIATIONS.map((sv) => (
              <option key={sv.id} value={sv.id}>
                {sv.label}
              </option>
            ))}
          </select>
        </label>

        <label className="crm-field">
          <span>Supply Issue Category</span>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {COMPLAINT_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="crm-callout crm-callout--info">
        <h3>{resolved.departmentName}</h3>
        <p className="crm-small">{resolved.districtNote}</p>
        <p className="crm-small">
          <strong>Service guidance:</strong> {resolved.serviceGuidance}
        </p>
        <p className="crm-small crm-muted">{resolved.statutoryContext}</p>
        {resolved.isFallbackState && (
          <p className="crm-small">
            <strong>Generic fallback active:</strong> Verify exact local acts and office addresses
            at your District Collectorate or Sub-Divisional Canal Office.
          </p>
        )}
        <SourceReferenceLine source={resolved.primarySource} health={resolved.primaryHealth} />
        {resolved.primaryHealth.code === SOURCE_HEALTH_CODES.UNAVAILABLE &&
          resolved.fallbackSource && (
            <div className="crm-subsection">
              <p className="crm-small">
                <strong>Fallback National Portal:</strong>
              </p>
              <SourceReferenceLine
                source={resolved.fallbackSource}
                health={resolved.fallbackHealth}
              />
            </div>
          )}
      </div>

      <ol className="crm-ladder">
        {resolved.escalationLadder.map((tier) => (
          <li key={tier.tier} className="crm-card">
            <div className="crm-card__top">
              <span className="crm-pill">Tier {tier.tier}</span>
              <strong>{tier.title}</strong>
            </div>
            <p className="crm-small">
              <strong>Authority Role:</strong> {tier.authorityRole}
            </p>
            <p className="crm-small">{tier.action}</p>
            <p className="crm-small crm-muted">
              <strong>Documents to carry / attach:</strong> {tier.documents.join(' · ')}
            </p>
            <SourceReferenceLine source={tier.source} health={tier.sourceHealth} />
          </li>
        ))}
      </ol>
    </section>
  );
}

export function SourcesAndGlossaryPanel({ sources, referenceDate }) {
  return (
    <section aria-labelledby="crm-sources-heading" className="crm-panel">
      <div className="crm-panel__header">
        <h2 id="crm-sources-heading">Official Sources Audit & Plain-Language Glossary</h2>
        <p className="crm-muted">
          Every clickable link is restricted to HTTPS on verified <code>.gov.in</code>,{' '}
          <code>.nic.in</code>, or <code>.res.in</code> domains. Freshness is evaluated relative to{' '}
          <strong>{referenceDate}</strong>.
        </p>
      </div>

      <div className="crm-table-wrap">
        <table className="crm-table">
          <caption>
            Official irrigation portals, verification dates, and availability status ({sources.length}{' '}
            entries)
          </caption>
          <thead>
            <tr>
              <th scope="col">Source / Portal</th>
              <th scope="col">Jurisdiction</th>
              <th scope="col">Issuing Authority</th>
              <th scope="col">Last Verified</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {sources.map((src) => {
              const health = evaluateSourceHealth(src, referenceDate);
              return (
                <tr key={src.id}>
                  <td>
                    {health.safeHref ? (
                      <a
                        href={health.safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="crm-link"
                      >
                        {src.name}
                      </a>
                    ) : (
                      <span>{src.name} (link withheld)</span>
                    )}
                    {src.notes && <div className="crm-small crm-muted">{src.notes}</div>}
                  </td>
                  <td>{src.jurisdiction}</td>
                  <td>{src.authority}</td>
                  <td>{src.lastVerifiedDate || 'Not recorded'}</td>
                  <td>
                    <SourceStatusBadge health={health} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="crm-subsection">
        <h3>Plain-Language Canal & Irrigation Glossary</h3>
        <dl className="crm-glossary">
          {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
            <div key={item.term} className="crm-glossary__item">
              <dt>{item.term}</dt>
              <dd>{item.definition}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
