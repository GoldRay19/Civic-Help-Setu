/**
 * @file OrganiserPanels.jsx
 * @description Accessible modular UI panels for the Legal Aid Application
 * Readiness and Case Document Organiser (#7505). Zero file uploads, zero
 * credential fields, and safe HTTPS .gov.in / .nic.in links only.
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AMBIGUITY_CATEGORIES,
  AMBIGUITY_RESOLUTION_STATES,
  AMBIGUITY_SEVERITIES,
  AUTHORITY_RELATIONSHIPS,
  AUTHORITY_TIERS,
  CORRECTION_ISSUE_TYPES,
  DOCUMENT_SLOT_STATUSES,
  GLOSSARY_TERMS,
  GUIDANCE_VERSION_HISTORY,
  USER_ROLES,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  filterSources,
  getRoleById,
  summarizeSourceHealth,
} from './engine.js';
import { safeHttpUrl } from './privacy.js';

export function StatusBadge({ code, label, tone = 'muted', isDemo = false }) {
  return (
    <span className="lao-badge-group">
      <span className={`lao-badge lao-badge--${tone}`} title={label}>
        {code}
      </span>
      {isDemo && (
        <span className="lao-badge lao-badge--demo" title="Illustrative edge-case example">
          [DEMO]
        </span>
      )}
    </span>
  );
}

export function ProvenanceBox({ source, status, copy }) {
  const href = safeHttpUrl(source?.sourceUrl);
  return (
    <aside className="lao-provenance" aria-label={copy.common.provenanceHeading}>
      <div className="lao-provenance__header">
        <h3>{copy.common.provenanceHeading}</h3>
        <StatusBadge
          code={status.badgeCode}
          label={status.badgeLabel}
          tone={status.tone}
          isDemo={status.isDemo}
        />
      </div>
      <dl className="lao-meta-grid">
        <div>
          <dt>{copy.common.authority}</dt>
          <dd>{source.authority}</dd>
        </div>
        <div>
          <dt>{copy.common.geography}</dt>
          <dd>{source.geography}</dd>
        </div>
        <div>
          <dt>{copy.common.ruleVersion}</dt>
          <dd>
            <code>{source.ruleVersion}</code>
          </dd>
        </div>
        <div>
          <dt>{copy.common.lastVerified}</dt>
          <dd>
            {source.lastVerifiedAt}
            {typeof status.ageDays === 'number' ? ` (${status.ageDays}d ago)` : ''}
          </dd>
        </div>
      </dl>
      {source.note && <p className="lao-note">{source.note}</p>}
      {href && (
        <p className="lao-link-row">
          <a href={href} target="_blank" rel="noopener noreferrer" className="lao-link">
            {copy.common.officialLink}: {source.title}
          </a>
          <span className="lao-muted"> ({copy.common.notOfficialService})</span>
        </p>
      )}
    </aside>
  );
}

export function DocumentOrganiserPanel({
  organiser,
  onUpdateSlot,
  onAddCustomSlot,
  onRemoveCustomSlot,
  onFlagFromSlot,
}) {
  const [filterStatus, setFilterStatus] = useState('all');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Supporting Evidence');
  const [copyType, setCopyType] = useState('Offline copy / note');
  const [mandatory, setMandatory] = useState(false);
  const [note, setNote] = useState('');
  const [formErrors, setFormErrors] = useState([]);

  const visibleSlots = useMemo(() => {
    if (filterStatus === 'all') return organiser.slots;
    return organiser.slots.filter((s) => s.status === filterStatus);
  }, [organiser.slots, filterStatus]);

  function handleAdd(e) {
    e.preventDefault();
    const res = onAddCustomSlot({ title, category, copyType, mandatory, note, status: 'not_started' });
    if (!res.ok) {
      setFormErrors(res.errors);
      return;
    }
    setFormErrors([]);
    setTitle('');
    setNote('');
    setMandatory(false);
  }

  return (
    <section className="lao-panel" aria-labelledby="lao-organiser-heading">
      <h2 id="lao-organiser-heading">Case Document Organiser (Metadata Only — No Uploads)</h2>
      <p className="lao-lead">
        Track physical/offline readiness of required paperwork without uploading scans or entering
        Aadhaar, PAN, OTPs, passwords, or real case numbers.
      </p>

      <div className="lao-kpi-row" role="status" aria-live="polite">
        <div className="lao-kpi">
          <span className="lao-kpi__label">Mandatory Readiness</span>
          <strong className="lao-kpi__value">
            {organiser.stats.readinessScore}% ({organiser.stats.mandatoryReady}/{organiser.stats.mandatoryTotal})
          </strong>
        </div>
        <div className="lao-kpi">
          <span className="lao-kpi__label">Mismatches</span>
          <strong className="lao-kpi__value">{organiser.stats.mismatchCount}</strong>
        </div>
        <div className="lao-kpi">
          <span className="lao-kpi__label">Certified Copies Needed</span>
          <strong className="lao-kpi__value">{organiser.stats.certifiedCopyCount}</strong>
        </div>
        <div className="lao-kpi">
          <span className="lao-kpi__label">Missing / Unavailable</span>
          <strong className="lao-kpi__value">{organiser.stats.missingCount}</strong>
        </div>
      </div>

      <div className="lao-filter-bar">
        <label className="lao-field">
          <span>Filter slots by status</span>
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="all">All statuses ({organiser.slots.length})</option>
            {DOCUMENT_SLOT_STATUSES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.badge} {st.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {visibleSlots.length === 0 ? (
        <EmptyState
          title="No document slots match this status"
          message="Change the status filter or add a metadata-only slot below."
          actionLabel="Show all slots"
          onAction={() => setFilterStatus('all')}
          compact
        />
      ) : (
        <ul className="lao-slot-list">
          {visibleSlots.map((slot) => (
            <li key={slot.id} className="lao-slot-card">
              <div className="lao-slot-card__top">
                <div>
                  <h3>
                    {slot.title}{' '}
                    {slot.mandatory && <span className="lao-badge lao-badge--required">Mandatory</span>}
                    {slot.isCustom && <span className="lao-badge lao-badge--demo">Custom</span>}
                  </h3>
                  <p className="lao-muted">
                    {slot.category} • {slot.copyType} • Issuer: {slot.issuingAuthority}
                  </p>
                </div>
                <StatusBadge code={slot.statusMeta.badge} label={slot.statusMeta.label} tone={slot.statusMeta.tone} />
              </div>

              <p className="lao-privacy-micro">{slot.privacyWarning}</p>

              <div className="lao-slot-controls">
                <label className="lao-field">
                  <span>Readiness status</span>
                  <select
                    aria-label={`Status for ${slot.title}`}
                    value={slot.status}
                    onChange={(e) => onUpdateSlot(slot.id, { status: e.target.value })}
                  >
                    {DOCUMENT_SLOT_STATUSES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="lao-field">
                  <span>Offline folder / physical location note</span>
                  <input
                    type="text"
                    value={slot.offlineLocation}
                    placeholder="e.g. Blue folder, pocket 2"
                    onChange={(e) => onUpdateSlot(slot.id, { offlineLocation: e.target.value })}
                  />
                </label>
              </div>

              <label className="lao-field">
                <span>Metadata readiness note (no IDs/names)</span>
                <input
                  type="text"
                  value={slot.note}
                  placeholder="e.g. Photocopy ready; spelling differs from court notice"
                  onChange={(e) => onUpdateSlot(slot.id, { note: e.target.value })}
                />
              </label>

              <div className="lao-slot-actions">
                <button
                  type="button"
                  className="lao-btn lao-btn--secondary"
                  onClick={() => onFlagFromSlot(slot)}
                >
                  Flag mismatch / ambiguity
                </button>
                {slot.isCustom && (
                  <button
                    type="button"
                    className="lao-btn lao-btn--danger"
                    onClick={() => onRemoveCustomSlot(slot.id)}
                  >
                    Remove custom slot
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <form className="lao-subform" onSubmit={handleAdd} noValidate>
        <h3>Add Custom Document Slot (Metadata Only)</h3>
        {formErrors.length > 0 && (
          <div className="lao-alert lao-alert--error" role="alert">
            <ul>
              {formErrors.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="lao-form-grid">
          <label className="lao-field">
            <span>Document slot title</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Rent receipt summary note"
            />
          </label>
          <label className="lao-field">
            <span>Category</span>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
          </label>
          <label className="lao-field">
            <span>Copy type expected offline</span>
            <input
              type="text"
              value={copyType}
              onChange={(e) => setCopyType(e.target.value)}
            />
          </label>
        </div>
        <label className="lao-field">
          <span>Preparation note (optional, redacted on save)</span>
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <label className="lao-checkbox">
          <input
            type="checkbox"
            checked={mandatory}
            onChange={(e) => setMandatory(e.target.checked)}
          />
          <span>Mark as mandatory for my Front Office checklist</span>
        </label>
        <button type="submit" className="lao-btn lao-btn--primary">
          Add Metadata Slot
        </button>
      </form>
    </section>
  );
}

export function AmbiguityReviewPanel({
  activeRoleId,
  ambiguityItems,
  slots,
  prefillSlotId = '',
  onAddAmbiguity,
  onUpdateResolution,
}) {
  const activeRole = getRoleById(activeRoleId);
  const [category, setCategory] = useState(AMBIGUITY_CATEGORIES[1].id);
  const [severity, setSeverity] = useState('medium');
  const [slotId, setSlotId] = useState(prefillSlotId);
  const [summary, setSummary] = useState('');
  const [formErrors, setFormErrors] = useState([]);
  const [reviewDrafts, setReviewDrafts] = useState({});
  const [reviewFeedback, setReviewFeedback] = useState({});

  function handleSubmit(e) {
    e.preventDefault();
    const res = onAddAmbiguity({
      category,
      severity,
      slotId: slotId || prefillSlotId,
      summary,
      raisedByRole: activeRoleId,
      resolutionState: 'open',
    });
    if (!res.ok) {
      setFormErrors(res.errors);
      return;
    }
    setFormErrors([]);
    setSummary('');
    setSlotId('');
  }

  function handleResolve(item, nextState) {
    const note = reviewDrafts[item.id] ?? item.reviewerNote ?? '';
    const res = onUpdateResolution(item.id, {
      resolutionState: nextState,
      reviewerNote: note,
      reviewerRoleId: activeRoleId,
    });
    if (!res.ok) {
      setReviewFeedback((prev) => ({ ...prev, [item.id]: { error: res.errors.join(' ') } }));
      return;
    }
    setReviewFeedback((prev) => ({
      ...prev,
      [item.id]: { ok: 'Advisory triage updated (not an official decision).' },
    }));
  }

  return (
    <section className="lao-panel" aria-labelledby="lao-ambiguity-heading">
      <h2 id="lao-ambiguity-heading">Ambiguity Flagging & Reviewer Triage Queue</h2>
      <p className="lao-lead">
        Surface name/date mismatches, conflicting circulars, stale sources, or urgent deadlines.
        Active role view: <strong>{activeRole.title}</strong>.{' '}
        {activeRole.canRecordReviewNote
          ? 'You can record advisory reviewer notes (non-binding).'
          : 'Switch the Active Role View in the header to "Reviewer / Duty Counsel" to record advisory triage resolutions.'}
      </p>

      <form className="lao-subform" onSubmit={handleSubmit} noValidate>
        <h3>Flag a New Ambiguity or Mismatch</h3>
        {formErrors.length > 0 && (
          <div className="lao-alert lao-alert--error" role="alert">
            <ul>
              {formErrors.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="lao-form-grid">
          <label className="lao-field">
            <span>Ambiguity category</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {AMBIGUITY_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="lao-field">
            <span>Severity</span>
            <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
              {AMBIGUITY_SEVERITIES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <label className="lao-field">
            <span>Linked document slot (optional)</span>
            <select value={slotId || prefillSlotId} onChange={(e) => setSlotId(e.target.value)}>
              <option value="">None / general rule</option>
              {slots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="lao-field">
          <span>Redacted description (do not include names, IDs, or case numbers)</span>
          <textarea
            rows={2}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe the conflicting rule, spelling mismatch, or missing certified copy..."
          />
        </label>
        <button type="submit" className="lao-btn lao-btn--primary">
          Flag Ambiguity Item
        </button>
      </form>

      {ambiguityItems.length === 0 ? (
        <EmptyState
          title="No ambiguity items flagged"
          message="Flag any uncertainty above so a reviewer or DLSA Front Office can address it before filing."
          compact
        />
      ) : (
        <ul className="lao-slot-list">
          {ambiguityItems.map((item) => {
            const stateMeta =
              AMBIGUITY_RESOLUTION_STATES.find((r) => r.id === item.resolutionState) ||
              AMBIGUITY_RESOLUTION_STATES[0];
            const fb = reviewFeedback[item.id];
            return (
              <li key={item.id} className="lao-slot-card">
                <div className="lao-slot-card__top">
                  <div>
                    <h3>{item.categoryLabel}</h3>
                    <p className="lao-muted">
                      Severity: <strong>{item.severity.toUpperCase()}</strong> • Raised by:{' '}
                      {getRoleById(item.raisedByRole).title} • {item.createdAt}
                    </p>
                  </div>
                  <StatusBadge code={stateMeta.badge} label={stateMeta.label} tone={stateMeta.tone} />
                </div>
                <p>{item.summary}</p>
                {item.reviewerNote && (
                  <p className="lao-note">
                    <strong>Advisory Reviewer Note:</strong> {item.reviewerNote}{' '}
                    <span className="lao-muted">(official decision effect: none)</span>
                  </p>
                )}

                <label className="lao-field">
                  <span>Advisory reviewer note (Reviewer / Duty Counsel role only)</span>
                  <input
                    type="text"
                    value={reviewDrafts[item.id] ?? item.reviewerNote ?? ''}
                    onChange={(e) =>
                      setReviewDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder="Record guidance reference or escalation question..."
                  />
                </label>

                <div className="lao-slot-actions">
                  {AMBIGUITY_RESOLUTION_STATES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      className="lao-btn lao-btn--secondary"
                      onClick={() => handleResolve(item, st.id)}
                    >
                      Set {st.badge}
                    </button>
                  ))}
                </div>
                {fb?.error && (
                  <p className="lao-alert lao-alert--error" role="alert">
                    {fb.error}
                  </p>
                )}
                {fb?.ok && (
                  <p className="lao-alert lao-alert--ok" role="status">
                    {fb.ok}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function RolesAndAuthorityPanel() {
  return (
    <section className="lao-panel" aria-labelledby="lao-roles-heading">
      <h2 id="lao-roles-heading">User Roles, Authority Relationships & Decision Boundaries</h2>
      <p className="lao-lead">
        Civic Help Setu strictly separates informational preparation from statutory decisions.
        Only the official Legal Services Authority can receive formal applications or determine
        eligibility.
      </p>

      <div className="lao-table-wrap">
        <table className="lao-table">
          <thead>
            <tr>
              <th scope="col">Role</th>
              <th scope="col">Scope</th>
              <th scope="col">Prepare Checklist</th>
              <th scope="col">Flag Ambiguity</th>
              <th scope="col">Advisory Review</th>
              <th scope="col">Official Decision / Submission</th>
            </tr>
          </thead>
          <tbody>
            {USER_ROLES.map((role) => (
              <tr key={role.id}>
                <td>
                  <strong>{role.title}</strong>
                  <div className="lao-muted">{role.description}</div>
                </td>
                <td>{role.scope}</td>
                <td>{role.canPrepareChecklist ? 'Yes' : 'No'}</td>
                <td>{role.canFlagAmbiguity ? 'Yes' : 'No'}</td>
                <td>{role.canRecordReviewNote ? 'Advisory' : 'No'}</td>
                <td>
                  {role.canIssueOfficialDecision ? (
                    <span className="lao-badge lao-badge--verified">External Authority Only</span>
                  ) : (
                    <span className="lao-badge lao-badge--muted">Never</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Authority Handoff Relationships</h3>
      <ul className="lao-list">
        {AUTHORITY_RELATIONSHIPS.map((rel) => (
          <li key={rel.id} className="lao-list-card">
            <strong>{rel.relationship}</strong> — <span className="lao-badge lao-badge--demo">{rel.officialEffect}</span>
            <p>{rel.boundary}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function VersionHistoryPanel({ revisionLog }) {
  return (
    <section className="lao-panel" aria-labelledby="lao-history-heading">
      <h2 id="lao-history-heading">Version History & Packet Revision Log</h2>
      <p className="lao-lead">
        Track both catalog governance releases and your local (consent-gated) preparation changes.
      </p>

      <h3>Catalog & Rule Guidance Releases</h3>
      <ul className="lao-list">
        {GUIDANCE_VERSION_HISTORY.map((entry) => (
          <li key={entry.id} className="lao-list-card">
            <div className="lao-slot-card__top">
              <strong>
                <code>v{entry.version}</code> — {entry.changeType}
              </strong>
              <span className="lao-muted">{entry.releasedAt}</span>
            </div>
            <p>{entry.summary}</p>
            <p className="lao-muted">
              Author: {entry.authorRole} • Jurisdictions: {entry.affectedJurisdictions.join(', ')}
            </p>
          </li>
        ))}
      </ul>

      <h3>Local Session Packet Revision Log ({revisionLog.length})</h3>
      {revisionLog.length === 0 ? (
        <EmptyState
          title="No local revisions recorded yet"
          message="Changes you make to document slots or ambiguity items will appear here during your session."
          compact
        />
      ) : (
        <ul className="lao-list">
          {[...revisionLog].reverse().map((rev) => (
            <li key={rev.id} className="lao-list-card">
              <div className="lao-slot-card__top">
                <strong>
                  <code>{rev.version}</code> — {rev.changeType}
                </strong>
                <span className="lao-muted">{rev.releasedAt}</span>
              </div>
              <p>{rev.summary}</p>
              <p className="lao-muted">Role: {rev.authorRole}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function SourcesPanel({ referenceDate }) {
  const [tier, setTier] = useState('all');
  const [state, setState] = useState('all');
  const [query, setQuery] = useState('');

  const health = useMemo(() => summarizeSourceHealth(undefined, referenceDate), [referenceDate]);
  const filtered = useMemo(
    () => filterSources(undefined, { tier, state, query, referenceDate }),
    [tier, state, query, referenceDate]
  );

  return (
    <section className="lao-panel" aria-labelledby="lao-sources-heading">
      <h2 id="lao-sources-heading">Official Sources & Provenance Health</h2>
      <div className="lao-kpi-row">
        <div className="lao-kpi">
          <span className="lao-kpi__label">Verified</span>
          <strong className="lao-kpi__value">{health.verified}</strong>
        </div>
        <div className="lao-kpi">
          <span className="lao-kpi__label">Outdated (&gt;180d)</span>
          <strong className="lao-kpi__value">{health.outdated}</strong>
        </div>
        <div className="lao-kpi">
          <span className="lao-kpi__label">Conflicting</span>
          <strong className="lao-kpi__value">{health.conflicting}</strong>
        </div>
        <div className="lao-kpi">
          <span className="lao-kpi__label">Incomplete / Unavailable</span>
          <strong className="lao-kpi__value">{health.incomplete + health.unavailable}</strong>
        </div>
      </div>

      <div className="lao-form-grid">
        <label className="lao-field">
          <span>Search sources</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by authority, state, or rule version"
          />
        </label>
        <label className="lao-field">
          <span>Authority tier</span>
          <select value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="all">All tiers</option>
            {AUTHORITY_TIERS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.shortLabel}
              </option>
            ))}
          </select>
        </label>
        <label className="lao-field">
          <span>Freshness state</span>
          <select value={state} onChange={(e) => setState(e.target.value)}>
            <option value="all">All states</option>
            <option value="verified">[VERIFIED]</option>
            <option value="outdated">[OUTDATED]</option>
            <option value="conflicting">[CONFLICT]</option>
            <option value="incomplete">[INCOMPLETE]</option>
            <option value="unavailable">[UNAVAILABLE]</option>
          </select>
        </label>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching official sources"
          message="Adjust your search or filter to see cataloged legal aid sources."
          actionLabel="Reset filters"
          onAction={() => {
            setTier('all');
            setState('all');
            setQuery('');
          }}
          compact
        />
      ) : (
        <ul className="lao-list">
          {filtered.map(({ source, status }) => {
            const href = safeHttpUrl(source.sourceUrl);
            return (
              <li key={source.id} className="lao-list-card">
                <div className="lao-slot-card__top">
                  <div>
                    <h3>{source.title}</h3>
                    <p className="lao-muted">
                      {source.authority} • {source.geography} • <code>{source.ruleVersion}</code> •
                      Verified {source.lastVerifiedAt}
                    </p>
                  </div>
                  <StatusBadge
                    code={status.badgeCode}
                    label={status.badgeLabel}
                    tone={status.tone}
                    isDemo={status.isDemo}
                  />
                </div>
                <p>{source.note}</p>
                {href && (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="lao-link">
                    {href}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function CorrectionReportPanel({ jurisdictionId }) {
  const [issueType, setIssueType] = useState(CORRECTION_ISSUE_TYPES[0].id);
  const [geography, setGeography] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState([]);
  const [draftJson, setDraftJson] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    const res = buildCorrectionReportDraft(
      { issueType, geography, sourceUrl, summary },
      { jurisdictionId }
    );
    if (!res.ok) {
      setErrors(res.errors);
      setDraftJson('');
      return;
    }
    setErrors([]);
    setDraftJson(JSON.stringify(res.draft, null, 2));
  }

  return (
    <section className="lao-panel" aria-labelledby="lao-correction-heading">
      <h2 id="lao-correction-heading">Report a Source or Guidance Correction (Local Draft Only)</h2>
      <p className="lao-lead">
        Generates a local, unsent JSON draft for contributors to file as a GitHub issue or PR.
        Nothing leaves your browser.
      </p>

      <form className="lao-subform" onSubmit={handleSubmit} noValidate>
        {errors.length > 0 && (
          <div className="lao-alert lao-alert--error" role="alert">
            <ul>
              {errors.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="lao-form-grid">
          <label className="lao-field">
            <span>Issue type</span>
            <select value={issueType} onChange={(e) => setIssueType(e.target.value)}>
              {CORRECTION_ISSUE_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="lao-field">
            <span>Affected State / UT / District</span>
            <input
              type="text"
              value={geography}
              onChange={(e) => setGeography(e.target.value)}
              placeholder="e.g. Uttar Pradesh — Lucknow DLSA"
            />
          </label>
          <label className="lao-field">
            <span>Official HTTPS .gov.in/.nic.in URL (optional)</span>
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://nalsa.gov.in/..."
            />
          </label>
        </div>
        <label className="lao-field">
          <span>Summary of correction (≥15 chars, no personal data)</span>
          <textarea rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} />
        </label>
        <button type="submit" className="lao-btn lao-btn--primary">
          Generate Local Draft
        </button>
      </form>

      {draftJson && (
        <div className="lao-alert lao-alert--ok" role="status">
          <h3>Local Unsent Correction Draft</h3>
          <pre className="lao-pre">{draftJson}</pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="lao-panel" aria-labelledby="lao-glossary-heading">
      <h2 id="lao-glossary-heading">Plain-Language Legal Aid Glossary</h2>
      <dl className="lao-glossary">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="lao-list-card">
            <dt>
              <strong>{item.term}</strong>
            </dt>
            <dd>{item.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
