/**
 * @file ExplorerPanels.jsx
 * @description Modular, accessible UI panels for the Public Crematorium and Burial Ground
 * Service Standards and Fee Disclosure Explorer (#6438).
 */

import { useState } from 'react';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  ACCESSIBILITY_FEATURES,
  AUTHORITY_TYPES,
  DEPARTMENTS,
  EXPLORER_META,
  GLOSSARY_TERMS,
  MAINTENANCE_FAILURE_OPTIONS,
  REPORT_CHECKLIST_TEMPLATES,
} from './catalog.js';
import {
  evaluateFeeVariance,
  formatDraftAsText,
  getAuthorityLabel,
  getDepartmentLabel,
  getServiceLabel,
} from './engine.js';

const FEE_STATUS_LABELS = Object.freeze({
  published_verified: 'Published schedule (see demo disclaimer if synthetic)',
  portal_linked_confirm_locally: 'Official portal linked — confirm fee schedule locally',
  not_published: 'Not published / not yet indexed',
  conflicting_notices: 'Conflicting official notices flagged',
  source_unavailable: 'Official source unavailable during last check',
});

const FEE_CATEGORY_LABELS = Object.freeze({
  statutory_approved: 'Approved statutory fee',
  fuel_or_material: 'Fuel / material charge',
  optional_service: 'Optional service / add-on',
  waiver_or_exemption: 'Waiver / exemption',
  deposit_refundable: 'Refundable deposit',
});

const ACCESSIBILITY_LABELS = Object.freeze({
  available: 'Available',
  not_available: 'Not available',
  not_disclosed: 'Not disclosed',
});

/**
 * Non-color-only freshness / demo badge.
 */
export function StatusBadge({ freshness }) {
  const status = freshness?.status || 'incomplete';
  const badge = freshness?.badge || '[INCOMPLETE]';
  return (
    <span className={`pce-badge pce-badge--${status}`} title={freshness?.reason || ''}>
      {badge}
    </span>
  );
}

/**
 * Renders dated official source attribution using strictly validated http(s) URLs.
 */
export function SourceProvenanceBlock({ source, label = 'Primary Official Source', verifiedDate }) {
  if (!source) {
    return (
      <div className="pce-provenance">
        <span>
          <strong>{label}:</strong> [UNAVAILABLE] Source record missing — verify directly with local authority.
        </span>
      </div>
    );
  }
  const href = safeHttpUrl(source.sourceUrl);
  return (
    <div className="pce-provenance">
      <span>
        <strong>{label}:</strong> {source.title} ({source.agency})
      </span>
      <span>
        <strong>Jurisdiction:</strong> {source.jurisdiction} | <strong>Rule/Version:</strong>{' '}
        {source.ruleVersion} | <strong>Last verified:</strong>{' '}
        {verifiedDate || source.lastVerifiedDate || 'Undated'}
      </span>
      {href ? (
        <a className="pce-link" href={href} target="_blank" rel="noopener noreferrer">
          {href}
        </a>
      ) : (
        <span>[UNVERIFIED URL] Source link withheld</span>
      )}
    </div>
  );
}

/**
 * Renders a single facility disclosure card with service hours, fee status/items,
 * accessibility indicators, grievance contact summary, source provenance, and quick action.
 */
export function FacilityCard({ facility, onStartReport }) {
  const isDemo = Boolean(facility.isSyntheticExample || facility.dataKind === 'illustrative_sample');
  const grievanceHref = safeHttpUrl(facility.grievanceSource?.sourceUrl);
  const rbdHref = safeHttpUrl(facility.rbdSource?.sourceUrl);

  return (
    <article
      className={`pce-card${isDemo ? ' pce-card--demo' : ''}`}
      aria-labelledby={`fac-title-${facility.id}`}
    >
      <div>
        <div className="pce-meta-row" style={{ marginTop: 0, marginBottom: '0.45rem' }}>
          <StatusBadge freshness={facility.freshness} />
          <span className="pce-badge">
            {isDemo ? 'Synthetic Sample' : 'Official Portal Profile'}
          </span>
          <span className="pce-badge">No Live Status</span>
        </div>
        <h3 id={`fac-title-${facility.id}`}>{facility.name}</h3>
      </div>

      {isDemo && (
        <p className="pce-banner pce-banner--warn" style={{ margin: 0, fontSize: '0.84rem' }}>
          <strong>Illustrative Demo Only:</strong> Amounts, hours, and accessibility tags below are
          synthetic placeholders to show schema structure — not real government fees or live sites.
        </p>
      )}

      <dl className="pce-kv" style={{ margin: 0 }}>
        <div>
          <dt>State / District</dt>
          <dd>
            {facility.state} / {facility.district}
          </dd>
        </div>
        <div>
          <dt>Authority Type</dt>
          <dd>{getAuthorityLabel(facility.authorityTypeId)}</dd>
        </div>
        <div>
          <dt>Department Wing</dt>
          <dd>{getDepartmentLabel(facility.departmentId)}</dd>
        </div>
        <div>
          <dt>Owning / Operating Body</dt>
          <dd>{facility.localBodyName}</dd>
        </div>
      </dl>

      <div>
        <strong style={{ fontSize: '0.88rem' }}>Services covered:</strong>
        <ul className="pce-chip-list" style={{ marginTop: '0.3rem' }}>
          {(facility.serviceTypes || []).map((svc) => (
            <li key={svc} className="pce-chip">
              {getServiceLabel(svc)}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <p style={{ margin: '0 0 0.35rem', fontSize: '0.9rem' }}>
          <strong>Published service hours:</strong> {facility.publishedHoursSummary}
        </p>
        <p style={{ margin: '0 0 0.3rem', fontSize: '0.9rem' }}>
          <strong>Fee disclosure status:</strong>{' '}
          {FEE_STATUS_LABELS[facility.feeDisclosureStatus] || facility.feeDisclosureStatus}
        </p>
        <p className="pce-hint">{facility.feeDisclosureNote}</p>
      </div>

      {Array.isArray(facility.feeItems) && facility.feeItems.length > 0 && (
        <div className="pce-table-wrap">
          <table className="pce-table" aria-label={`Fee items for ${facility.name}`}>
            <thead>
              <tr>
                <th scope="col">Fee Item</th>
                <th scope="col">Category</th>
                <th scope="col">Amount (INR)</th>
                <th scope="col">Unit</th>
                <th scope="col">Receipt</th>
              </tr>
            </thead>
            <tbody>
              {facility.feeItems.map((item) => (
                <tr key={item.id}>
                  <td>{item.label}</td>
                  <td>{FEE_CATEGORY_LABELS[item.category] || item.category}</td>
                  <td>{item.amountInr === null || item.amountInr === undefined ? 'Unpublished' : `₹${item.amountInr}`}</td>
                  <td>{item.unit}</td>
                  <td>{item.receiptMandatory ? 'Mandatory receipt' : 'Check locally'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div>
        <strong style={{ fontSize: '0.88rem' }}>
          Accessibility disclosures ({facility.accessibilitySummary.available} available,{' '}
          {facility.accessibilitySummary.notAvailable} not available,{' '}
          {facility.accessibilitySummary.notDisclosed} not disclosed):
        </strong>
        <ul className="pce-a11y-grid">
          {ACCESSIBILITY_FEATURES.map((feat) => {
            const state = facility.accessibility?.[feat.id] || 'not_disclosed';
            return (
              <li key={feat.id} className="pce-a11y-item">
                <strong>{ACCESSIBILITY_LABELS[state]}:</strong> {feat.label}
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <p style={{ margin: '0 0 0.25rem', fontSize: '0.88rem' }}>
          <strong>Grievance contact & routing:</strong> {facility.grievanceContactSummary}
        </p>
        <div className="pce-meta-row" style={{ marginTop: '0.35rem' }}>
          {grievanceHref && (
            <a className="pce-link" href={grievanceHref} target="_blank" rel="noopener noreferrer">
              Official Grievance Portal
            </a>
          )}
          {rbdHref && (
            <a className="pce-link" href={rbdHref} target="_blank" rel="noopener noreferrer">
              Death Registration (RBD / CRS)
            </a>
          )}
        </div>
      </div>

      <SourceProvenanceBlock
        source={facility.source}
        verifiedDate={facility.lastVerifiedDate}
      />

      <div className="pce-no-print">
        <button
          type="button"
          className="pce-btn pce-btn--secondary"
          onClick={() => onStartReport(facility)}
        >
          Prepare issue checklist for this authority
        </button>
      </div>
    </article>
  );
}

/**
 * Interactive authority & required steps/documents guide supporting arbitrary State/District entries.
 */
export function AuthorityStepsPanel({
  routingInput,
  onChangeRouting,
  routeResult,
  knownStates,
}) {
  return (
    <div className="pce-panel">
      <div className="pce-section-head">
        <h2>Identify the Responsible Authority, Steps & Required Documents</h2>
        <p>
          Rules, fee ceilings, and complaint offices vary by State, District, Department, and
          land-ownership type (Municipal Corporation, Gram Panchayat, Cantonment Board, Waqf/Trust, or
          PPP contractor). Enter any locality below — no single city is hard-coded.
        </p>
      </div>

      <div className="pce-filters">
        <div className="pce-field">
          <label className="pce-label" htmlFor="route-state">
            State / Union Territory
          </label>
          <input
            id="route-state"
            className="pce-input"
            list="pce-state-suggestions"
            value={routingInput.state}
            onChange={(e) => onChangeRouting({ state: e.target.value })}
            placeholder="e.g., Delhi, Kerala, Bihar, All India"
          />
          <datalist id="pce-state-suggestions">
            {knownStates.map((st) => (
              <option key={st} value={st} />
            ))}
          </datalist>
        </div>

        <div className="pce-field">
          <label className="pce-label" htmlFor="route-district">
            District / Zone / Block
          </label>
          <input
            id="route-district"
            className="pce-input"
            value={routingInput.district}
            onChange={(e) => onChangeRouting({ district: e.target.value })}
            placeholder="e.g., South Zone, Rural Block, Ward 12"
          />
        </div>

        <div className="pce-field">
          <label className="pce-label" htmlFor="route-authority">
            Authority / Ownership Type
          </label>
          <select
            id="route-authority"
            className="pce-select"
            value={routingInput.authorityTypeId}
            onChange={(e) => {
              const selected = AUTHORITY_TYPES.find((a) => a.id === e.target.value);
              onChangeRouting({
                authorityTypeId: e.target.value,
                departmentId: selected?.defaultDepartmentId || routingInput.departmentId,
              });
            }}
          >
            {AUTHORITY_TYPES.map((auth) => (
              <option key={auth.id} value={auth.id}>
                {auth.label}
              </option>
            ))}
          </select>
        </div>

        <div className="pce-field">
          <label className="pce-label" htmlFor="route-department">
            Department Wing
          </label>
          <select
            id="route-department"
            className="pce-select"
            value={routingInput.departmentId}
            onChange={(e) => onChangeRouting({ departmentId: e.target.value })}
          >
            {DEPARTMENTS.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <section className="pce-card" aria-live="polite" style={{ marginBottom: '1.25rem' }}>
        <h3 style={{ marginTop: 0 }}>
          Recommended Authority Route: {routeResult.authorityLabel}
        </h3>
        <p style={{ margin: 0 }}>{routeResult.authorityNote}</p>
        <p style={{ margin: 0, fontSize: '0.92rem' }}>
          <strong>Jurisdiction:</strong> {routeResult.state} / {routeResult.district} |{' '}
          <strong>Department:</strong> {routeResult.departmentLabel}
        </p>

        {routeResult.warnings.map((warn, idx) => (
          <div key={idx} className="pce-banner pce-banner--warn" style={{ margin: 0 }}>
            <strong>Important Jurisdiction Notice:</strong> {warn}
          </div>
        ))}

        <SourceProvenanceBlock
          source={routeResult.primarySource}
          label="Primary Official Portal"
        />

        <div>
          <strong style={{ fontSize: '0.9rem' }}>Escalation & Statutory Reference Portals:</strong>
          <ul>
            {routeResult.escalationSources.map((src) => {
              const href = safeHttpUrl(src.sourceUrl);
              return (
                <li key={src.id} style={{ marginBottom: '0.35rem' }}>
                  <StatusBadge freshness={src.freshness} />{' '}
                  <strong>{src.title}</strong> (Verified: {src.lastVerifiedDate}) —{' '}
                  {href ? (
                    <a className="pce-link" href={href} target="_blank" rel="noopener noreferrer">
                      {href}
                    </a>
                  ) : (
                    '[UNVERIFIED URL]'
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <h3 style={{ marginBottom: '0.65rem' }}>Required Steps & Documents (Plain Language)</h3>
      <ol className="pce-step-list">
        {routeResult.stepsGuide.map((item) => (
          <li key={item.step} className="pce-step-card">
            <h4 style={{ margin: '0 0 0.35rem' }}>
              Step {item.step}: {item.stage}
            </h4>
            <p style={{ margin: '0 0 0.45rem', color: 'var(--pce-muted)', lineHeight: 1.5 }}>
              {item.plainExplanation}
            </p>
            <ul style={{ margin: 0, paddingLeft: '1.25rem' }}>
              {item.documents.map((doc) => (
                <li key={doc} style={{ marginBottom: '0.2rem', fontSize: '0.92rem' }}>
                  {doc}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * Structured reporting checklist and privacy-scrubbed local draft builder for:
 * missing facilities, unofficial charges, and maintenance failures.
 */
export function ReportChecklistPanel({
  form,
  onUpdateForm,
  fieldErrors,
  activeDraft,
  savedDrafts,
  consentGranted,
  storageMode,
  onToggleConsent,
  onGenerateDraft,
  onClearAllDrafts,
  onDeleteDraft,
  knownStates,
}) {
  const [copyFeedback, setCopyFeedback] = useState('');
  const template =
    REPORT_CHECKLIST_TEMPLATES[form.reportType] ||
    REPORT_CHECKLIST_TEMPLATES.maintenance_failure;

  const liveFeeCheck =
    form.reportType === 'unofficial_charge'
      ? evaluateFeeVariance(form.amountDemandedInr, form.amountPublishedInr)
      : null;

  const toggleChecklistItem = (id) => {
    const current = Array.isArray(form.checkedChecklistIds) ? form.checkedChecklistIds : [];
    const next = current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id];
    onUpdateForm({ checkedChecklistIds: next });
  };

  const toggleMaintenanceIssue = (id) => {
    const current = Array.isArray(form.maintenanceIssues) ? form.maintenanceIssues : [];
    const next = current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id];
    onUpdateForm({ maintenanceIssues: next });
  };

  const handleCopyDraft = async () => {
    if (!activeDraft) return;
    const text = formatDraftAsText(activeDraft);
    try {
      await navigator.clipboard.writeText(text);
      setCopyFeedback('Copied unsent draft text to clipboard.');
    } catch {
      setCopyFeedback('Clipboard copy blocked — select and copy from the preview box below.');
    }
  };

  const handleDownloadDraft = () => {
    if (!activeDraft) return;
    const blob = new Blob([formatDraftAsText(activeDraft)], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeDraft.reportType}-unsent-draft.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="pce-panel">
      <div className="pce-section-head">
        <h2>Structured Reporting Checklist (Missing Facilities, Unofficial Charges & Maintenance)</h2>
        <p>
          Prepare a clear, privacy-safe checklist and unsent report draft before visiting your
          official government portal. <strong>Nothing entered here is transmitted anywhere</strong>,
          and file/photo uploads are intentionally disabled so personal documents stay on your device.
        </p>
      </div>

      <div className="pce-banner pce-banner--privacy" role="note">
        <strong>Privacy & Consent Safeguard:</strong> Do not enter full Aadhaar, PAN, phone
        numbers, bank details, or names of grieving families. Any detected identifiers are
        automatically redacted. Browser persistence stays <strong>OFF</strong> unless you opt in
        below (active mode: <code>{storageMode}</code>).
      </div>

      {Object.keys(fieldErrors).length > 0 && (
        <div className="pce-banner pce-banner--error" role="alert">
          <strong>Please fix the highlighted fields:</strong>
          <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.25rem' }}>
            {Object.entries(fieldErrors).map(([key, msg]) => (
              <li key={key}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          onGenerateDraft();
        }}
      >
        <fieldset className="pce-fieldset">
          <legend>1. What issue are you documenting?</legend>
          <div className="pce-filters" style={{ marginBottom: '0.6rem', background: 'transparent', border: 'none', padding: 0 }}>
            {Object.values(REPORT_CHECKLIST_TEMPLATES).map((tpl) => (
              <label key={tpl.id} className="pce-checkbox-row">
                <input
                  type="radio"
                  name="reportType"
                  className="pce-checkbox"
                  value={tpl.id}
                  checked={form.reportType === tpl.id}
                  onChange={() =>
                    onUpdateForm({
                      reportType: tpl.id,
                      checkedChecklistIds: [],
                    })
                  }
                />
                <span>
                  <strong>{tpl.title}</strong>
                </span>
              </label>
            ))}
          </div>
          <p className="pce-hint">{template.summary}</p>
        </fieldset>

        <fieldset className="pce-fieldset">
          <legend>2. Location & Responsible Authority</legend>
          <div className="pce-filters" style={{ marginBottom: 0, background: 'transparent', border: 'none', padding: 0 }}>
            <div className="pce-field">
              <label className="pce-label" htmlFor="rep-state">
                State / Union Territory *
              </label>
              <input
                id="rep-state"
                className="pce-input"
                list="pce-rep-states"
                value={form.state}
                aria-invalid={Boolean(fieldErrors.state)}
                aria-describedby={fieldErrors.state ? 'err-rep-state' : undefined}
                onChange={(e) => onUpdateForm({ state: e.target.value })}
              />
              <datalist id="pce-rep-states">
                {knownStates.map((st) => (
                  <option key={st} value={st} />
                ))}
              </datalist>
              {fieldErrors.state && (
                <p id="err-rep-state" className="pce-error">
                  {fieldErrors.state}
                </p>
              )}
            </div>

            <div className="pce-field">
              <label className="pce-label" htmlFor="rep-district">
                District / Zone *
              </label>
              <input
                id="rep-district"
                className="pce-input"
                value={form.district}
                aria-invalid={Boolean(fieldErrors.district)}
                aria-describedby={fieldErrors.district ? 'err-rep-district' : undefined}
                onChange={(e) => onUpdateForm({ district: e.target.value })}
              />
              {fieldErrors.district && (
                <p id="err-rep-district" className="pce-error">
                  {fieldErrors.district}
                </p>
              )}
            </div>

            <div className="pce-field">
              <label className="pce-label" htmlFor="rep-authority">
                Authority / Ownership Type *
              </label>
              <select
                id="rep-authority"
                className="pce-select"
                value={form.authorityTypeId}
                aria-invalid={Boolean(fieldErrors.authorityTypeId)}
                aria-describedby={fieldErrors.authorityTypeId ? 'err-rep-authority' : undefined}
                onChange={(e) => {
                  const found = AUTHORITY_TYPES.find((a) => a.id === e.target.value);
                  onUpdateForm({
                    authorityTypeId: e.target.value,
                    departmentId: found?.defaultDepartmentId || form.departmentId,
                  });
                }}
              >
                {AUTHORITY_TYPES.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
              {fieldErrors.authorityTypeId && (
                <p id="err-rep-authority" className="pce-error">
                  {fieldErrors.authorityTypeId}
                </p>
              )}
            </div>

            <div className="pce-field">
              <label className="pce-label" htmlFor="rep-department">
                Department Wing
              </label>
              <select
                id="rep-department"
                className="pce-select"
                value={form.departmentId}
                onChange={(e) => onUpdateForm({ departmentId: e.target.value })}
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="pce-field">
              <label className="pce-label" htmlFor="rep-facility">
                Facility Name or Public Landmark *
              </label>
              <input
                id="rep-facility"
                className="pce-input"
                value={form.facilityName}
                aria-invalid={Boolean(fieldErrors.facilityName)}
                aria-describedby={fieldErrors.facilityName ? 'err-rep-facility' : undefined}
                onChange={(e) => onUpdateForm({ facilityName: e.target.value })}
                placeholder="e.g., Ward-4 Electric Crematorium Gate"
              />
              {fieldErrors.facilityName && (
                <p id="err-rep-facility" className="pce-error">
                  {fieldErrors.facilityName}
                </p>
              )}
            </div>

            <div className="pce-field">
              <label className="pce-label" htmlFor="rep-date">
                Date Observed (YYYY-MM-DD) *
              </label>
              <input
                id="rep-date"
                type="date"
                className="pce-input"
                value={form.incidentDate}
                max={EXPLORER_META.referenceDate}
                aria-invalid={Boolean(fieldErrors.incidentDate)}
                aria-describedby={fieldErrors.incidentDate ? 'err-rep-date' : undefined}
                onChange={(e) => onUpdateForm({ incidentDate: e.target.value })}
              />
              {fieldErrors.incidentDate && (
                <p id="err-rep-date" className="pce-error">
                  {fieldErrors.incidentDate}
                </p>
              )}
            </div>

            {form.reportType === 'missing_facility' && (
              <div className="pce-field pce-field--wide">
                <label className="pce-label" htmlFor="rep-area">
                  Ward / Gram Panchayat / Sector / Cantonment Area *
                </label>
                <input
                  id="rep-area"
                  className="pce-input"
                  value={form.areaOrWardNote}
                  aria-invalid={Boolean(fieldErrors.areaOrWardNote)}
                  aria-describedby={fieldErrors.areaOrWardNote ? 'err-rep-area' : undefined}
                  onChange={(e) => onUpdateForm({ areaOrWardNote: e.target.value })}
                  placeholder="Describe the public boundary or locality — no private addresses"
                />
                {fieldErrors.areaOrWardNote && (
                  <p id="err-rep-area" className="pce-error">
                    {fieldErrors.areaOrWardNote}
                  </p>
                )}
              </div>
            )}
          </div>
        </fieldset>

        {form.reportType === 'unofficial_charge' && (
          <fieldset className="pce-fieldset">
            <legend>3. Charge Comparison (Informational Only)</legend>
            <div className="pce-filters" style={{ marginBottom: '0.5rem', background: 'transparent', border: 'none', padding: 0 }}>
              <div className="pce-field">
                <label className="pce-label" htmlFor="rep-demanded">
                  Amount Demanded (INR) *
                </label>
                <input
                  id="rep-demanded"
                  type="number"
                  min="0"
                  step="1"
                  className="pce-input"
                  value={form.amountDemandedInr}
                  aria-invalid={Boolean(fieldErrors.amountDemandedInr)}
                  aria-describedby={fieldErrors.amountDemandedInr ? 'err-rep-demanded' : undefined}
                  onChange={(e) => onUpdateForm({ amountDemandedInr: e.target.value })}
                />
                {fieldErrors.amountDemandedInr && (
                  <p id="err-rep-demanded" className="pce-error">
                    {fieldErrors.amountDemandedInr}
                  </p>
                )}
              </div>

              <div className="pce-field">
                <label className="pce-label" htmlFor="rep-published">
                  Published Approved Fee (INR, optional)
                </label>
                <input
                  id="rep-published"
                  type="number"
                  min="0"
                  step="1"
                  className="pce-input"
                  value={form.amountPublishedInr}
                  aria-invalid={Boolean(fieldErrors.amountPublishedInr)}
                  aria-describedby={fieldErrors.amountPublishedInr ? 'err-rep-published' : undefined}
                  onChange={(e) => onUpdateForm({ amountPublishedInr: e.target.value })}
                  placeholder="Leave blank if unpublished"
                />
                {fieldErrors.amountPublishedInr && (
                  <p id="err-rep-published" className="pce-error">
                    {fieldErrors.amountPublishedInr}
                  </p>
                )}
              </div>
            </div>
            {liveFeeCheck && liveFeeCheck.status !== 'insufficient_input' && (
              <p className="pce-banner" style={{ margin: 0 }} role="status">
                <strong>Fee Comparison:</strong> {liveFeeCheck.note}
              </p>
            )}
          </fieldset>
        )}

        {form.reportType === 'maintenance_failure' && (
          <fieldset className="pce-fieldset">
            <legend>3. Select Observed Maintenance / Accessibility Failures *</legend>
            {fieldErrors.maintenanceIssues && (
              <p className="pce-error" style={{ marginBottom: '0.45rem' }}>
                {fieldErrors.maintenanceIssues}
              </p>
            )}
            <div className="pce-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.35rem' }}>
              {MAINTENANCE_FAILURE_OPTIONS.map((opt) => (
                <label key={opt.id} className="pce-checkbox-row">
                  <input
                    type="checkbox"
                    className="pce-checkbox"
                    checked={(form.maintenanceIssues || []).includes(opt.id)}
                    onChange={() => toggleMaintenanceIssue(opt.id)}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <fieldset className="pce-fieldset">
          <legend>4. Issue Summary & Optional Masked Reference</legend>
          <div className="pce-field" style={{ marginBottom: '0.85rem' }}>
            <label className="pce-label" htmlFor="rep-summary">
              Objective Description (min 15 characters) *
            </label>
            <textarea
              id="rep-summary"
              className="pce-textarea"
              value={form.issueSummary}
              aria-invalid={Boolean(fieldErrors.issueSummary)}
              aria-describedby={fieldErrors.issueSummary ? 'err-rep-summary' : 'hint-rep-summary'}
              onChange={(e) => onUpdateForm({ issueSummary: e.target.value })}
              placeholder="State what was missing, overcharged, or broken — without personal names, phone numbers, or Aadhaar numbers."
            />
            <p id="hint-rep-summary" className="pce-hint">
              Automatic redaction runs before previewing, exporting, or saving locally.
            </p>
            {fieldErrors.issueSummary && (
              <p id="err-rep-summary" className="pce-error">
                {fieldErrors.issueSummary}
              </p>
            )}
          </div>

          <div className="pce-field">
            <label className="pce-label" htmlFor="rep-ref">
              Optional Local Reference Marker (Receipt / Slip / Ticket — masked automatically)
            </label>
            <input
              id="rep-ref"
              className="pce-input"
              value={form.optionalReferenceId}
              aria-describedby="hint-rep-ref"
              onChange={(e) => onUpdateForm({ optionalReferenceId: e.target.value })}
              placeholder="Will be masked (e.g., ••••42) — raw IDs are never stored"
            />
            <p id="hint-rep-ref" className="pce-hint">
              Never enter Aadhaar, PAN, email, phone, or UPI here. Those are completely scrubbed.
            </p>
          </div>
        </fieldset>

        <fieldset className="pce-fieldset">
          <legend>5. Verification Checklist Before You File Externally</legend>
          {template.items.map((item) => (
            <label key={item.id} className="pce-checkbox-row">
              <input
                type="checkbox"
                className="pce-checkbox"
                checked={(form.checkedChecklistIds || []).includes(item.id)}
                onChange={() => toggleChecklistItem(item.id)}
              />
              <span>{item.label}</span>
            </label>
          ))}
          <div style={{ marginTop: '0.6rem' }}>
            <strong style={{ fontSize: '0.9rem' }}>Evidence to keep offline (no upload here):</strong>
            <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.25rem' }}>
              {template.evidenceToKeepLocally.map((ev) => (
                <li key={ev} className="pce-hint" style={{ marginBottom: '0.2rem' }}>
                  {ev}
                </li>
              ))}
            </ul>
          </div>
        </fieldset>

        <div className="pce-banner" style={{ marginBottom: '1rem' }}>
          <label className="pce-checkbox-row" style={{ padding: 0 }}>
            <input
              type="checkbox"
              className="pce-checkbox"
              checked={consentGranted}
              onChange={(e) => onToggleConsent(e.target.checked)}
            />
            <span>
              <strong>Optional local save consent:</strong> Save redacted, unsent checklist drafts in
              my browser&apos;s local storage so I can revisit them later. Unchecking deletes saved
              drafts immediately.
            </span>
          </label>
        </div>

        <div className="pce-btn-group">
          <button type="submit" className="pce-btn">
            Generate Redacted Unsent Draft
          </button>
          {savedDrafts.length > 0 && (
            <button
              type="button"
              className="pce-btn pce-btn--danger"
              onClick={onClearAllDrafts}
            >
              Delete All Saved Drafts ({savedDrafts.length})
            </button>
          )}
        </div>
      </form>

      {activeDraft && (
        <section className="pce-draft-preview" aria-live="polite" aria-label="Generated unsent draft">
          <h3 style={{ marginTop: 0 }}>
            Unsent Local Draft Ready ({activeDraft.completedCount}/{activeDraft.totalChecklistCount}{' '}
            checklist items confirmed)
          </h3>
          {activeDraft.wasRedacted && (
            <p className="pce-banner pce-banner--privacy" style={{ marginBottom: '0.75rem' }}>
              <strong>Privacy Redaction Applied:</strong> Sensitive data or reference identifiers
              were automatically masked/redacted
              {activeDraft.redactionFindings.length > 0
                ? ` (${activeDraft.redactionFindings.join(', ')})`
                : ''}
              .
            </p>
          )}
          <div className="pce-btn-group pce-no-print" style={{ marginBottom: '0.75rem' }}>
            <button type="button" className="pce-btn pce-btn--secondary" onClick={handleCopyDraft}>
              Copy Draft Text
            </button>
            <button type="button" className="pce-btn pce-btn--secondary" onClick={handleDownloadDraft}>
              Download .txt Draft
            </button>
            <button type="button" className="pce-btn pce-btn--secondary" onClick={() => window.print()}>
              Print Checklist
            </button>
          </div>
          {copyFeedback && (
            <p className="pce-hint" role="status" style={{ marginBottom: '0.5rem' }}>
              {copyFeedback}
            </p>
          )}
          <pre className="pce-pre">{formatDraftAsText(activeDraft)}</pre>
        </section>
      )}

      {savedDrafts.length > 0 && (
        <section style={{ marginTop: '1.5rem' }} aria-label="Saved local drafts">
          <h3>Saved Redacted Unsent Drafts ({savedDrafts.length})</h3>
          <div className="pce-grid">
            {savedDrafts.map((draft) => (
              <article key={draft.draftId} className="pce-card">
                <div>
                  <span className="pce-badge">UNSENT LOCAL DRAFT</span>
                  <h4 style={{ margin: '0.4rem 0 0.2rem' }}>{draft.facilityName}</h4>
                  <p className="pce-hint">
                    {draft.reportTitle} | {draft.state} / {draft.district} | Observed:{' '}
                    {draft.incidentDate}
                  </p>
                  {draft.maskedReference && (
                    <p className="pce-hint">Masked ref: {draft.maskedReference}</p>
                  )}
                </div>
                <p style={{ margin: 0, fontSize: '0.9rem' }}>{draft.issueSummary}</p>
                <div className="pce-no-print">
                  <button
                    type="button"
                    className="pce-btn pce-btn--danger"
                    onClick={() => onDeleteDraft(draft.draftId)}
                  >
                    Remove Draft
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/**
 * Source health, verification dates, stale/conflicting/unavailable audit panel.
 */
export function SourcesHealthPanel({ audit, referenceDate }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const filteredSources =
    statusFilter === 'all'
      ? audit.sources
      : audit.sources.filter((src) => src.freshness.status === statusFilter);

  return (
    <div className="pce-panel">
      <div className="pce-section-head">
        <h2>Official Sources & Verification Health Audit</h2>
        <p>
          Every rule, portal link, and grievance reference is dated against reference date{' '}
          <strong>{referenceDate}</strong>. Sources older than{' '}
          <strong>{EXPLORER_META.staleAfterDays} days</strong> are automatically flagged{' '}
          <code>[STALE]</code>. Unavailable or conflicting endpoints are surfaced openly — never
          masked as verified.
        </p>
      </div>

      <div className="pce-stats">
        <div className="pce-stat-card">
          <span className="pce-stat-num">{audit.counts.total}</span>
          <span className="pce-stat-label">Total official sources</span>
        </div>
        <div className="pce-stat-card">
          <span className="pce-stat-num">{audit.counts.verified}</span>
          <span className="pce-stat-label">Verified portals</span>
        </div>
        <div className="pce-stat-card">
          <span className="pce-stat-num">{audit.counts.stale}</span>
          <span className="pce-stat-label">Stale (&gt;180 days)</span>
        </div>
        <div className="pce-stat-card">
          <span className="pce-stat-num">{audit.counts.conflicting}</span>
          <span className="pce-stat-label">Conflicting notices</span>
        </div>
        <div className="pce-stat-card">
          <span className="pce-stat-num">{audit.counts.unavailable}</span>
          <span className="pce-stat-label">Unavailable</span>
        </div>
        <div className="pce-stat-card">
          <span className="pce-stat-num">{audit.counts.incomplete}</span>
          <span className="pce-stat-label">Incomplete coverage</span>
        </div>
      </div>

      <div className="pce-filters" style={{ gridTemplateColumns: 'minmax(220px, 320px)' }}>
        <div className="pce-field">
          <label className="pce-label" htmlFor="src-health-filter">
            Filter sources by health status
          </label>
          <select
            id="src-health-filter"
            className="pce-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses ({audit.counts.total})</option>
            <option value="verified">Verified ({audit.counts.verified})</option>
            <option value="stale">Stale ({audit.counts.stale})</option>
            <option value="conflicting">Conflicting ({audit.counts.conflicting})</option>
            <option value="unavailable">Unavailable ({audit.counts.unavailable})</option>
            <option value="incomplete">Incomplete ({audit.counts.incomplete})</option>
          </select>
        </div>
      </div>

      <div className="pce-table-wrap">
        <table className="pce-table" aria-label="Official government sources and verification dates">
          <thead>
            <tr>
              <th scope="col">Status</th>
              <th scope="col">Source & Agency</th>
              <th scope="col">Jurisdiction</th>
              <th scope="col">Version / Effective</th>
              <th scope="col">Last Verified</th>
              <th scope="col">Official URL</th>
              <th scope="col">Notes</th>
            </tr>
          </thead>
          <tbody>
            {filteredSources.map((src) => {
              const href = safeHttpUrl(src.sourceUrl);
              return (
                <tr key={src.id}>
                  <td>
                    <StatusBadge freshness={src.freshness} />
                  </td>
                  <td>
                    <strong>{src.title}</strong>
                    <div className="pce-hint">{src.agency}</div>
                  </td>
                  <td>{src.jurisdiction}</td>
                  <td>
                    {src.ruleVersion}
                    {src.effectiveFrom && <div className="pce-hint">From: {src.effectiveFrom}</div>}
                  </td>
                  <td>
                    {src.lastVerifiedDate}
                    {src.freshness.ageDays !== null && (
                      <div className="pce-hint">{src.freshness.ageDays} days ago</div>
                    )}
                  </td>
                  <td>
                    {href ? (
                      <a className="pce-link" href={href} target="_blank" rel="noopener noreferrer">
                        {href}
                      </a>
                    ) : (
                      '[UNVERIFIED URL]'
                    )}
                  </td>
                  <td>
                    {src.unavailableReason ? <strong>{src.unavailableReason} </strong> : null}
                    {src.note}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/**
 * Plain-language civic glossary panel.
 */
export function GlossaryPanel() {
  return (
    <div className="pce-panel">
      <div className="pce-section-head">
        <h2>Plain-Language Glossary</h2>
        <p>
          Key terms used in municipal and authorized cremation and burial ground notices across
          India.
        </p>
      </div>
      <dl className="pce-glossary-list">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="pce-glossary-card">
            <dt>{item.term}</dt>
            <dd>{item.definition}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
