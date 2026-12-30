/**
 * Accessible UI panels for the Public Fire NOC Application, Renewal and
 * Building Compliance Evidence Planner (#6456).
 *
 * Reuses `EmptyState` from `src/components/common/AsyncStatePanel.jsx`.
 * Dynamic content is strictly rendered as plain React children.
 */

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileWarning,
  Info,
  PhoneCall,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DISTRICT_DEPARTMENT_SCOPES,
  GLOSSARY_TERMS,
  HEIGHT_BANDS,
  JURISDICTIONS,
  OCCUPANCY_GROUPS,
  OFFICIAL_SOURCES,
  SAMPLE_SCENARIOS,
  WORKFLOW_GOALS,
} from './catalog.js';
import {
  computeChecklistSummary,
  filterOfficialSources,
} from './engine.js';
import {
  detectSensitiveData,
  maskTrackingReference,
  sanitizeOfficialUrl,
} from './privacy.js';
import {
  DATA_KINDS,
  EVIDENCE_ITEM_STATUSES,
  RECTIFICATION_STATUSES,
  RESPONSIBILITY_ROLES,
  isValidIsoDate,
} from './schema.js';

const ROLE_LABELS = {
  [RESPONSIBILITY_ROLES.OWNER_PREPARATION]: 'Owner / Occupier Prep',
  [RESPONSIBILITY_ROLES.LICENSED_PROFESSIONAL]: 'Licensed Engineer / Agency',
  [RESPONSIBILITY_ROLES.COMPETENT_AUTHORITY]: 'Competent Authority Only',
};

const EVIDENCE_STATUS_LABELS = {
  pending: 'Pending',
  ready: 'Ready (locally prepared)',
  needs_professional: 'Needs licensed professional',
  not_applicable: 'Not applicable',
};

const RECTIFICATION_STATUS_LABELS = {
  open: 'Open deficiency',
  work_in_progress: 'Work in progress',
  evidence_collected: 'Evidence collected (local)',
  awaiting_authority_reinspection: 'Awaiting official re-inspection',
};

function FreshnessBadge({ freshness }) {
  return (
    <span className={`pfn-badge pfn-badge--${freshness.state}`}>
      {freshness.badge}
    </span>
  );
}

function RoleBadge({ role }) {
  return (
    <span className={`pfn-role-badge pfn-role-badge--${role}`}>
      {ROLE_LABELS[role] || role}
    </span>
  );
}

function OfficialSourceCard({ label, bundle }) {
  if (!bundle) return null;
  const { source, freshness } = bundle;
  const safeUrl = sanitizeOfficialUrl(freshness.cleanUrl);

  return (
    <div className="pfn-source-card">
      <div className="pfn-source-card__top">
        <strong>{label}</strong>
        <FreshnessBadge freshness={freshness} />
      </div>
      <p className="pfn-source-card__title">{source?.title || 'Unavailable source'}</p>
      <p className="pfn-muted">
        Authority: {source?.authority || 'Unknown'} · Jurisdiction:{' '}
        {source?.jurisdictionLabel || 'Unverified'}
      </p>
      <p className="pfn-muted">
        Effective date: {source?.effectiveDate || 'Not specified'} · Last verified:{' '}
        {source?.lastVerifiedDate || 'Unavailable'}
      </p>
      {safeUrl ? (
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="pfn-ext-link"
        >
          {safeUrl} <ExternalLink size={14} aria-hidden="true" />
        </a>
      ) : (
        <p className="pfn-unavailable-note">
          [UNAVAILABLE] No verified HTTPS <code>.gov.in</code> or <code>.nic.in</code> URL
          is catalogued. Verify directly via <code>services.india.gov.in</code> or your
          district Fire Station.
        </p>
      )}
      {freshness.isStale && !freshness.isUnavailable && (
        <p className="pfn-inline-warn">{freshness.reason}</p>
      )}
    </div>
  );
}

export function EmergencyBanner({
  triggers,
  selectedTriggerIds,
  onToggleTrigger,
  triage,
}) {
  return (
    <section
      className={`pfn-emergency ${triage.isEmergency ? 'pfn-emergency--active' : ''}`}
      aria-label="Immediate fire emergency check"
    >
      <div className="pfn-emergency__header">
        <PhoneCall size={20} aria-hidden="true" />
        <div>
          <h2>Active Fire or Life-Safety Emergency?</h2>
          <p>{triage.message}</p>
        </div>
      </div>

      <fieldset className="pfn-emergency__fieldset">
        <legend>Select if any urgent hazard is happening right now:</legend>
        <div className="pfn-emergency__grid">
          {triggers.map((item) => {
            const checked = selectedTriggerIds.includes(item.id);
            return (
              <label key={item.id} className="pfn-check-pill">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleTrigger(item.id)}
                />
                <span>{item.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {triage.isEmergency && (
        <div className="pfn-emergency__alert" role="alert" aria-live="assertive">
          <ShieldAlert size={20} aria-hidden="true" />
          <div>
            <strong>Evacuate immediately — do not wait for paperwork or portal checks.</strong>
            <div className="pfn-emergency__contacts">
              {triage.contacts.map((contact) => (
                <a
                  key={contact.id}
                  href={`tel:${contact.number}`}
                  className="pfn-emergency__call-btn"
                >
                  Call {contact.number} ({contact.label})
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function PlanAndAuthorityPanel({
  inputs,
  onChangeInput,
  plan,
  onApplySample,
}) {
  const expiryInvalid =
    Boolean(inputs.lastNocExpiryDate) && !isValidIsoDate(inputs.lastNocExpiryDate);

  return (
    <div className="pfn-stack">
      <div className="pfn-card">
        <h2>1. Tell us your jurisdiction, department scope &amp; building use</h2>
        <p className="pfn-muted">
          Choose options below to tailor official forms, authority routing, and evidence
          requirements. All processing stays offline in your browser.
        </p>

        <div className="pfn-form-grid">
          <div className="pfn-field">
            <label htmlFor="pfn-state">State / Union Territory</label>
            <select
              id="pfn-state"
              value={inputs.stateId}
              onChange={(e) => onChangeInput('stateId', e.target.value)}
            >
              {JURISDICTIONS.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.state}
                </option>
              ))}
            </select>
          </div>

          <div className="pfn-field">
            <label htmlFor="pfn-district-scope">District / Department Scope</label>
            <select
              id="pfn-district-scope"
              value={inputs.districtScopeId}
              onChange={(e) => onChangeInput('districtScopeId', e.target.value)}
            >
              {DISTRICT_DEPARTMENT_SCOPES.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <div className="pfn-field">
            <label htmlFor="pfn-workflow">Workflow Stage / Goal</label>
            <select
              id="pfn-workflow"
              value={inputs.workflowId}
              onChange={(e) => onChangeInput('workflowId', e.target.value)}
            >
              {WORKFLOW_GOALS.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.label}
                </option>
              ))}
            </select>
          </div>

          <div className="pfn-field">
            <label htmlFor="pfn-occupancy">Building Occupancy Use (NBC Group)</label>
            <select
              id="pfn-occupancy"
              value={inputs.occupancyId}
              onChange={(e) => onChangeInput('occupancyId', e.target.value)}
            >
              {OCCUPANCY_GROUPS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div className="pfn-field">
            <label htmlFor="pfn-height">Building Height Band</label>
            <select
              id="pfn-height"
              value={inputs.heightBandId}
              onChange={(e) => onChangeInput('heightBandId', e.target.value)}
            >
              {HEIGHT_BANDS.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.label}
                </option>
              ))}
            </select>
          </div>

          <div className="pfn-field">
            <label htmlFor="pfn-expiry-date">Last NOC Expiry Date (Optional, YYYY-MM-DD)</label>
            <input
              id="pfn-expiry-date"
              type="date"
              value={inputs.lastNocExpiryDate}
              aria-invalid={expiryInvalid ? 'true' : undefined}
              onChange={(e) => onChangeInput('lastNocExpiryDate', e.target.value)}
            />
            {expiryInvalid && (
              <span className="pfn-error-text" role="alert">
                Enter a valid calendar date in YYYY-MM-DD format.
              </span>
            )}
          </div>
        </div>

        <div className="pfn-sample-bar" aria-label="Privacy-safe sample walkthrough scenarios">
          <span className="pfn-sample-bar__label">Load illustrative sample (synthetic data):</span>
          <div className="pfn-sample-bar__btns">
            {SAMPLE_SCENARIOS.map((scenario) => (
              <button
                key={scenario.id}
                type="button"
                className="pfn-btn pfn-btn--secondary"
                onClick={() => onApplySample(scenario)}
              >
                {scenario.title}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="pfn-card">
        <h2>2. Competent Authority, Official Form &amp; Jurisdiction Notes</h2>
        <div className="pfn-summary-grid">
          <div className="pfn-kv">
            <span className="pfn-kv__label">Competent Authority</span>
            <strong>{plan.jurisdiction.authorityName}</strong>
            <span className="pfn-muted">{plan.jurisdiction.competentOfficer}</span>
          </div>
          <div className="pfn-kv">
            <span className="pfn-kv__label">Official Form / Filing Reference</span>
            <strong>{plan.officialFormLabel}</strong>
            <span className="pfn-muted">Not submitted by Civic Help Setu</span>
          </div>
          <div className="pfn-kv">
            <span className="pfn-kv__label">Statutory Framework</span>
            <strong>{plan.jurisdiction.statutoryAct}</strong>
            <span className="pfn-muted">Status note: {plan.jurisdiction.statusLinkLabel}</span>
          </div>
          <div className="pfn-kv">
            <span className="pfn-kv__label">Indicative Cycle &amp; Fees</span>
            <strong>{plan.validityNote}</strong>
            <span className="pfn-muted">
              Turnaround: {plan.jurisdiction.verifiedTurnaroundNote || 'Not verified — check official portal.'}
            </span>
            <span className="pfn-muted">
              Fee schedule: {plan.jurisdiction.feeNote || 'Not verified here — confirm on official portal.'}
            </span>
          </div>
        </div>

        <div className="pfn-callout pfn-callout--info">
          <Info size={18} aria-hidden="true" />
          <div>
            <strong>Plain-language summary:</strong> {plan.workflow.plainSummary}{' '}
            <strong>District routing:</strong> {plan.districtScope.routingNote}
          </div>
        </div>

        <p className="pfn-muted">
          <strong>Occupancy trigger (NBC 2016 reference):</strong> {plan.occupancy.trigger}{' '}
          <strong>Typical inspection focus:</strong> {plan.occupancy.focus}
        </p>

        <p className="pfn-muted">
          <strong>State variation note:</strong> {plan.jurisdiction.specialVariationNote}
        </p>

        {plan.expiryStatus && (
          <div
            className={`pfn-callout ${
              plan.expiryStatus.kind === 'past_date'
                ? 'pfn-callout--warn'
                : 'pfn-callout--info'
            }`}
            role="status"
          >
            <FileWarning size={18} aria-hidden="true" />
            <span>{plan.expiryStatus.label}</span>
          </div>
        )}

        <div className="pfn-source-grid">
          <OfficialSourceCard label="Primary Fire Authority Source" bundle={plan.primarySource} />
          {plan.scrutinySource && (
            <OfficialSourceCard
              label="Single-Window / Building Plan Scrutiny Source"
              bundle={plan.scrutinySource}
            />
          )}
          {plan.secondarySource && (
            <OfficialSourceCard
              label="Overlapping / Secondary Jurisdiction Reference"
              bundle={plan.secondarySource}
            />
          )}
        </div>
      </div>

      {plan.uncertaintyWarnings.length > 0 && (
        <div className="pfn-card pfn-card--warn" role="region" aria-label="Limitations and data gaps">
          <h3>
            <AlertTriangle size={18} aria-hidden="true" /> Limitations, Stale Data &amp; Uncertainties
          </h3>
          <ul className="pfn-list">
            {plan.uncertaintyWarnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="pfn-card">
        <h2>3. Step-by-Step Pathway (Who Does What)</h2>
        <ol className="pfn-steps">
          {plan.officialSteps.map((step) => (
            <li key={step.step} className="pfn-step">
              <div className="pfn-step__head">
                <strong>
                  Step {step.step}: {step.title}
                </strong>
                <RoleBadge role={step.role} />
              </div>
              <p>{step.detail}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function EvidenceChecklistPanel({
  plan,
  evidenceStatus,
  onChangeEvidenceStatus,
}) {
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const summary = useMemo(
    () => computeChecklistSummary(plan.checklistItems, evidenceStatus),
    [plan.checklistItems, evidenceStatus]
  );

  const visibleItems = useMemo(
    () =>
      plan.checklistItems.filter((item) => {
        const current = evidenceStatus[item.id] || 'pending';
        if (roleFilter !== 'all' && item.role !== roleFilter) return false;
        if (statusFilter !== 'all' && current !== statusFilter) return false;
        return true;
      }),
    [plan.checklistItems, evidenceStatus, roleFilter, statusFilter]
  );

  const resetFilters = () => {
    setRoleFilter('all');
    setStatusFilter('all');
  };

  return (
    <div className="pfn-stack">
      <div className="pfn-card">
        <h2>Evidence Checklist — {plan.workflow.label}</h2>
        <p className="pfn-muted">
          Locally track document readiness for <strong>{plan.jurisdiction.state}</strong> ({plan.occupancy.label}).
          Marking an item “Ready” does <strong>not</strong> verify compliance or upload any file.
        </p>

        <div className="pfn-progress-row" role="status" aria-live="polite">
          <div>
            <strong>
              {summary.ready} of {summary.activeTotal} active items marked ready ({summary.readyPct}%)
            </strong>
            <span className="pfn-muted">
              {' '}
              · {summary.pending} pending · {summary.needs_professional} needs licensed professional ·{' '}
              {summary.not_applicable} N/A
            </span>
          </div>
          <div className="pfn-progress-track" aria-hidden="true">
            <div
              className="pfn-progress-fill"
              style={{ width: `${summary.readyPct}%` }}
            />
          </div>
        </div>

        <div className="pfn-filter-row">
          <div className="pfn-field">
            <label htmlFor="pfn-role-filter">Filter by responsibility</label>
            <select
              id="pfn-role-filter"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="all">All roles</option>
              <option value={RESPONSIBILITY_ROLES.OWNER_PREPARATION}>Owner / Occupier Prep</option>
              <option value={RESPONSIBILITY_ROLES.LICENSED_PROFESSIONAL}>
                Licensed Engineer / Agency
              </option>
              <option value={RESPONSIBILITY_ROLES.COMPETENT_AUTHORITY}>
                Competent Authority Only
              </option>
            </select>
          </div>
          <div className="pfn-field">
            <label htmlFor="pfn-status-filter">Filter by readiness status</label>
            <select
              id="pfn-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              {EVIDENCE_ITEM_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {EVIDENCE_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <EmptyState
          title="No checklist items match your filters"
          message="Try clearing the responsibility or readiness filter to view all evidence items for this workflow."
          actionLabel="Reset filters"
          onAction={resetFilters}
          compact
        />
      ) : (
        <div className="pfn-checklist">
          {visibleItems.map((item) => {
            const currentStatus = evidenceStatus[item.id] || 'pending';
            const safeUrl = sanitizeOfficialUrl(item.sourceUrl);
            return (
              <article key={item.id} className="pfn-card pfn-checklist__item">
                <div className="pfn-checklist__meta">
                  <RoleBadge role={item.role} />
                  <FreshnessBadge freshness={item.sourceFreshness} />
                </div>
                <h3>{item.title}</h3>
                <p>
                  <strong>Why officials ask for this:</strong> {item.whyNeeded}
                </p>
                <p className="pfn-muted">
                  Reference: {item.sourceTitle} · Last verified:{' '}
                  {item.lastVerifiedDate || 'Unavailable'}{' '}
                  {safeUrl && (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pfn-ext-link"
                    >
                      Official link <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  )}
                </p>
                <div className="pfn-checklist__control">
                  <label htmlFor={`pfn-ev-${item.id}`}>Local status</label>
                  <select
                    id={`pfn-ev-${item.id}`}
                    value={currentStatus}
                    onChange={(e) => onChangeEvidenceStatus(item.id, e.target.value)}
                  >
                    {EVIDENCE_ITEM_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {EVIDENCE_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function RectificationPlannerPanel({
  items,
  onAddItem,
  onUpdateStatus,
  onDeleteItem,
}) {
  const [memoPoint, setMemoPoint] = useState('');
  const [deficiencyTitle, setDeficiencyTitle] = useState('');
  const [actionPlan, setActionPlan] = useState('');
  const [ownerRole, setOwnerRole] = useState(RESPONSIBILITY_ROLES.OWNER_PREPARATION);
  const [dueDate, setDueDate] = useState('');
  const [status, setStatus] = useState('open');
  const [errors, setErrors] = useState([]);

  const sensitivePreview = useMemo(
    () => detectSensitiveData(`${memoPoint} ${deficiencyTitle} ${actionPlan}`),
    [memoPoint, deficiencyTitle, actionPlan]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = onAddItem({
      memoPoint,
      deficiencyTitle,
      actionPlan,
      ownerRole,
      dueDate,
      status,
    });
    if (!res.ok) {
      setErrors(res.errors);
      return;
    }
    setErrors([]);
    setMemoPoint('');
    setDeficiencyTitle('');
    setActionPlan('');
    setDueDate('');
    setStatus('open');
  };

  return (
    <div className="pfn-stack">
      <div className="pfn-card">
        <h2>Rectification Report Planner (Local Only)</h2>
        <p className="pfn-muted">
          Map each item from an official inspection memo or show-cause notice to corrective work.
          Do <strong>not</strong> enter personal names, phone numbers, Aadhaar, PAN, or raw docket
          IDs — detected sensitive details are automatically redacted before saving locally.
        </p>

        <form onSubmit={handleSubmit} className="pfn-form" noValidate>
          {errors.length > 0 && (
            <div className="pfn-callout pfn-callout--error" role="alert">
              <AlertTriangle size={18} aria-hidden="true" />
              <ul className="pfn-list">
                {errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {sensitivePreview.hasSensitive && (
            <div className="pfn-callout pfn-callout--warn" role="status">
              <Info size={18} aria-hidden="true" />
              <span>
                Privacy guard detected possible sensitive details ({sensitivePreview.categories.join(', ')}).
                They will be replaced with redaction placeholders when saved.
              </span>
            </div>
          )}

          <div className="pfn-form-grid">
            <div className="pfn-field">
              <label htmlFor="pfn-rect-memo">Memo / Serial Label (non-identifying)</label>
              <input
                id="pfn-rect-memo"
                type="text"
                placeholder="e.g., Memo Point 3"
                value={memoPoint}
                onChange={(e) => setMemoPoint(e.target.value)}
              />
            </div>

            <div className="pfn-field">
              <label htmlFor="pfn-rect-role">Who Handles This Fix?</label>
              <select
                id="pfn-rect-role"
                value={ownerRole}
                onChange={(e) => setOwnerRole(e.target.value)}
              >
                <option value={RESPONSIBILITY_ROLES.OWNER_PREPARATION}>Owner / Occupier Prep</option>
                <option value={RESPONSIBILITY_ROLES.LICENSED_PROFESSIONAL}>
                  Licensed Engineer / Agency
                </option>
                <option value={RESPONSIBILITY_ROLES.COMPETENT_AUTHORITY}>
                  Competent Authority Only
                </option>
              </select>
            </div>

            <div className="pfn-field">
              <label htmlFor="pfn-rect-due">Target Date (Optional, YYYY-MM-DD)</label>
              <input
                id="pfn-rect-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>

            <div className="pfn-field">
              <label htmlFor="pfn-rect-status">Current Progress</label>
              <select
                id="pfn-rect-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {RECTIFICATION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {RECTIFICATION_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pfn-field">
            <label htmlFor="pfn-rect-title">Deficiency Summary *</label>
            <input
              id="pfn-rect-title"
              type="text"
              required
              aria-invalid={errors.length > 0 && deficiencyTitle.trim().length < 5 ? 'true' : undefined}
              placeholder="e.g., Exit signage unlit on second-floor staircase landing"
              value={deficiencyTitle}
              onChange={(e) => setDeficiencyTitle(e.target.value)}
            />
          </div>

          <div className="pfn-field">
            <label htmlFor="pfn-rect-action">Corrective Action &amp; Proof to Attach *</label>
            <textarea
              id="pfn-rect-action"
              rows={3}
              required
              aria-invalid={errors.length > 0 && actionPlan.trim().length < 10 ? 'true' : undefined}
              placeholder="e.g., Replace battery-backed sign, test backup power, attach invoice and dated photo for Fire Officer re-inspection."
              value={actionPlan}
              onChange={(e) => setActionPlan(e.target.value)}
            />
          </div>

          <button type="submit" className="pfn-btn pfn-btn--primary">
            Add Rectification Item (Local Draft)
          </button>
        </form>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="No rectification items logged yet"
          message="Add shortcomings from your inspection memo above, or load the Delhi Clinic sample scenario from the Plan & Authority tab to explore a synthetic example."
          compact
        />
      ) : (
        <div className="pfn-stack">
          {items.map((item) => (
            <article key={item.id} className="pfn-card pfn-unverified-card">
              <div className="pfn-checklist__meta">
                <span className="pfn-badge pfn-badge--unverified">
                  {item.dataKind === DATA_KINDS.ILLUSTRATIVE_SAMPLE
                    ? 'ILLUSTRATIVE SAMPLE · NOT REAL'
                    : 'LOCAL DRAFT · UNVERIFIED'}
                </span>
                <RoleBadge role={item.ownerRole} />
              </div>
              <h3>
                {item.memoPoint}: {item.deficiencyTitle}
              </h3>
              <p>{item.actionPlan}</p>
              <p className="pfn-muted">Target date: {item.dueDate || 'Not set'}</p>
              <div className="pfn-checklist__control">
                <label htmlFor={`pfn-rect-st-${item.id}`}>Progress status</label>
                <select
                  id={`pfn-rect-st-${item.id}`}
                  value={item.status}
                  onChange={(e) => onUpdateStatus(item.id, e.target.value)}
                >
                  {RECTIFICATION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {RECTIFICATION_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="pfn-btn pfn-btn--danger"
                  onClick={() => onDeleteItem(item.id)}
                >
                  <Trash2 size={14} aria-hidden="true" /> Remove
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function BoundaryAndNotesPanel({
  roleBoundaries,
  localNotes,
  onAddNote,
  onDeleteNote,
}) {
  const [buildingLabel, setBuildingLabel] = useState('');
  const [trackingRef, setTrackingRef] = useState('');
  const [notedDate, setNotedDate] = useState('');
  const [noteText, setNoteText] = useState('');
  const [errors, setErrors] = useState([]);

  const maskedPreview = useMemo(() => maskTrackingReference(trackingRef), [trackingRef]);
  const sensitivePreview = useMemo(
    () => detectSensitiveData(`${buildingLabel} ${noteText}`),
    [buildingLabel, noteText]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = onAddNote({ buildingLabel, trackingRef, notedDate, noteText });
    if (!res.ok) {
      setErrors(res.errors);
      return;
    }
    setErrors([]);
    setBuildingLabel('');
    setTrackingRef('');
    setNotedDate('');
    setNoteText('');
  };

  return (
    <div className="pfn-stack">
      <div className="pfn-card">
        <h2>General Guidance vs. Technical Certification Boundary</h2>
        <p className="pfn-muted">
          Understanding who is legally qualified to prepare, certify, and decide each step helps
          avoid rejected filings and unsafe assumptions.
        </p>
        <div className="pfn-boundary-grid">
          {roleBoundaries.map((block) => (
            <section key={block.id} className={`pfn-boundary pfn-boundary--${block.id}`}>
              <span className="pfn-role-badge pfn-role-badge--plain">{block.badge}</span>
              <h3>{block.title}</h3>
              <p>
                <CheckCircle2 size={14} aria-hidden="true" /> <strong>Can do:</strong> {block.canDo}
              </p>
              <p>
                <AlertTriangle size={14} aria-hidden="true" /> <strong>Cannot do:</strong>{' '}
                {block.cannotDo}
              </p>
            </section>
          ))}
        </div>
      </div>

      <div className="pfn-card">
        <h2>Privacy-Safe Local Reference Notes</h2>
        <p className="pfn-muted">
          Optional tracking references are masked to their last 4 characters only (never transmitted
          or submitted anywhere). Personal contact info, Aadhaar, PAN, tokens, plot/flat IDs, and
          raw document numbers are auto-redacted before storage.
        </p>

        <form onSubmit={handleSubmit} className="pfn-form" noValidate>
          {errors.length > 0 && (
            <div className="pfn-callout pfn-callout--error" role="alert">
              <AlertTriangle size={18} aria-hidden="true" />
              <ul className="pfn-list">
                {errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {sensitivePreview.hasSensitive && (
            <div className="pfn-callout pfn-callout--warn" role="status">
              <Info size={18} aria-hidden="true" />
              <span>
                Detected sensitive input ({sensitivePreview.categories.join(', ')}). It will be
                redacted before saving locally.
              </span>
            </div>
          )}

          <div className="pfn-form-grid">
            <div className="pfn-field">
              <label htmlFor="pfn-note-label">Site / Building Nickname (non-personal) *</label>
              <input
                id="pfn-note-label"
                type="text"
                placeholder="e.g., North Wing Office Block"
                value={buildingLabel}
                onChange={(e) => setBuildingLabel(e.target.value)}
              />
            </div>

            <div className="pfn-field">
              <label htmlFor="pfn-note-ref">Optional Application Ref (masked locally)</label>
              <input
                id="pfn-note-ref"
                type="text"
                autoComplete="off"
                placeholder="Only last 4 chars kept"
                value={trackingRef}
                onChange={(e) => setTrackingRef(e.target.value)}
              />
              {maskedPreview && (
                <span className="pfn-muted">Saved preview: <code>{maskedPreview}</code></span>
              )}
            </div>

            <div className="pfn-field">
              <label htmlFor="pfn-note-date">Recorded Date (Optional, YYYY-MM-DD)</label>
              <input
                id="pfn-note-date"
                type="date"
                value={notedDate}
                onChange={(e) => setNotedDate(e.target.value)}
              />
            </div>
          </div>

          <div className="pfn-field">
            <label htmlFor="pfn-note-text">Observation / Follow-Up Reminder *</label>
            <textarea
              id="pfn-note-text"
              rows={3}
              placeholder="e.g., Confirm Form B licensed agency appointment before July renewal window."
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
            />
          </div>

          <button type="submit" className="pfn-btn pfn-btn--primary">
            Save Redacted Local Note
          </button>
        </form>
      </div>

      {localNotes.length === 0 ? (
        <EmptyState
          title="No local reference notes saved"
          message="Keep private follow-up reminders here without saving raw phone numbers or full certificate identifiers."
          compact
        />
      ) : (
        <div className="pfn-stack">
          {localNotes.map((note) => (
            <article key={note.id} className="pfn-card pfn-unverified-card">
              <div className="pfn-checklist__meta">
                <span className="pfn-badge pfn-badge--unverified">
                  USER NOTE · UNVERIFIED
                </span>
                <span className="pfn-muted">{note.notedDate}</span>
              </div>
              <h3>{note.buildingLabel}</h3>
              {note.maskedTrackingRef && (
                <p className="pfn-muted">
                  Masked reference: <code>{note.maskedTrackingRef}</code>
                </p>
              )}
              <p>{note.noteText}</p>
              <button
                type="button"
                className="pfn-btn pfn-btn--danger"
                onClick={() => onDeleteNote(note.id)}
              >
                <Trash2 size={14} aria-hidden="true" /> Delete note
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function SourcesDirectoryPanel({ referenceDate }) {
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () =>
      filterOfficialSources(OFFICIAL_SOURCES, {
        freshnessFilter,
        query,
        referenceDate,
      }),
    [freshnessFilter, query, referenceDate]
  );

  const resetFilters = () => {
    setFreshnessFilter('all');
    setQuery('');
  };

  return (
    <div className="pfn-stack">
      <div className="pfn-card">
        <h2>Official Government Sources &amp; Freshness Log</h2>
        <p className="pfn-muted">
          Reference date used for staleness checks: <strong>{referenceDate}</strong> (sources
          older than 180 days are automatically flagged <code>[OUTDATED]</code>). Only clean HTTPS{' '}
          <code>.gov.in</code> / <code>.nic.in</code> URLs are accepted.
        </p>

        <div className="pfn-filter-row">
          <div className="pfn-field">
            <label htmlFor="pfn-src-filter">Filter by freshness / type</label>
            <select
              id="pfn-src-filter"
              value={freshnessFilter}
              onChange={(e) => setFreshnessFilter(e.target.value)}
            >
              <option value="all">All sources ({OFFICIAL_SOURCES.length})</option>
              <option value="verified_current">Verified current</option>
              <option value="outdated">Outdated (&gt;180 days)</option>
              <option value="incomplete">Incomplete scope / dates</option>
              <option value="conflicting">Conflicting / overlapping rules</option>
              <option value="unavailable">Unavailable portal URL</option>
              <option value="sample">Illustrative sample edge cases</option>
            </select>
          </div>
          <div className="pfn-field">
            <label htmlFor="pfn-src-search">Search sources or state</label>
            <input
              id="pfn-src-search"
              type="search"
              placeholder="e.g., Maharashtra, Form B, KSFES, unavailable"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No official sources matched"
          message="Adjust your search query or freshness filter to see catalogued government sources."
          actionLabel="Reset filters"
          onAction={resetFilters}
        />
      ) : (
        <div className="pfn-source-grid">
          {filtered.map(({ source, freshness }) => (
            <OfficialSourceCard
              key={source.id}
              label={
                source.dataKind === DATA_KINDS.ILLUSTRATIVE_SAMPLE
                  ? 'Illustrative Sample Edge Case'
                  : source.jurisdictionLabel
              }
              bundle={{ source, freshness }}
            />
          ))}
        </div>
      )}

      <div className="pfn-card">
        <h2>Plain-Language Glossary</h2>
        <dl className="pfn-glossary">
          {GLOSSARY_TERMS.map((item) => (
            <div key={item.term} className="pfn-glossary__item">
              <dt>{item.term}</dt>
              <dd>{item.definition}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
