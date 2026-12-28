/**
 * @file AuthorityAndStepsGuide.jsx
 * @description State-aware authority routing ladder, official workflow steps &
 * documents checklist, and privacy-safe local non-submitting disclosure note
 * draft builder for the Solid Waste Plant & Legacy Waste Monitor (#6477).
 */

import { useMemo, useState } from 'react';
import {
  DEFAULT_AS_OF_DATE,
  OFFICIAL_WORKFLOW_STEPS,
  REPORTING_PERIODS,
  STATE_OPTIONS,
} from './catalog.js';
import { buildRedactedDraftSummary, getAuthorityRouting } from './engine.js';
import { containsSensitiveReference, safeHttpUrl } from './privacy.js';
import { validateRequestDraft } from './schema.js';
import { clearDraft, createEmptyDraft, loadDraft, saveDraft } from './storage.js';

const ISSUE_TYPES = [
  { id: 'missing_disclosure', label: 'Missing quarterly or annual Form IV report' },
  { id: 'inconsistent_mass_balance', label: 'Capacity / mass-balance mismatch' },
  { id: 'stale_legacy_milestone', label: 'Outdated legacy waste remediation milestone' },
  { id: 'inspection_followup', label: 'Missing inspection corrective action follow-up' },
  { id: 'unavailable_source', label: 'Broken or unavailable official portal link' },
];

export default function AuthorityAndStepsGuide({
  copy,
  asOfDate = DEFAULT_AS_OF_DATE,
  initialDraftState = null,
}) {
  const [draft, setDraft] = useState(() =>
    initialDraftState ? { ...createEmptyDraft(), ...initialDraftState } : loadDraft(),
  );
  const [errors, setErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState('');
  const [redactedNotice, setRedactedNotice] = useState(false);

  const selectedStateMeta = useMemo(
    () => STATE_OPTIONS.find((s) => s.name === draft.state) || STATE_OPTIONS[0],
    [draft.state],
  );

  const routingLadder = useMemo(() => getAuthorityRouting(draft.state), [draft.state]);

  const previewSummary = useMemo(
    () => buildRedactedDraftSummary(draft, asOfDate),
    [draft, asOfDate],
  );

  const updateField = (field, value) => {
    setStatusMessage('');
    setDraft((prev) => {
      if (field === 'state') {
        const nextMeta = STATE_OPTIONS.find((s) => s.name === value);
        return {
          ...prev,
          state: value,
          district: nextMeta?.districts?.[0] || '',
        };
      }
      return { ...prev, [field]: value };
    });
  };

  const handleSave = (event) => {
    event.preventDefault();
    const validation = validateRequestDraft(draft);
    setErrors(validation.errors);
    if (!validation.valid) {
      setStatusMessage('Please fix the highlighted fields before saving your local note.');
      return;
    }
    const sensitiveDetected =
      containsSensitiveReference(draft.summary) || containsSensitiveReference(draft.facilityLabel);
    const result = saveDraft(draft);
    setDraft(result.draft);
    setRedactedNotice(sensitiveDetected);
    setStatusMessage(
      result.mode === 'localStorage'
        ? 'Draft saved locally in your browser (not submitted to any authority).'
        : 'Draft saved in temporary session memory (browser storage unavailable).',
    );
  };

  const handleClear = () => {
    clearDraft();
    setDraft(createEmptyDraft());
    setErrors({});
    setRedactedNotice(false);
    setStatusMessage('Local draft cleared.');
  };

  return (
    <div className="swm-stack">
      <section className="swm-card" aria-labelledby="swm-routing-heading">
        <h2 id="swm-routing-heading" className="swm-section-title">
          Authority Escalation Ladder ({draft.state})
        </h2>
        <p className="swm-muted">
          Select a state below or in the draft builder to confirm the primary Urban Local Body (ULB), State Pollution Control Board (SPCB/PCC), and national oversight portal.
        </p>

        <div className="swm-field swm-field--inline">
          <label htmlFor="swm-routing-state">Jurisdiction state</label>
          <select
            id="swm-routing-state"
            value={draft.state}
            onChange={(e) => updateField('state', e.target.value)}
          >
            {STATE_OPTIONS.map((s) => (
              <option key={s.name} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <ol className="swm-routing-grid">
          {routingLadder.map((step) => {
            const primaryHref = safeHttpUrl(step.url);
            const secondaryHref = safeHttpUrl(step.secondaryUrl);
            return (
              <li key={step.level} className="swm-routing-card">
                <span className="swm-badge swm-badge--neutral">{step.level}</span>
                <h3>{step.authority}</h3>
                <p>{step.purpose}</p>
                <div className="swm-link-row">
                  {primaryHref && (
                    <a
                      href={primaryHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="swm-link"
                    >
                      Open official portal ↗
                    </a>
                  )}
                  {secondaryHref && (
                    <a
                      href={secondaryHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="swm-link"
                    >
                      Alternate / escalation portal ↗
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="swm-card" aria-labelledby="swm-steps-heading">
        <h2 id="swm-steps-heading" className="swm-section-title">
          Required Steps &amp; Documents Checklist
        </h2>
        <ol className="swm-steps-list">
          {OFFICIAL_WORKFLOW_STEPS.map((step) => {
            const href = safeHttpUrl(step.sourceUrl);
            return (
              <li key={step.id} className="swm-step-item">
                <div className="swm-step-number" aria-hidden="true">
                  {step.stepNumber}
                </div>
                <div className="swm-step-body">
                  <h3>{step.title}</h3>
                  <p>{step.plainLanguage}</p>
                  <ul className="swm-doc-list">
                    {step.documentsToCheck.map((doc) => (
                      <li key={doc}>{doc}</li>
                    ))}
                  </ul>
                  {href && (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="swm-link">
                      Source: {step.sourceLabel} ↗
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="swm-card" aria-labelledby="swm-draft-heading">
        <h2 id="swm-draft-heading" className="swm-section-title">
          {copy.draftHeading}
        </h2>
        <p className="swm-muted">{copy.draftSub}</p>

        <form className="swm-form" onSubmit={handleSave} noValidate>
          <div className="swm-form-grid">
            <div className="swm-field">
              <label htmlFor="swm-draft-state">State</label>
              <select
                id="swm-draft-state"
                value={draft.state}
                onChange={(e) => updateField('state', e.target.value)}
                aria-invalid={Boolean(errors.state)}
              >
                {STATE_OPTIONS.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
              {errors.state && (
                <p className="swm-field-error" role="alert">
                  {errors.state}
                </p>
              )}
            </div>

            <div className="swm-field">
              <label htmlFor="swm-draft-district">District</label>
              <select
                id="swm-draft-district"
                value={draft.district}
                onChange={(e) => updateField('district', e.target.value)}
                aria-invalid={Boolean(errors.district)}
              >
                {(selectedStateMeta?.districts || []).map((dist) => (
                  <option key={dist} value={dist}>
                    {dist}
                  </option>
                ))}
              </select>
              {errors.district && (
                <p className="swm-field-error" role="alert">
                  {errors.district}
                </p>
              )}
            </div>

            <div className="swm-field">
              <label htmlFor="swm-draft-facility">Facility / dumpsite label</label>
              <input
                id="swm-draft-facility"
                type="text"
                value={draft.facilityLabel}
                onChange={(e) => updateField('facilityLabel', e.target.value)}
                placeholder="e.g., Sector A Processing Plant"
                aria-invalid={Boolean(errors.facilityLabel)}
              />
              {errors.facilityLabel && (
                <p className="swm-field-error" role="alert">
                  {errors.facilityLabel}
                </p>
              )}
            </div>

            <div className="swm-field">
              <label htmlFor="swm-draft-period">Reporting period</label>
              <select
                id="swm-draft-period"
                value={draft.reportingPeriod}
                onChange={(e) => updateField('reportingPeriod', e.target.value)}
                aria-invalid={Boolean(errors.reportingPeriod)}
              >
                {REPORTING_PERIODS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              {errors.reportingPeriod && (
                <p className="swm-field-error" role="alert">
                  {errors.reportingPeriod}
                </p>
              )}
            </div>

            <div className="swm-field">
              <label htmlFor="swm-draft-issue">Issue category</label>
              <select
                id="swm-draft-issue"
                value={draft.issueType}
                onChange={(e) => updateField('issueType', e.target.value)}
              >
                {ISSUE_TYPES.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="swm-field">
              <label htmlFor="swm-draft-url">Official portal URL (optional)</label>
              <input
                id="swm-draft-url"
                type="url"
                value={draft.officialReferenceUrl}
                onChange={(e) => updateField('officialReferenceUrl', e.target.value)}
                placeholder="https://cpcb.gov.in/"
                aria-invalid={Boolean(errors.officialReferenceUrl)}
              />
              {errors.officialReferenceUrl && (
                <p className="swm-field-error" role="alert">
                  {errors.officialReferenceUrl}
                </p>
              )}
            </div>
          </div>

          <div className="swm-field">
            <label htmlFor="swm-draft-summary">
              Observation or disclosure request note (auto-redacted before save)
            </label>
            <textarea
              id="swm-draft-summary"
              rows={4}
              value={draft.summary}
              onChange={(e) => updateField('summary', e.target.value)}
              placeholder="Note which figure, reporting period, or inspection follow-up needs clarification. Avoid personal contact details."
              aria-invalid={Boolean(errors.summary)}
            />
            {errors.summary && (
              <p className="swm-field-error" role="alert">
                {errors.summary}
              </p>
            )}
          </div>

          <div className="swm-toolbar">
            <button type="submit" className="swm-btn swm-btn--primary">
              Save Local Draft (Not Submitted)
            </button>
            <button type="button" className="swm-btn" onClick={handleClear}>
              Clear Draft
            </button>
          </div>

          {statusMessage && (
            <p className="swm-status-note" role="status" aria-live="polite">
              {statusMessage}
            </p>
          )}

          {redactedNotice && (
            <p className="swm-banner swm-banner--warning" role="status" aria-live="polite">
              Sensitive details or reference IDs (phone, email, Aadhaar/PAN, OTP, vehicle plate, GPS, bank/UPI, or tracking ID) were detected and automatically redacted before saving.
            </p>
          )}
        </form>

        <div className="swm-preview-box">
          <h3>Redacted Printable Preview</h3>
          <pre>{previewSummary}</pre>
        </div>
      </section>
    </div>
  );
}
