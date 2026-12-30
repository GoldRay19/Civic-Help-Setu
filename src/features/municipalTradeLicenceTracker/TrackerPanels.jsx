import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  BUSINESS_CATEGORY_OPTIONS,
  DEPARTMENT_SCOPE_OPTIONS,
  GLOSSARY_ITEMS,
  JURISDICTIONS,
  SAMPLE_SCENARIOS,
  WORKFLOW_GOAL_OPTIONS,
} from './catalog.js';
import {
  AREA_BANDS,
  CONDITION_STATUSES,
  DEFICIENCY_STATUSES,
  OCCUPANCY_TYPES,
  RESPONSIBILITY_ROLES,
  validateDeficiencyItem,
} from './schema.js';
import { detectSensitiveData, maskReferenceLast4 } from './privacy.js';
import { buildGrievanceDraftText } from './engine.js';

function RoleBadge({ role }) {
  const info = RESPONSIBILITY_ROLES[role] || RESPONSIBILITY_ROLES.applicant_preparation;
  return (
    <span className={`mtl-badge mtl-badge--role-${info.id}`}>
      {info.shortLabel}
    </span>
  );
}

function StatusBadge({ status, label }) {
  return (
    <span className={`mtl-badge mtl-badge--${status}`}>
      {label}
    </span>
  );
}

function formatStatusText(status) {
  return status.replace(/_/g, ' ');
}

export function OverviewPanel({
  plan,
  onProfileChange,
  onLoadSample,
  onSwitchTab,
}) {
  const { profile, jurisdiction, department, businessCategory, pathway, renewal } = plan;
  const sensitiveHintWarnings = detectSensitiveData(profile.localNote);
  const maskedHintPreview = maskReferenceLast4(profile.maskedReferenceHint);

  return (
    <div className="mtl-stack">
      <section className="mtl-card mtl-card--accent" aria-labelledby="mtl-selector-heading">
        <div className="mtl-card-head">
          <div>
            <h2 id="mtl-selector-heading" className="mtl-h2">Configure Jurisdiction &amp; Trade Pathway</h2>
            <p className="mtl-muted">
              Rules, portals, inspections, and conditional approvals vary by state, municipality, department wing, and business category.
            </p>
          </div>
          <div className="mtl-sample-bar" role="group" aria-label="Load illustrative sample scenarios">
            {SAMPLE_SCENARIOS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                className="mtl-btn mtl-btn--ghost"
                onClick={() => onLoadSample(sample)}
              >
                {sample.title.split(':')[0]}
              </button>
            ))}
          </div>
        </div>

        <div className="mtl-form-grid">
          <label className="mtl-field">
            <span className="mtl-label">State / Urban Local Body</span>
            <select
              className="mtl-input"
              value={profile.stateId}
              onChange={(e) => onProfileChange('stateId', e.target.value)}
            >
              {JURISDICTIONS.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </label>

          <label className="mtl-field">
            <span className="mtl-label">District / Zone / Ward (optional)</span>
            <input
              type="text"
              className="mtl-input"
              placeholder="e.g., East Zone or Ward 12"
              value={profile.districtLabel}
              onChange={(e) => onProfileChange('districtLabel', e.target.value)}
              maxLength={80}
            />
          </label>

          <label className="mtl-field">
            <span className="mtl-label">Responsible Department Wing</span>
            <select
              className="mtl-input"
              value={profile.departmentScope}
              onChange={(e) => onProfileChange('departmentScope', e.target.value)}
            >
              {DEPARTMENT_SCOPE_OPTIONS.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </label>

          <label className="mtl-field">
            <span className="mtl-label">Service / Workflow Track</span>
            <select
              className="mtl-input"
              value={profile.workflowGoal}
              onChange={(e) => onProfileChange('workflowGoal', e.target.value)}
            >
              {WORKFLOW_GOAL_OPTIONS.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </label>

          <label className="mtl-field">
            <span className="mtl-label">Business Category</span>
            <select
              className="mtl-input"
              value={profile.businessCategory}
              onChange={(e) => onProfileChange('businessCategory', e.target.value)}
            >
              {BUSINESS_CATEGORY_OPTIONS.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </label>

          <label className="mtl-field">
            <span className="mtl-label">Premises Carpet Area Band</span>
            <select
              className="mtl-input"
              value={profile.areaBand}
              onChange={(e) => onProfileChange('areaBand', e.target.value)}
            >
              {AREA_BANDS.map((band) => (
                <option key={band} value={band}>
                  {band === 'under_500_sqft'
                    ? 'Under 500 sq. ft.'
                    : band === '500_to_2500_sqft'
                      ? '500 to 2,500 sq. ft.'
                      : band === 'over_2500_sqft'
                        ? 'Over 2,500 sq. ft.'
                        : 'Unsure (verify measurement)'}
                </option>
              ))}
            </select>
          </label>

          <label className="mtl-field">
            <span className="mtl-label">Premises Occupancy</span>
            <select
              className="mtl-input"
              value={profile.occupancyType}
              onChange={(e) => onProfileChange('occupancyType', e.target.value)}
            >
              {OCCUPANCY_TYPES.map((occ) => (
                <option key={occ} value={occ}>
                  {occ === 'owned' ? 'Owned premises' : occ === 'rented' ? 'Rented / Leased' : 'Unsure'}
                </option>
              ))}
            </select>
          </label>

          <label className="mtl-field">
            <span className="mtl-label">Tracking Reference Hint (masked to last 4)</span>
            <input
              type="text"
              className="mtl-input"
              placeholder="Do not paste full licence/Aadhaar ID"
              value={profile.maskedReferenceHint}
              onChange={(e) => onProfileChange('maskedReferenceHint', e.target.value)}
              maxLength={40}
            />
            {maskedHintPreview && (
              <span className="mtl-hint">Stored / exported strictly as: <strong>{maskedHintPreview}</strong></span>
            )}
          </label>
        </div>

        <fieldset className="mtl-fieldset">
          <legend className="mtl-label">Activity &amp; Inspection Triggers</legend>
          <div className="mtl-checkbox-row">
            <label className="mtl-check">
              <input
                type="checkbox"
                checked={profile.servesPreparedFood}
                onChange={(e) => onProfileChange('servesPreparedFood', e.target.checked)}
              />
              <span>Handles or prepares food / beverages</span>
            </label>
            <label className="mtl-check">
              <input
                type="checkbox"
                checked={profile.usesInstalledPower}
                onChange={(e) => onProfileChange('usesInstalledPower', e.target.checked)}
              />
              <span>Uses installed electric motors, generators, or heavy power load</span>
            </label>
            <label className="mtl-check">
              <input
                type="checkbox"
                checked={profile.handlesHazardousOrFlammable}
                onChange={(e) => onProfileChange('handlesHazardousOrFlammable', e.target.checked)}
              />
              <span>Stores flammable, chemical, or regulated hazardous materials</span>
            </label>
          </div>
        </fieldset>

        <label className="mtl-field">
          <span className="mtl-label">Local Preparation Notes (auto-redacted on save)</span>
          <textarea
            className="mtl-input mtl-textarea"
            rows={2}
            placeholder="Optional local notes. Personal IDs, phone numbers, emails, PAN, GSTIN, CIN, IFSC, and bank numbers are automatically redacted."
            value={profile.localNote}
            onChange={(e) => onProfileChange('localNote', e.target.value)}
          />
          {sensitiveHintWarnings.length > 0 && (
            <span className="mtl-inline-warn" role="alert">
              Privacy alert: Detected possible {sensitiveHintWarnings.join(', ')}. Sensitive values will be redacted when saved locally or exported.
            </span>
          )}
        </label>
      </section>

      <section className="mtl-grid-2" aria-label="Authority routing summary">
        <article className="mtl-card mtl-card--official">
          <div className="mtl-card-head">
            <h2 className="mtl-h2">Competent Authority &amp; Portal</h2>
            <StatusBadge
              status={plan.flags.hasUnavailableSource ? 'unavailable' : plan.flags.hasOutdatedSource ? 'outdated' : 'verified'}
              label={plan.flags.hasUnavailableSource ? '[UNAVAILABLE]' : plan.flags.hasOutdatedSource ? '[OUTDATED]' : '[VERIFIED]'}
            />
          </div>
          <dl className="mtl-dl">
            <div><dt>Authority</dt><dd>{jurisdiction.authority}</dd></div>
            <div><dt>Governing Statute</dt><dd>{jurisdiction.statute}</dd></div>
            <div><dt>Department Wing</dt><dd>{department.label} — {department.detail}</dd></div>
            <div><dt>Published SLA</dt><dd>{jurisdiction.timelineSummary}</dd></div>
            <div><dt>Service Guarantee</dt><dd>{jurisdiction.serviceGuaranteeNote}</dd></div>
            <div>
              <dt>Official Portal</dt>
              <dd>
                <a className="mtl-link" href={jurisdiction.portalUrl} target="_blank" rel="noopener noreferrer">
                  {jurisdiction.portalUrl}
                </a>
              </dd>
            </div>
          </dl>
          <p className="mtl-fineprint">
            Important: A municipal trade licence does NOT prove property ownership and does NOT regularize unauthorized construction or zoning violations.
          </p>
        </article>

        <article className="mtl-card">
          <h2 className="mtl-h2">Category Branching Snapshot</h2>
          <p className="mtl-strong">{businessCategory.label}</p>
          <p className="mtl-muted">{businessCategory.inspectionProfile}</p>
          <p className="mtl-muted">{businessCategory.conditionalHint}</p>
          <div className="mtl-mini-metrics">
            <div className="mtl-mini-metric">
              <span className="mtl-mini-val">{plan.mandatoryStats.completed}/{plan.mandatoryStats.total}</span>
              <span className="mtl-mini-label">Mandatory Docs</span>
            </div>
            <div className="mtl-mini-metric">
              <span className="mtl-mini-val">{plan.conditionStats.cleared}/{plan.conditionStats.total}</span>
              <span className="mtl-mini-label">Conditions Ready</span>
            </div>
            <div className="mtl-mini-metric">
              <span className="mtl-mini-val">{renewal.available ? (renewal.daysRemaining < 0 ? 'Overdue' : `${renewal.daysRemaining}d`) : 'Unset'}</span>
              <span className="mtl-mini-label">Until Expiry</span>
            </div>
          </div>
          <div className="mtl-btn-row">
            <button type="button" className="mtl-btn mtl-btn--primary" onClick={() => onSwitchTab('docs')}>
              Review Docs &amp; Fees
            </button>
            <button type="button" className="mtl-btn mtl-btn--ghost" onClick={() => onSwitchTab('inspections')}>
              Open Inspections &amp; Notices
            </button>
          </div>
        </article>
      </section>

      <section className="mtl-card" aria-labelledby="mtl-pathway-heading">
        <h2 id="mtl-pathway-heading" className="mtl-h2">6-Stage Guided Application &amp; Renewal Pathway</h2>
        <p className="mtl-muted">
          Every stage identifies who acts: <strong>Applicant</strong> (you), <strong>Professional</strong> (architect/engineer/licensed agency), or <strong>Authority</strong> (competent municipality).
        </p>
        <ol className="mtl-steps">
          {pathway.map((item) => (
            <li key={item.step} className="mtl-step">
              <div className="mtl-step-head">
                <span className="mtl-step-num" aria-hidden="true">{item.step}</span>
                <strong>{item.title}</strong>
                <RoleBadge role={item.role} />
              </div>
              <p className="mtl-muted">{item.detail}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export function DocumentsFeesPanel({ plan, onToggleDoc }) {
  const { documents, feeReference, mandatoryStats } = plan;
  const groups = [
    { tier: 'mandatory', title: 'Mandatory Documents', desc: 'Required on the official portal for your selected track and occupancy.' },
    { tier: 'conditional', title: 'Conditional Clearances & NOCs', desc: 'Triggered by business category, area band, food, power, or hazardous stock.' },
    { tier: 'optional', title: 'Optional / Supporting Records', desc: 'Useful where applicable; never substitutes for a trade licence.' },
  ];

  return (
    <div className="mtl-stack">
      <section className="mtl-card mtl-card--official" aria-labelledby="mtl-fees-heading">
        <div className="mtl-card-head">
          <h2 id="mtl-fees-heading" className="mtl-h2">Official Fee Reference (No Guessed Flat Fees)</h2>
          <StatusBadge
            status={feeReference.statusBadge === '[UNAVAILABLE]' ? 'unavailable' : feeReference.statusBadge === '[OUTDATED]' ? 'outdated' : 'verified'}
            label={feeReference.statusBadge}
          />
        </div>
        <p className="mtl-strong">{feeReference.displayEstimate}</p>
        <p className="mtl-muted">{feeReference.basis}</p>
        <div className="mtl-callout mtl-callout--warning" role="note">
          <strong>Myth check:</strong> {feeReference.mythWarning}
        </div>
        <div className="mtl-table-wrap">
          <table className="mtl-table">
            <thead>
              <tr>
                <th scope="col">Fee Calculation Factor</th>
                <th scope="col">Your Selection / Verification Note</th>
              </tr>
            </thead>
            <tbody>
              {feeReference.factors.map((f) => (
                <tr key={f.label}>
                  <td>{f.label}</td>
                  <td>{f.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mtl-fineprint">
          Confirm exact payable tariff exclusively on:{' '}
          <a className="mtl-link" href={plan.jurisdiction.portalUrl} target="_blank" rel="noopener noreferrer">
            {plan.jurisdiction.portalUrl}
          </a>
        </p>
      </section>

      <section className="mtl-card" aria-labelledby="mtl-docs-heading">
        <div className="mtl-card-head">
          <h2 id="mtl-docs-heading" className="mtl-h2">Document Readiness Checklist</h2>
          <span className="mtl-badge mtl-badge--verified">
            {mandatoryStats.completed} / {mandatoryStats.total} mandatory checked
          </span>
        </div>
        <p className="mtl-muted">
          Privacy rule: Keep original Aadhaar, PAN, lease deeds, and tax certificates offline. This checklist stores only checkbox state.
        </p>

        {groups.map((group) => {
          const items = documents.filter((d) => d.tier === group.tier);
          if (items.length === 0) {
            return (
              <div key={group.tier} className="mtl-doc-group">
                <h3 className="mtl-h3">{group.title}</h3>
                <EmptyState
                  compact
                  title={`No ${group.tier} items triggered`}
                  message="Based on your current business category and premises toggles, no extra items in this group were triggered. Re-verify with your municipal portal if your trade changes."
                />
              </div>
            );
          }
          return (
            <div key={group.tier} className="mtl-doc-group">
              <h3 className="mtl-h3">{group.title}</h3>
              <p className="mtl-muted">{group.desc}</p>
              <ul className="mtl-list">
                {items.map((doc) => (
                  <li key={doc.id} className="mtl-list-item">
                    <label className="mtl-check mtl-check--block">
                      <input
                        type="checkbox"
                        checked={doc.checked}
                        onChange={() => onToggleDoc(doc.id)}
                      />
                      <span className="mtl-check-body">
                        <span className="mtl-check-title">
                          {doc.label} <RoleBadge role={doc.role} />
                        </span>
                        <span className="mtl-muted">{doc.note}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>
    </div>
  );
}

export function InspectionsPanel({
  plan,
  deficiencies,
  onProfileChange,
  onConditionStatusChange,
  onAddDeficiency,
  onUpdateDeficiencyStatus,
  onDeleteDeficiency,
}) {
  const [code, setCode] = useState('');
  const [summary, setSummary] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [formErrors, setFormErrors] = useState([]);

  function handleSubmit(e) {
    e.preventDefault();
    const res = validateDeficiencyItem({ code, summary, dueDate, status: 'open', note });
    if (!res.valid) {
      setFormErrors(res.errors);
      return;
    }
    setFormErrors([]);
    onAddDeficiency({
      ...res.item,
      id: `def-${Date.now().toString(36)}`,
    });
    setCode('');
    setSummary('');
    setDueDate('');
    setNote('');
  }

  return (
    <div className="mtl-stack">
      <section className="mtl-card" aria-labelledby="mtl-cond-heading">
        <div className="mtl-card-head">
          <h2 id="mtl-cond-heading" className="mtl-h2">Conditional Approvals Tracker</h2>
          <span className="mtl-badge mtl-badge--verified">
            {plan.conditionStats.cleared} / {plan.conditionStats.total} ready or cleared
          </span>
        </div>
        <p className="mtl-muted">
          Track provisional conditions locally. Only the competent municipal/statutory authority can grant official clearance.
        </p>
        {plan.conditions.length === 0 ? (
          <EmptyState
            compact
            title="No category-specific conditions triggered"
            message="General dry retail in owned premises typically has fewer pre-grant conditions, but always verify local zoning and signage rules."
          />
        ) : (
          <ul className="mtl-list">
            {plan.conditions.map((cond) => (
              <li key={cond.id} className="mtl-cond-row">
                <div>
                  <div className="mtl-check-title">
                    <strong>{cond.title}</strong> <RoleBadge role={cond.role} />
                  </div>
                  <p className="mtl-muted">{cond.trigger}</p>
                </div>
                <label className="mtl-inline-select">
                  <span className="mtl-sr-only">Status for {cond.title}</span>
                  <select
                    className="mtl-input"
                    value={cond.status}
                    onChange={(e) => onConditionStatusChange(cond.id, e.target.value)}
                  >
                    {CONDITION_STATUSES.map((st) => (
                      <option key={st} value={st}>{formatStatusText(st)}</option>
                    ))}
                  </select>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mtl-card" aria-labelledby="mtl-insp-heading">
        <h2 id="mtl-insp-heading" className="mtl-h2">Field Inspection Readiness</h2>
        <div className="mtl-form-grid">
          <label className="mtl-field">
            <span className="mtl-label">Scheduled Inspection Date (optional)</span>
            <input
              type="date"
              className="mtl-input"
              value={plan.profile.inspectionDate}
              onChange={(e) => onProfileChange('inspectionDate', e.target.value)}
            />
            {plan.inspectionDelta !== null && (
              <span className="mtl-hint">
                {plan.inspectionDelta < 0
                  ? `Date was ${Math.abs(plan.inspectionDelta)} day(s) ago.`
                  : plan.inspectionDelta === 0
                    ? 'Inspection is scheduled today.'
                    : `${plan.inspectionDelta} day(s) away.`}
              </span>
            )}
          </label>
          <label className="mtl-field">
            <span className="mtl-label">Deficiency Notice Issue Date (optional)</span>
            <input
              type="date"
              className="mtl-input"
              value={plan.profile.noticeIssuedDate}
              onChange={(e) => onProfileChange('noticeIssuedDate', e.target.value)}
            />
          </label>
          <label className="mtl-field">
            <span className="mtl-label">Deficiency Response Due Date (optional)</span>
            <input
              type="date"
              className="mtl-input"
              value={plan.profile.noticeDueDate}
              onChange={(e) => onProfileChange('noticeDueDate', e.target.value)}
            />
          </label>
        </div>

        <ul className="mtl-list mtl-top-gap">
          {plan.inspectionItems.map((item) => (
            <li key={item.id} className="mtl-list-item">
              <div className="mtl-check-title">
                <strong>{item.title}</strong> <RoleBadge role={item.role} />
              </div>
              <p className="mtl-muted">{item.detail}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mtl-card" aria-labelledby="mtl-def-heading">
        <div className="mtl-card-head">
          <h2 id="mtl-def-heading" className="mtl-h2">Deficiency / Show-Cause Notice Log</h2>
          <span className="mtl-badge mtl-badge--role-applicant_preparation">
            {deficiencies.length} item(s)
          </span>
        </div>
        <p className="mtl-muted">
          Log individual points from a municipal memo to track your reply readiness. Full IDs and sensitive values are automatically redacted before saving.
        </p>

        <form className="mtl-def-form" onSubmit={handleSubmit} noValidate>
          <div className="mtl-form-grid">
            <label className="mtl-field">
              <span className="mtl-label">Memo / Item Code (no full docket ID)</span>
              <input
                type="text"
                className="mtl-input"
                placeholder="e.g., MEMO-A1"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                maxLength={40}
              />
            </label>
            <label className="mtl-field">
              <span className="mtl-label">Response Due Date</span>
              <input
                type="date"
                className="mtl-input"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </label>
          </div>
          <label className="mtl-field">
            <span className="mtl-label">Deficiency Requirement (plain summary)</span>
            <input
              type="text"
              className="mtl-input"
              placeholder="e.g., Upload signed landlord NOC and latest property tax receipt"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              maxLength={300}
              required
            />
          </label>
          <label className="mtl-field">
            <span className="mtl-label">Preparation Note (optional)</span>
            <input
              type="text"
              className="mtl-input"
              placeholder="e.g., Keep original offline, submit scanned PDF only on official ULB portal"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={400}
            />
          </label>
          {formErrors.length > 0 && (
            <div className="mtl-callout mtl-callout--danger" role="alert">
              {formErrors.map((err) => <div key={err}>{err}</div>)}
            </div>
          )}
          <div className="mtl-btn-row">
            <button type="submit" className="mtl-btn mtl-btn--primary">Add Deficiency Item</button>
          </div>
        </form>

        {deficiencies.length === 0 ? (
          <EmptyState
            compact
            title="No deficiency items logged"
            message="Use the form above if your municipality issued a deficiency or show-cause memo, or load Sample 2 from Overview to explore an example."
          />
        ) : (
          <ul className="mtl-list mtl-top-gap">
            {deficiencies.map((item) => (
              <li key={item.id} className="mtl-def-row">
                <div>
                  <div className="mtl-check-title">
                    {item.code && <span className="mtl-code">{item.code}</span>}
                    <strong>{item.summary}</strong>
                  </div>
                  <p className="mtl-muted">
                    {item.dueDate ? `Due: ${item.dueDate}` : 'Due date not set'}
                    {item.note ? ` · ${item.note}` : ''}
                  </p>
                </div>
                <div className="mtl-def-actions">
                  <label className="mtl-inline-select">
                    <span className="mtl-sr-only">Status for {item.summary}</span>
                    <select
                      className="mtl-input"
                      value={item.status}
                      onChange={(e) => onUpdateDeficiencyStatus(item.id, e.target.value)}
                    >
                      {DEFICIENCY_STATUSES.map((st) => (
                        <option key={st} value={st}>{formatStatusText(st)}</option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="mtl-btn mtl-btn--ghost"
                    onClick={() => onDeleteDeficiency(item.id)}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function RenewalPanel({ plan, onProfileChange, onDownloadIcs }) {
  const { renewal, jurisdiction } = plan;
  const urgencyClass =
    renewal.urgency === 'overdue'
      ? 'danger'
      : renewal.urgency === 'urgent'
        ? 'warning'
        : renewal.urgency === 'window_open'
          ? 'info'
          : 'neutral';

  return (
    <div className="mtl-stack">
      <section className="mtl-card" aria-labelledby="mtl-renewal-heading">
        <div className="mtl-card-head">
          <h2 id="mtl-renewal-heading" className="mtl-h2">Renewal Reminder Calculator</h2>
          <button
            type="button"
            className="mtl-btn mtl-btn--primary"
            onClick={onDownloadIcs}
            disabled={!renewal.available}
          >
            Download Calendar (.ics)
          </button>
        </div>

        <p className="mtl-muted">{jurisdiction.renewalWindowLabel}</p>

        <div className="mtl-form-grid">
          <label className="mtl-field">
            <span className="mtl-label">Official Licence Expiry Date</span>
            <input
              type="date"
              className="mtl-input"
              value={plan.profile.expiryDate}
              onChange={(e) => onProfileChange('expiryDate', e.target.value)}
            />
          </label>
        </div>

        {!renewal.available ? (
          <EmptyState
            compact
            title="No expiry date configured"
            message={renewal.message}
          />
        ) : (
          <>
            <div className={`mtl-callout mtl-callout--${urgencyClass}`} role="status" aria-live="polite">
              <strong>{renewal.urgencyLabel}:</strong> {renewal.message}
            </div>

            <div className="mtl-table-wrap">
              <table className="mtl-table">
                <thead>
                  <tr>
                    <th scope="col">Milestone</th>
                    <th scope="col">Target Date</th>
                    <th scope="col">Status (vs. {plan.meta.referenceDate})</th>
                  </tr>
                </thead>
                <tbody>
                  {renewal.milestones.map((m) => (
                    <tr key={m.offsetDays}>
                      <td>{m.label}</td>
                      <td>{m.date}</td>
                      <td>
                        <StatusBadge
                          status={m.status === 'past' ? 'outdated' : m.status === 'today' ? 'warning' : 'verified'}
                          label={m.status === 'past' ? 'PAST' : m.status === 'today' ? 'TODAY' : `IN ${m.daysFromToday}D`}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <p className="mtl-fineprint">
          Dates are computed locally from the expiry date you enter. Confirm active municipal renewal extensions, grace periods, and penalty rates directly on the official ULB portal.
        </p>
      </section>
    </div>
  );
}

export function GrievancePanel({ plan, grievanceNotes, onGrievanceNotesChange }) {
  const [copied, setCopied] = useState(false);
  const draft = buildGrievanceDraftText(plan, grievanceNotes);
  const sensitiveWarnings = detectSensitiveData(grievanceNotes);

  async function handleCopy() {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(draft);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="mtl-stack">
      <section className="mtl-card" aria-labelledby="mtl-grievance-heading">
        <h2 id="mtl-grievance-heading" className="mtl-h2">Traceable Grievance &amp; Escalation Path</h2>
        <p className="mtl-muted">
          Follow levels in order and keep acknowledgement dates. Civic Help Setu does not file complaints on your behalf.
        </p>
        <ol className="mtl-steps">
          {plan.grievanceLadder.map((step) => (
            <li key={step.level} className="mtl-step mtl-step--official">
              <div className="mtl-step-head">
                <span className="mtl-step-num" aria-hidden="true">L{step.level}</span>
                <strong>{step.title}</strong>
              </div>
              <p className="mtl-strong">{step.authority}</p>
              <p className="mtl-muted">{step.when}</p>
              <p className="mtl-muted"><strong>Keep ready:</strong> {step.keepReady}</p>
              {step.url && (
                <a className="mtl-link" href={step.url} target="_blank" rel="noopener noreferrer">
                  {step.url}
                </a>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className="mtl-card" aria-labelledby="mtl-draft-heading">
        <div className="mtl-card-head">
          <h2 id="mtl-draft-heading" className="mtl-h2">Privacy-Safe Grievance Draft Builder</h2>
          <button type="button" className="mtl-btn mtl-btn--primary" onClick={handleCopy}>
            {copied ? 'Copied Draft' : 'Copy Redacted Draft'}
          </button>
        </div>
        <label className="mtl-field">
          <span className="mtl-label">Describe delay, deficiency ambiguity, or fee issue</span>
          <textarea
            className="mtl-input mtl-textarea"
            rows={3}
            placeholder="Describe facts and dates. Personal IDs, phones, emails, PAN, GSTIN, CIN, IFSC, and full licence references are automatically redacted."
            value={grievanceNotes}
            onChange={(e) => onGrievanceNotesChange(e.target.value)}
          />
          {sensitiveWarnings.length > 0 && (
            <span className="mtl-inline-warn" role="alert">
              Auto-redaction active for detected {sensitiveWarnings.join(', ')}.
            </span>
          )}
        </label>
        <pre className="mtl-pre" aria-label="Generated privacy-safe grievance draft">{draft}</pre>
      </section>
    </div>
  );
}

export function SourcesGlossaryPanel({
  plan,
  storageMode,
  onProfileChange,
  onExport,
  onReset,
}) {
  return (
    <div className="mtl-stack">
      <section className="mtl-card" aria-labelledby="mtl-controls-heading">
        <h2 id="mtl-controls-heading" className="mtl-h2">Data Freshness Controls, Privacy &amp; Exports</h2>
        <div className="mtl-checkbox-row">
          <label className="mtl-check">
            <input
              type="checkbox"
              checked={plan.profile.simulateOutdatedSources}
              onChange={(e) => onProfileChange('simulateOutdatedSources', e.target.checked)}
            />
            <span>Preview stale-source warnings (&gt;180 days)</span>
          </label>
          <label className="mtl-check">
            <input
              type="checkbox"
              checked={plan.profile.simulateUnavailableSources}
              onChange={(e) => onProfileChange('simulateUnavailableSources', e.target.checked)}
            />
            <span>Preview unavailable official portal state</span>
          </label>
          <label className="mtl-check">
            <input
              type="checkbox"
              checked={plan.profile.sessionOnlyMode}
              onChange={(e) => onProfileChange('sessionOnlyMode', e.target.checked)}
            />
            <span>Session-only privacy mode (do not save to browser localStorage)</span>
          </label>
        </div>
        <p className="mtl-hint">Current storage mode: <strong>{storageMode}</strong> · Live government integration: <strong>Disabled (read-only guidance)</strong></p>
        <div className="mtl-btn-row">
          <button type="button" className="mtl-btn mtl-btn--ghost" onClick={() => onExport('txt')}>Export .txt</button>
          <button type="button" className="mtl-btn mtl-btn--ghost" onClick={() => onExport('csv')}>Export .csv</button>
          <button type="button" className="mtl-btn mtl-btn--ghost" onClick={() => onExport('json')}>Export .json</button>
          <button type="button" className="mtl-btn mtl-btn--danger" onClick={onReset}>Clear Saved Data</button>
        </div>
      </section>

      <section className="mtl-card" aria-labelledby="mtl-sources-heading">
        <h2 id="mtl-sources-heading" className="mtl-h2">Official Sources &amp; Verification Dates</h2>
        <p className="mtl-muted">
          Every source is validated to HTTPS on `.gov.in` or `.nic.in`. Unverified or older sources are visibly marked with text badges (never color alone).
        </p>
        <div className="mtl-source-grid">
          {plan.allSources.map((src) => {
            const isWarning = src.computedStatus !== 'verified';
            return (
              <article
                key={src.id}
                className={`mtl-source-card ${isWarning ? 'mtl-source-card--dashed' : 'mtl-source-card--official'}`}
              >
                <div className="mtl-card-head">
                  <strong>{src.authority}</strong>
                  <StatusBadge status={src.computedStatus} label={src.badge} />
                </div>
                <p className="mtl-muted">{src.title}</p>
                <dl className="mtl-dl mtl-dl--compact">
                  <div><dt>Jurisdiction</dt><dd>{src.jurisdiction}</dd></div>
                  <div><dt>Effective Date</dt><dd>{src.effectiveDate || 'Not specified by source'}</dd></div>
                  <div><dt>Last Verified</dt><dd>{src.lastVerifiedAt || 'Unavailable'}</dd></div>
                </dl>
                {src.safeUrl ? (
                  <a className="mtl-link" href={src.safeUrl} target="_blank" rel="noopener noreferrer">
                    {src.safeUrl}
                  </a>
                ) : (
                  <span className="mtl-muted">Official URL withheld</span>
                )}
                {src.warning ? (
                  <p className="mtl-inline-warn">{src.warning}</p>
                ) : (
                  <p className="mtl-fineprint">{src.notes}</p>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="mtl-card" aria-labelledby="mtl-glossary-heading">
        <h2 id="mtl-glossary-heading" className="mtl-h2">Plain-Language Glossary</h2>
        <dl className="mtl-glossary">
          {GLOSSARY_ITEMS.map((item) => (
            <div key={item.term} className="mtl-glossary-item">
              <dt>{item.term}</dt>
              <dd>{item.plain}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
