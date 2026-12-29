/**
 * @file HubPanels.jsx
 * @description Accessible, responsive panel views for the 6-tab Irrigation Canal
 * Schedule and Water-Release Notice Verification Hub (#7492).
 */

import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AUTHORITY_TIERS,
  EMERGENCY_CONTACTS,
  ESCALATION_LADDER,
  GLOSSARY_TERMS,
  JURISDICTIONS,
} from './catalog.js';
import { getCanalSystemsForState } from './engine.js';
import { isAllowlistedOfficialUrl, isSafeEmergencyTel } from './privacy.js';
import {
  BINDING_SCOPES,
  COMMUNITY_REPORT_CATEGORIES,
  CORRECTION_ISSUE_TYPES,
  NOTICE_TYPES,
  PROVENANCE_TYPES,
  REACH_POSITIONS,
  SEASON_OPTIONS,
  SOURCE_HEALTH_STATUSES,
  USER_ROLES,
  VERIFICATION_STATES,
} from './schema.js';

function StatusBadge({ meta }) {
  if (!meta) return null;
  return (
    <span className={`icsvh-badge icsvh-badge--${meta.tone || 'muted'}`}>
      <span aria-hidden="true">{meta.symbol}</span>
      <span>{meta.label}</span>
    </span>
  );
}

function SafeOfficialLink({ url, label }) {
  if (!isAllowlistedOfficialUrl(url)) {
    return <span className="icsvh-meta-note">Official URL unavailable / unverified</span>;
  }
  return (
    <a
      className="icsvh-link"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {label || url}
    </a>
  );
}

export function VerifyWorkflowPanel({
  state,
  workspace,
  onStateChange,
  onCanalChange,
  onRoleChange,
  onJumpToTab,
}) {
  const canalOptions = getCanalSystemsForState(state.stateCode);

  return (
    <div className="icsvh-panel">
      <section className="icsvh-card" aria-labelledby="icsvh-stages-heading">
        <h2 id="icsvh-stages-heading">5-Stage Verification Workflow</h2>
        <ol className="icsvh-stages">
          {workspace.stages.map((st) => (
            <li key={st.stage} className="icsvh-stage-item">
              <span className="icsvh-stage-num">Stage {st.stage}</span>
              <strong>{st.title}</strong>
              <p className="icsvh-meta-note">{st.description}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="icsvh-card" aria-labelledby="icsvh-config-heading">
        <h2 id="icsvh-config-heading">Configure Jurisdiction, Canal System &amp; Role</h2>
        <div className="icsvh-grid">
          <div className="icsvh-field">
            <label htmlFor="icsvh-state-select">State / Jurisdiction Framework</label>
            <select
              id="icsvh-state-select"
              className="icsvh-select"
              value={state.stateCode}
              onChange={(e) => onStateChange(e.target.value)}
            >
              {JURISDICTIONS.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.stateName}
                </option>
              ))}
            </select>
          </div>

          <div className="icsvh-field">
            <label htmlFor="icsvh-canal-select">Canal System (Illustrative Reference)</label>
            <select
              id="icsvh-canal-select"
              className="icsvh-select"
              value={workspace.canalSystem.id}
              onChange={(e) => onCanalChange(e.target.value)}
            >
              {canalOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="icsvh-field">
            <label htmlFor="icsvh-role-select">Citizen / Helper Role</label>
            <select
              id="icsvh-role-select"
              className="icsvh-select"
              value={state.roleId}
              onChange={(e) => onRoleChange(e.target.value)}
            >
              {USER_ROLES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="icsvh-meta-note">
          <strong>Framework:</strong> {workspace.jurisdiction.frameworkName}
        </p>
        <p className="icsvh-meta-note">
          <strong>Primary Authority (Tier {workspace.primaryAuthority.tier}):</strong>{' '}
          {workspace.primaryAuthority.name} ·{' '}
          <SafeOfficialLink
            url={workspace.jurisdiction.portalUrl}
            label={workspace.jurisdiction.departmentName}
          />
        </p>
        <p className="icsvh-meta-note">
          <strong>Uncertainty Boundary:</strong> {workspace.jurisdiction.uncertaintyNote}
        </p>
      </section>

      {workspace.reviewFlags.map((flag) => (
        <div
          key={flag.code}
          className={`icsvh-banner ${
            flag.severity === 'danger'
              ? 'icsvh-banner--danger'
              : flag.severity === 'warn'
                ? 'icsvh-banner--warn'
                : ''
          }`}
          role={flag.severity === 'danger' ? 'alert' : 'status'}
        >
          <strong>Review Flag:</strong> {flag.message}
        </div>
      ))}

      <section className="icsvh-card" aria-labelledby="icsvh-system-notices-heading">
        <div className="icsvh-toolbar">
          <h2 id="icsvh-system-notices-heading" style={{ margin: 0 }}>
            Notices Linked to {workspace.canalSystem.name}
          </h2>
          <button
            type="button"
            className="icsvh-btn icsvh-btn--secondary icsvh-no-print"
            onClick={() => onJumpToTab('notices')}
          >
            Inspect All Notices &amp; Conflicts
          </button>
        </div>

        <p className="icsvh-meta-note">
          Derived summary (not official fact): {workspace.derivedSummary.activeNoticeCount} active
          non-superseded notice(s) · {workspace.derivedSummary.confirmedCurrentCount} verified
          current · {workspace.derivedSummary.requiresCautionCount} requiring caution/re-check.
        </p>

        {workspace.systemNotices.length === 0 ? (
          <EmptyState
            title="No official notices mapped for this system"
            message="Missing or unmapped records are never treated as confirmed open or closed. Contact the state irrigation department directly."
            provenanceNote={`Reference portal: ${workspace.jurisdiction.portalUrl}`}
          />
        ) : (
          <div className="icsvh-grid--two" style={{ marginTop: '0.85rem' }}>
            {workspace.systemNotices.map((notice) => (
              <article key={notice.id} className="icsvh-card">
                <StatusBadge meta={notice.verification.meta} />
                <h3 style={{ marginTop: '0.5rem' }}>{notice.title}</h3>
                <div className="icsvh-meta-list">
                  <span>
                    <strong>Ref:</strong> {notice.referenceCode}
                  </span>
                  <span>
                    <strong>Version:</strong> {notice.version}
                  </span>
                  <span>
                    <strong>Last verified:</strong> {notice.lastVerifiedDate || 'Unavailable'}
                  </span>
                </div>
                <p>{notice.summary}</p>
                <p className="icsvh-meta-note">
                  <strong>Verification note:</strong> {notice.verification.reviewReason}
                </p>
                <p className="icsvh-meta-note">
                  <strong>Discharge:</strong>{' '}
                  {notice.plannedDischargeCusecs === null
                    ? 'Unavailable (withheld)'
                    : `${notice.plannedDischargeCusecs} cusecs`}{' '}
                  · <strong>Window:</strong>{' '}
                  {notice.effectiveFrom && notice.effectiveTo
                    ? `${notice.effectiveFrom} to ${notice.effectiveTo}`
                    : 'Unavailable (do not infer)'}
                </p>
                <p className="icsvh-meta-note">
                  <SafeOfficialLink url={notice.sourceUrl} label="Official Portal Source" />
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function NoticesConflictsPanel({
  filteredNotices,
  conflictPairs,
  filters,
  onFilterChange,
  onResetFilters,
}) {
  return (
    <div className="icsvh-panel">
      {conflictPairs.length > 0 && (
        <section className="icsvh-card icsvh-card--conflict" aria-labelledby="icsvh-conflict-heading">
          <h2 id="icsvh-conflict-heading">Active Conflicting Official Notices — Hold Reliance</h2>
          <p>
            Two official references disagree on schedule, discharge, or reach terms. Civic Help
            Setu does not pick a winner — verify directly with the Executive Engineer or SDO office.
          </p>
          {conflictPairs.map((pair) => (
            <div key={pair.key} style={{ marginTop: '0.75rem' }}>
              <div className="icsvh-grid--two">
                <div className="icsvh-card">
                  <strong>{pair.left.referenceCode}</strong> — {pair.left.title}
                  <p className="icsvh-meta-note">{pair.left.issuingAuthority}</p>
                  <p className="icsvh-meta-note">
                    {pair.left.plannedDischargeCusecs ?? 'Unavailable'} cusecs ·{' '}
                    {pair.left.effectiveFrom ?? 'Unknown'} to {pair.left.effectiveTo ?? 'Unknown'}
                  </p>
                </div>
                <div className="icsvh-card">
                  <strong>{pair.right.referenceCode}</strong> — {pair.right.title}
                  <p className="icsvh-meta-note">{pair.right.issuingAuthority}</p>
                  <p className="icsvh-meta-note">
                    {pair.right.plannedDischargeCusecs ?? 'Unavailable'} cusecs ·{' '}
                    {pair.right.effectiveFrom ?? 'Unknown'} to {pair.right.effectiveTo ?? 'Unknown'}
                  </p>
                </div>
              </div>
              <ul className="icsvh-error-list">
                {pair.disagreements.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      <section className="icsvh-card" aria-labelledby="icsvh-filter-heading">
        <h2 id="icsvh-filter-heading">Filter Official Reference Notices</h2>
        <div className="icsvh-grid">
          <div className="icsvh-field">
            <label htmlFor="icsvh-notice-search">Search reference, title, or office</label>
            <input
              id="icsvh-notice-search"
              type="search"
              className="icsvh-input"
              value={filters.query}
              onChange={(e) => onFilterChange('query', e.target.value)}
              placeholder="e.g., warabandi, conflict, Kukadi..."
            />
          </div>

          <div className="icsvh-field">
            <label htmlFor="icsvh-filter-state">State</label>
            <select
              id="icsvh-filter-state"
              className="icsvh-select"
              value={filters.stateCode}
              onChange={(e) => onFilterChange('stateCode', e.target.value)}
            >
              <option value="all">All States</option>
              {JURISDICTIONS.filter((j) => !j.isVerifiedFallback).map((j) => (
                <option key={j.id} value={j.id}>
                  {j.stateName}
                </option>
              ))}
            </select>
          </div>

          <div className="icsvh-field">
            <label htmlFor="icsvh-filter-season">Season</label>
            <select
              id="icsvh-filter-season"
              className="icsvh-select"
              value={filters.seasonFilter}
              onChange={(e) => onFilterChange('seasonFilter', e.target.value)}
            >
              {SEASON_OPTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="icsvh-field">
            <label htmlFor="icsvh-filter-type">Notice Type</label>
            <select
              id="icsvh-filter-type"
              className="icsvh-select"
              value={filters.noticeTypeFilter}
              onChange={(e) => onFilterChange('noticeTypeFilter', e.target.value)}
            >
              {NOTICE_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="icsvh-field">
            <label htmlFor="icsvh-filter-reach">Reach</label>
            <select
              id="icsvh-filter-reach"
              className="icsvh-select"
              value={filters.reachFilter}
              onChange={(e) => onFilterChange('reachFilter', e.target.value)}
            >
              {REACH_POSITIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div className="icsvh-field">
            <label htmlFor="icsvh-filter-status">Verification Status</label>
            <select
              id="icsvh-filter-status"
              className="icsvh-select"
              value={filters.statusFilter}
              onChange={(e) => onFilterChange('statusFilter', e.target.value)}
            >
              <option value="all">All Statuses</option>
              {SOURCE_HEALTH_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {VERIFICATION_STATES[s].label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div style={{ marginTop: '0.75rem' }}>
          <button
            type="button"
            className="icsvh-btn icsvh-btn--secondary"
            onClick={onResetFilters}
          >
            Reset Filters
          </button>
        </div>
      </section>

      {filteredNotices.length === 0 ? (
        <EmptyState
          title="No matching official reference notices"
          message="Try clearing your search term or switching filters back to All."
          actionLabel="Reset Filters"
          onAction={onResetFilters}
        />
      ) : (
        <div className="icsvh-grid--two">
          {filteredNotices.map((notice) => (
            <article key={notice.id} className="icsvh-card">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
                <StatusBadge meta={notice.verification.meta} />
                <span className="icsvh-badge icsvh-badge--muted">{notice.stateCode}</span>
                <span className="icsvh-badge icsvh-badge--muted">{notice.season}</span>
              </div>
              <h3 style={{ marginTop: '0.5rem' }}>{notice.title}</h3>
              <p className="icsvh-meta-note">
                <strong>Ref:</strong> {notice.referenceCode} · <strong>Provenance:</strong>{' '}
                {PROVENANCE_TYPES[notice.provenanceType]} · <strong>Scope:</strong>{' '}
                {BINDING_SCOPES[notice.bindingScope]}
              </p>
              <p>{notice.summary}</p>
              <p className="icsvh-meta-note">
                <strong>Caveat:</strong> {notice.caveat}
              </p>
              {notice.supersededByNoticeId && (
                <p className="icsvh-meta-note">
                  <strong>Replaced by:</strong> {notice.supersededByNoticeId}
                </p>
              )}
              {notice.supersedesNoticeId && (
                <p className="icsvh-meta-note">
                  <strong>Supersedes:</strong> {notice.supersedesNoticeId}
                </p>
              )}
              <p className="icsvh-meta-note">
                <strong>Verified:</strong> {notice.lastVerifiedDate || 'Unavailable'} ·{' '}
                <SafeOfficialLink url={notice.sourceUrl} label="Official Source" />
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function ChecklistExportPanel({
  checklist,
  checkedIds,
  onToggleChecklist,
  compactPrint,
  onToggleCompactPrint,
  verificationNotes,
  onAddNote,
  noteErrors,
  csvPreview,
  jsonPreview,
}) {
  const [noteInput, setNoteInput] = useState('');
  const [exportMode, setExportMode] = useState('none');
  const checkedSet = new Set(checkedIds);
  const completedCount = checklist.filter((item) => checkedSet.has(item.id)).length;
  const pct = checklist.length > 0 ? Math.round((completedCount / checklist.length) * 100) : 0;

  const handleNoteSubmit = (e) => {
    e.preventDefault();
    const ok = onAddNote(noteInput);
    if (ok) setNoteInput('');
  };

  return (
    <div className="icsvh-panel">
      <section className="icsvh-card" aria-labelledby="icsvh-checklist-heading">
        <div className="icsvh-toolbar">
          <h2 id="icsvh-checklist-heading" style={{ margin: 0 }}>
            Field &amp; Office Confirmation Checklist ({completedCount}/{checklist.length} · {pct}%)
          </h2>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.9rem' }}>
            <input
              type="checkbox"
              checked={compactPrint}
              onChange={(e) => onToggleCompactPrint(e.target.checked)}
            />
            Compact print layout
          </label>
        </div>

        <div
          className="icsvh-progress-bar"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Checklist completion progress"
        >
          <div className="icsvh-progress-fill" style={{ width: `${pct}%` }} />
        </div>

        <ul className="icsvh-checklist">
          {checklist.map((item) => (
            <li key={item.id}>
              <label className="icsvh-check-row">
                <input
                  type="checkbox"
                  checked={checkedSet.has(item.id)}
                  onChange={() => onToggleChecklist(item.id)}
                />
                <span>
                  <strong>Stage {item.stage}:</strong> {item.label}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="icsvh-card" aria-labelledby="icsvh-notes-heading">
        <h2 id="icsvh-notes-heading">Personal Verification Reminder (Local Only · Auto-Redacted)</h2>
        <p className="icsvh-meta-note">
          Do not enter farmer names, phone numbers, Aadhaar, bank accounts, or survey/khasra IDs.
          Common PII patterns are automatically replaced with <code>[REDACTED-*]</code> markers.
        </p>
        <form onSubmit={handleNoteSubmit} style={{ marginTop: '0.65rem' }}>
          <div className="icsvh-field">
            <label htmlFor="icsvh-note-input">Reminder note</label>
            <textarea
              id="icsvh-note-input"
              className="icsvh-textarea"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="e.g., Confirm updated Rabi turn hours at sub-division notice board on Friday."
            />
          </div>
          {noteErrors.length > 0 && (
            <ul className="icsvh-error-list" role="alert">
              {noteErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          )}
          <button type="submit" className="icsvh-btn" style={{ marginTop: '0.6rem' }}>
            Save Local Reminder
          </button>
        </form>

        {verificationNotes.length > 0 && (
          <ul style={{ marginTop: '0.9rem', paddingLeft: '1.1rem' }}>
            {verificationNotes.map((n) => (
              <li key={n.id} style={{ marginBottom: '0.45rem' }}>
                <span>{n.text}</span>
                {n.hadRedactions && (
                  <span className="icsvh-badge icsvh-badge--warn" style={{ marginLeft: '0.45rem' }}>
                    Auto-redacted: {n.redactedCategories.join(', ')}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="icsvh-card icsvh-no-print" aria-labelledby="icsvh-export-heading">
        <h2 id="icsvh-export-heading">Safe Export Previews (CWE-1236 Neutralized CSV &amp; Segregated JSON)</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
          <button
            type="button"
            className="icsvh-btn icsvh-btn--secondary"
            onClick={() => setExportMode(exportMode === 'csv' ? 'none' : 'csv')}
          >
            {exportMode === 'csv' ? 'Hide CSV Preview' : 'Preview Formula-Safe CSV'}
          </button>
          <button
            type="button"
            className="icsvh-btn icsvh-btn--secondary"
            onClick={() => setExportMode(exportMode === 'json' ? 'none' : 'json')}
          >
            {exportMode === 'json' ? 'Hide JSON Preview' : 'Preview Segregated JSON'}
          </button>
          <button
            type="button"
            className="icsvh-btn"
            onClick={() => typeof window !== 'undefined' && window.print?.()}
          >
            Print Packet
          </button>
        </div>

        {exportMode === 'csv' && (
          <pre className="icsvh-code-preview" aria-label="CSV export preview" style={{ marginTop: '0.75rem' }}>
            {csvPreview}
          </pre>
        )}
        {exportMode === 'json' && (
          <pre className="icsvh-code-preview" aria-label="JSON export preview" style={{ marginTop: '0.75rem' }}>
            {jsonPreview}
          </pre>
        )}
      </section>
    </div>
  );
}

export function SourcesFreshnessPanel({
  sources,
  sourceCounts,
  correctionDrafts,
  onAddCorrectionDraft,
  correctionErrors,
  canalSystems,
}) {
  const [draft, setDraft] = useState({
    canalSystemId: canalSystems[0]?.id || 'mh-mula-left',
    issueType: CORRECTION_ISSUE_TYPES[0].id,
    officialUrl: '',
    noticeDate: '',
    summary: '',
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const ok = onAddCorrectionDraft(draft);
    if (ok) {
      setDraft({
        ...draft,
        officialUrl: '',
        noticeDate: '',
        summary: '',
      });
    }
  };

  return (
    <div className="icsvh-panel">
      <section className="icsvh-card" aria-labelledby="icsvh-health-heading">
        <h2 id="icsvh-health-heading">Official Source Provenance &amp; Freshness Matrix</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '0.85rem' }}>
          {SOURCE_HEALTH_STATUSES.map((statusKey) => (
            <span
              key={statusKey}
              className={`icsvh-badge icsvh-badge--${VERIFICATION_STATES[statusKey].tone}`}
            >
              <span aria-hidden="true">{VERIFICATION_STATES[statusKey].symbol}</span>
              <span>
                {VERIFICATION_STATES[statusKey].label}: {sourceCounts[statusKey] || 0}
              </span>
            </span>
          ))}
        </div>

        <div className="icsvh-grid--two">
          {sources.map((src) => (
            <article key={src.id} className="icsvh-card">
              <StatusBadge meta={src.health.meta} />
              <h3 style={{ marginTop: '0.5rem' }}>{src.name}</h3>
              <p className="icsvh-meta-note">
                <strong>Scope:</strong> {src.stateCode} · <strong>Last verified:</strong>{' '}
                {src.lastVerifiedDate || 'Unavailable'}
              </p>
              <p>{src.notes}</p>
              <p className="icsvh-meta-note">{src.health.reason}</p>
              <p className="icsvh-meta-note">
                <SafeOfficialLink url={src.url} />
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="icsvh-card" aria-labelledby="icsvh-corr-heading">
        <h2 id="icsvh-corr-heading">Flag Broken Link or Newer Official Notice (Local Draft)</h2>
        <p className="icsvh-meta-note">
          Drafts stay local in your browser pending human review. Only allowlisted HTTPS{' '}
          <code>.gov.in</code> / <code>.nic.in</code> URLs are accepted.
        </p>
        <form onSubmit={handleSubmit} className="icsvh-grid" style={{ marginTop: '0.75rem' }}>
          <div className="icsvh-field">
            <label htmlFor="icsvh-corr-canal">Canal System</label>
            <select
              id="icsvh-corr-canal"
              className="icsvh-select"
              value={draft.canalSystemId}
              onChange={(e) => setDraft({ ...draft, canalSystemId: e.target.value })}
            >
              {canalSystems.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="icsvh-field">
            <label htmlFor="icsvh-corr-type">Issue Type</label>
            <select
              id="icsvh-corr-type"
              className="icsvh-select"
              value={draft.issueType}
              onChange={(e) => setDraft({ ...draft, issueType: e.target.value })}
            >
              {CORRECTION_ISSUE_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div className="icsvh-field">
            <label htmlFor="icsvh-corr-url">Official HTTPS URL (optional)</label>
            <input
              id="icsvh-corr-url"
              type="url"
              className="icsvh-input"
              value={draft.officialUrl}
              onChange={(e) => setDraft({ ...draft, officialUrl: e.target.value })}
              placeholder="https://wrd.maharashtra.gov.in/..."
            />
          </div>
          <div className="icsvh-field">
            <label htmlFor="icsvh-corr-date">Notice Date (optional, YYYY-MM-DD)</label>
            <input
              id="icsvh-corr-date"
              type="date"
              className="icsvh-input"
              value={draft.noticeDate}
              onChange={(e) => setDraft({ ...draft, noticeDate: e.target.value })}
            />
          </div>
          <div className="icsvh-field" style={{ gridColumn: '1 / -1' }}>
            <label htmlFor="icsvh-corr-summary">Discrepancy Summary</label>
            <textarea
              id="icsvh-corr-summary"
              className="icsvh-textarea"
              value={draft.summary}
              onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
              placeholder="Describe what changed on the official portal notice..."
            />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            {correctionErrors.length > 0 && (
              <ul className="icsvh-error-list" role="alert">
                {correctionErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            )}
            <button type="submit" className="icsvh-btn" style={{ marginTop: '0.5rem' }}>
              Save Local Correction Draft
            </button>
          </div>
        </form>

        {correctionDrafts.length > 0 && (
          <ul style={{ marginTop: '0.85rem', paddingLeft: '1.1rem' }}>
            {correctionDrafts.map((d) => (
              <li key={d.id} style={{ marginBottom: '0.45rem' }}>
                <strong>{d.canalSystemName}</strong> ({d.issueType}): {d.summary}{' '}
                <span className="icsvh-badge icsvh-badge--muted">Local Draft · Not Official</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function CommunityReportsPanel({
  communityReports,
  onAddCommunityReport,
  communityErrors,
  canalSystems,
  defaultDate,
}) {
  const [draft, setDraft] = useState({
    canalSystemId: canalSystems[0]?.id || 'mh-mula-left',
    category: COMMUNITY_REPORT_CATEGORIES[0].id,
    reach: 'tail',
    observedDate: defaultDate,
    note: '',
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const ok = onAddCommunityReport(draft);
    if (ok) {
      setDraft({ ...draft, note: '' });
    }
  };

  return (
    <div className="icsvh-panel">
      <div className="icsvh-banner icsvh-banner--community" role="note">
        <strong>Strictly Segregated Unverified Layer:</strong> Observations saved here are stored
        under a separate local key, pinned to <code>isOfficialFact: false</code>, and{' '}
        <strong>never</strong> alter official notice counts, freshness scores, or release dates.
        Do not include names, phone numbers, Aadhaar, GPS coordinates, or khasra/survey IDs.
      </div>

      <section className="icsvh-card icsvh-card--community" aria-labelledby="icsvh-comm-form-heading">
        <h2 id="icsvh-comm-form-heading">Add Unverified Field Observation (Local Browser Only)</h2>
        <form onSubmit={handleSubmit} className="icsvh-grid">
          <div className="icsvh-field">
            <label htmlFor="icsvh-comm-canal">Canal System</label>
            <select
              id="icsvh-comm-canal"
              className="icsvh-select"
              value={draft.canalSystemId}
              onChange={(e) => setDraft({ ...draft, canalSystemId: e.target.value })}
            >
              {canalSystems.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="icsvh-field">
            <label htmlFor="icsvh-comm-cat">Observation Category</label>
            <select
              id="icsvh-comm-cat"
              className="icsvh-select"
              value={draft.category}
              onChange={(e) => setDraft({ ...draft, category: e.target.value })}
            >
              {COMMUNITY_REPORT_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="icsvh-field">
            <label htmlFor="icsvh-comm-reach">Reach Position</label>
            <select
              id="icsvh-comm-reach"
              className="icsvh-select"
              value={draft.reach}
              onChange={(e) => setDraft({ ...draft, reach: e.target.value })}
            >
              <option value="head">Head Reach</option>
              <option value="middle">Middle Reach</option>
              <option value="tail">Tail Reach</option>
              <option value="unknown">Unknown</option>
            </select>
          </div>
          <div className="icsvh-field">
            <label htmlFor="icsvh-comm-date">Observed Date</label>
            <input
              id="icsvh-comm-date"
              type="date"
              className="icsvh-input"
              value={draft.observedDate}
              onChange={(e) => setDraft({ ...draft, observedDate: e.target.value })}
            />
          </div>
          <div className="icsvh-field" style={{ gridColumn: '1 / -1' }}>
            <label htmlFor="icsvh-comm-note">Neutral Field Observation (PII auto-redacted)</label>
            <textarea
              id="icsvh-comm-note"
              className="icsvh-textarea"
              value={draft.note}
              onChange={(e) => setDraft({ ...draft, note: e.target.value })}
              placeholder="e.g., No flow observed at tail distributary notice point during posted afternoon window."
            />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            {communityErrors.length > 0 && (
              <ul className="icsvh-error-list" role="alert">
                {communityErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            )}
            <button type="submit" className="icsvh-btn" style={{ marginTop: '0.5rem' }}>
              Save Unverified Community Report
            </button>
          </div>
        </form>
      </section>

      <section className="icsvh-card icsvh-card--community" aria-labelledby="icsvh-comm-list-heading">
        <h2 id="icsvh-comm-list-heading">
          Saved Unverified Community Observations ({communityReports.length})
        </h2>
        {communityReports.length === 0 ? (
          <EmptyState
            title="No unverified community observations saved"
            message="Community observations remain completely separate from official canal schedules."
          />
        ) : (
          <div className="icsvh-grid--two">
            {communityReports.map((r) => (
              <article key={r.id} className="icsvh-card icsvh-card--community">
                <StatusBadge meta={VERIFICATION_STATES.unverified_community_report} />
                <h3 style={{ marginTop: '0.5rem' }}>{r.canalSystemName}</h3>
                <p className="icsvh-meta-note">
                  <strong>Observed:</strong> {r.observedDate} · <strong>Reach:</strong> {r.reach} ·{' '}
                  <strong>Official fact:</strong> No
                </p>
                <p>{r.note}</p>
                {r.hadRedactions && (
                  <p className="icsvh-meta-note">
                    <span className="icsvh-badge icsvh-badge--warn">
                      Auto-redacted: {r.redactedCategories.join(', ')}
                    </span>
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function AuthoritiesGlossaryPanel() {
  return (
    <div className="icsvh-panel">
      <section className="icsvh-card" aria-labelledby="icsvh-tiers-heading">
        <h2 id="icsvh-tiers-heading">5-Tier Irrigation Authority Mapping</h2>
        <div className="icsvh-grid--two">
          {AUTHORITY_TIERS.map((tier) => (
            <article key={tier.id} className="icsvh-card">
              <span className="icsvh-stage-num">
                Tier {tier.tier} · Review every {tier.reviewCadenceDays} days
              </span>
              <h3>{tier.name}</h3>
              <p>{tier.scope}</p>
              <SafeOfficialLink url={tier.officialUrl} />
            </article>
          ))}
        </div>
      </section>

      <section className="icsvh-card" aria-labelledby="icsvh-esc-heading">
        <h2 id="icsvh-esc-heading">4-Step Verification &amp; Grievance Escalation Ladder</h2>
        <ol className="icsvh-stages">
          {ESCALATION_LADDER.map((step) => (
            <li key={step.step} className="icsvh-stage-item">
              <span className="icsvh-stage-num">Step {step.step}</span>
              <strong>{step.office}</strong>
              <p className="icsvh-meta-note">{step.purpose}</p>
              <p className="icsvh-meta-note">
                <strong>Bring:</strong> {step.expectedInfo}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="icsvh-card" aria-labelledby="icsvh-emg-heading">
        <h2 id="icsvh-emg-heading">Emergency &amp; Helpline Contacts</h2>
        <div className="icsvh-grid--two">
          {EMERGENCY_CONTACTS.map((c) => (
            <div key={c.phone} className="icsvh-card">
              <strong>{c.label}</strong>
              <p style={{ margin: '0.35rem 0' }}>
                {isSafeEmergencyTel(c.telHref) ? (
                  <a className="icsvh-link" href={c.telHref}>
                    {c.phone}
                  </a>
                ) : (
                  <span>{c.phone}</span>
                )}
              </p>
              <p className="icsvh-meta-note">{c.note}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="icsvh-card" aria-labelledby="icsvh-gloss-heading">
        <h2 id="icsvh-gloss-heading">Glossary of Canal Verification Terms</h2>
        <div className="icsvh-grid--two">
          {GLOSSARY_TERMS.map((item) => (
            <div key={item.term} className="icsvh-card">
              <strong>{item.term}</strong>
              <p className="icsvh-meta-note">{item.definition}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
