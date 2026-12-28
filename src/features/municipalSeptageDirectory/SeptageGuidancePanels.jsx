/**
 * @file SeptageGuidancePanels.jsx
 * @description Interactive sub-panels for Authority & Disposal Procedures,
 * Disposal Receipt Verification, and Operator Reporting / Municipal Escalation (#6476).
 */

import { useMemo, useState } from 'react';
import {
  DEFAULT_AS_OF_DATE,
  DEPARTMENT_VARIATIONS,
  DISPOSAL_PROCEDURE_STEPS,
  ESCALATION_LADDER,
  RECEIPT_RED_FLAGS,
  RECEIPT_VERIFICATION_CHECKS,
  REPORT_ISSUE_CATEGORIES,
  STATE_OPTIONS,
  WASTE_CATEGORIES,
} from './catalog.js';
import {
  buildEscalationSummary,
  evaluateReceiptChecklist,
  evaluateSourceFreshness,
  routeAuthority,
} from './engine.js';
import { safeHttpUrl } from './privacy.js';
import { validateEscalationDraft } from './schema.js';
import { clearLocalDraft, loadLocalDraft, saveLocalDraft } from './storage.js';

const CONCERN_OPTIONS = [
  { id: 'operator_check', label: 'Verify an operator or assigned treatment plant' },
  { id: 'missing_receipt', label: 'Follow up on a missing or suspicious disposal receipt' },
  { id: 'unsafe_dumping', label: 'Report suspected untreated dumping in drains/waterbodies' },
  { id: 'industrial_mixing', label: 'Report suspected industrial / oil-grease waste mixing' },
  { id: 'manual_entry', label: 'Escalate manual tank entry / worker safety concern' },
  { id: 'inter_ulb_cluster', label: 'Check inter-ULB / cluster co-treatment mapping' },
];

export function AuthorityAndProceduresPanel({ asOfDate = DEFAULT_AS_OF_DATE }) {
  const [state, setState] = useState('All India');
  const [areaType, setAreaType] = useState('municipal');
  const [concern, setConcern] = useState('operator_check');

  const routed = useMemo(
    () => routeAuthority({ state, areaType, concern }),
    [state, areaType, concern]
  );

  return (
    <div className="msd-stack">
      <section className="msd-card" aria-labelledby="msd-authority-finder-title">
        <h2 id="msd-authority-finder-title">Identify the right authority &amp; department</h2>
        <p className="msd-muted">
          Sanitation responsibility varies across municipal wards, inter-ULB clusters, and rural panchayats.
          Use the selectors below to find the primary authority and official source links.
        </p>

        <div className="msd-form-grid">
          <div className="msd-field">
            <label htmlFor="msd-auth-state">State / UT</label>
            <select id="msd-auth-state" value={state} onChange={(e) => setState(e.target.value)}>
              {STATE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </div>
          <div className="msd-field">
            <label htmlFor="msd-auth-area">Property location type</label>
            <select id="msd-auth-area" value={areaType} onChange={(e) => setAreaType(e.target.value)}>
              <option value="municipal">Municipal Corporation / Council / Nagar Panchayat</option>
              <option value="rural">Gram Panchayat / Rural / Peri-Urban area</option>
            </select>
          </div>
          <div className="msd-field msd-field--full">
            <label htmlFor="msd-auth-concern">What do you need help with?</label>
            <select id="msd-auth-concern" value={concern} onChange={(e) => setConcern(e.target.value)}>
              {CONCERN_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="msd-highlight" role="status" aria-live="polite">
          <p className="msd-kicker">Recommended primary contact</p>
          <h3>{routed.primaryDepartment.label}</h3>
          <p>{routed.primaryDepartment.role}</p>
          <p className="msd-muted"><strong>When to contact:</strong> {routed.primaryDepartment.whenToContact}</p>
          <p className="msd-muted">{routed.stateNote}</p>
        </div>

        <div className="msd-source-list">
          <h3>Applicable official references</h3>
          <ul>
            {routed.matchingSources.map((src) => {
              const safeUrl = safeHttpUrl(src.url);
              const freshness = evaluateSourceFreshness(src.lastVerifiedAt, asOfDate);
              return (
                <li key={src.id} className="msd-source-item">
                  <div>
                    <strong>{src.title}</strong>
                    <p className="msd-muted">
                      {src.authority} · Jurisdiction: {src.jurisdiction} · Last verified:{' '}
                      {src.lastVerifiedAt || 'Unavailable'} ({freshness.label})
                    </p>
                  </div>
                  {safeUrl && (
                    <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="msd-link">
                      Open official site ↗
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="msd-card" aria-labelledby="msd-procedures-title">
        <h2 id="msd-procedures-title">Documented septage disposal procedure (6 steps)</h2>
        <ol className="msd-steps">
          {DISPOSAL_PROCEDURE_STEPS.map((item) => (
            <li key={item.step} className="msd-step">
              <span className="msd-step-num" aria-hidden="true">{item.step}</span>
              <div>
                <h3>{item.title}</h3>
                <p>{item.detail}</p>
                <p className="msd-muted">
                  <strong>Lead actor:</strong> {item.actor} · <strong>Document / proof:</strong> {item.document}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="msd-card" aria-labelledby="msd-waste-categories-title">
        <h2 id="msd-waste-categories-title">Accepted vs. prohibited waste categories</h2>
        <div className="msd-grid-2">
          {WASTE_CATEGORIES.map((item) => {
            const cls =
              item.acceptance === 'prohibited'
                ? 'msd-badge msd-badge--danger'
                : item.acceptance === 'conditional'
                  ? 'msd-badge msd-badge--warning'
                  : 'msd-badge msd-badge--verified';
            const label =
              item.acceptance === 'prohibited'
                ? '✕ Prohibited'
                : item.acceptance === 'conditional'
                  ? '! Conditional'
                  : '✓ Typically Accepted';
            return (
              <article key={item.id} className="msd-subcard">
                <span className={cls}>{label}</span>
                <h3>{item.label}</h3>
                <p className="msd-muted">{item.guidance}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="msd-card" aria-labelledby="msd-dept-table-title">
        <h2 id="msd-dept-table-title">State, district &amp; department roles</h2>
        <div className="msd-grid-2">
          {DEPARTMENT_VARIATIONS.map((dept) => (
            <article key={dept.id} className="msd-subcard">
              <span className="msd-badge msd-badge--neutral">{dept.tier.toUpperCase()}</span>
              <h3>{dept.label}</h3>
              <p className="msd-muted">{dept.role}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ReceiptVerificationPanel() {
  const [checkedIds, setCheckedIds] = useState([]);
  const [redFlags, setRedFlags] = useState([]);

  const result = useMemo(
    () => evaluateReceiptChecklist(checkedIds, redFlags.length),
    [checkedIds, redFlags.length]
  );

  function toggleCheck(id) {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleFlag(flag) {
    setRedFlags((prev) =>
      prev.includes(flag) ? prev.filter((item) => item !== flag) : [...prev, flag]
    );
  }

  function resetAll() {
    setCheckedIds([]);
    setRedFlags([]);
  }

  const statusBadgeClass =
    result.status === 'escalate'
      ? 'msd-badge msd-badge--danger'
      : result.status === 'ready_to_cross_check'
        ? 'msd-badge msd-badge--verified'
        : 'msd-badge msd-badge--warning';

  const statusLabel =
    result.status === 'escalate'
      ? '⚠ Red Flag — Verify with ULB'
      : result.status === 'ready_to_cross_check'
        ? '✓ Checklist Complete (Not Official Verification)'
        : result.status === 'missing_fields'
          ? '! Missing Required Disposal Proof'
          : '○ Incomplete Checklist';

  return (
    <div className="msd-stack">
      <section className="msd-card" aria-labelledby="msd-receipt-title">
        <div className="msd-row-between">
          <div>
            <h2 id="msd-receipt-title">Disposal receipt self-check guide</h2>
            <p className="msd-muted">
              A tanker contractor&apos;s payment bill only shows pumping occurred. Verify that a separate
              treatment-plant acceptance receipt or portal log accounts for where the waste went.
            </p>
          </div>
          <button type="button" className="msd-btn msd-btn--secondary" onClick={resetAll}>
            Reset checklist
          </button>
        </div>

        <div className="msd-progress-wrap" aria-label="Receipt checklist progress">
          <div className="msd-progress-bar">
            <span style={{ width: `${result.percent}%` }} />
          </div>
          <p className="msd-muted">
            {result.totalChecked}/{result.total} items checked ({result.requiredPassed}/{result.requiredTotal} required)
          </p>
        </div>

        <ul className="msd-checklist">
          {RECEIPT_VERIFICATION_CHECKS.map((item) => (
            <li key={item.id}>
              <label className="msd-check-label">
                <input
                  type="checkbox"
                  checked={checkedIds.includes(item.id)}
                  onChange={() => toggleCheck(item.id)}
                />
                <span>
                  <strong>
                    {item.label}{' '}
                    {item.required && <em className="msd-req">(Required)</em>}
                  </strong>
                  <span className="msd-muted msd-block">{item.note}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>

        <div className="msd-highlight" role="status" aria-live="polite">
          <span className={statusBadgeClass}>{statusLabel}</span>
          <p>{result.summary}</p>
          {result.missingRequired.length > 0 && result.totalChecked > 0 && (
            <ul className="msd-compact-list">
              {result.missingRequired.map((item) => (
                <li key={item.id}>Still missing: {item.label}</li>
              ))}
            </ul>
          )}
          <p className="msd-muted">
            <strong>Scope limit:</strong> This checklist does not scan, upload, or cryptographically verify a receipt against government records.
          </p>
        </div>
      </section>

      <section className="msd-card" aria-labelledby="msd-red-flags-title">
        <h2 id="msd-red-flags-title">Common receipt &amp; disposal red flags</h2>
        <p className="msd-muted">
          Mark any warning signs you noticed. If even one applies, ask the municipal sanitation engineer to confirm the trip in the receiving plant log.
        </p>
        <ul className="msd-checklist">
          {RECEIPT_RED_FLAGS.map((flag) => (
            <li key={flag}>
              <label className="msd-check-label">
                <input
                  type="checkbox"
                  checked={redFlags.includes(flag)}
                  onChange={() => toggleFlag(flag)}
                />
                <span>{flag}</span>
              </label>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

const EMPTY_DRAFT = {
  issueCategory: 'suspected_unsafe_dumping',
  state: 'Maharashtra',
  locality: '',
  observedDate: DEFAULT_AS_OF_DATE,
  operatorLabel: '',
  maskedReference: '',
  referenceUrl: '',
  summary: '',
};

export function OperatorEscalationPanel() {
  const [draft, setDraft] = useState(() => {
    const saved = loadLocalDraft('escalation');
    return saved?.draft ? { ...EMPTY_DRAFT, ...saved.draft } : EMPTY_DRAFT;
  });
  const [feedback, setFeedback] = useState('');
  const [errors, setErrors] = useState({});
  const [privacyWarnings, setPrivacyWarnings] = useState([]);
  const [copyStatus, setCopyStatus] = useState('');

  const liveValidation = useMemo(() => validateEscalationDraft(draft), [draft]);
  const generatedText = useMemo(() => buildEscalationSummary(draft), [draft]);

  function updateField(key, value) {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setFeedback('');
    setCopyStatus('');
  }

  function handleSave(event) {
    event.preventDefault();
    const result = validateEscalationDraft(draft);
    setErrors(result.fieldErrors);
    setPrivacyWarnings(result.privacyWarnings);
    if (!result.valid) {
      setFeedback('Please fix the highlighted fields before saving your local draft.');
      return;
    }
    const saved = saveLocalDraft(draft, 'escalation');
    setDraft({ ...EMPTY_DRAFT, ...saved.payload.draft });
    const redactedNote =
      saved.redactedFields.length > 0
        ? ` Sensitive details were masked in: ${saved.redactedFields.join(', ')}.`
        : '';
    setFeedback(
      `Saved locally only (${saved.storageMode}). Nothing was submitted to any authority.${redactedNote}`
    );
  }

  function handleClear() {
    clearLocalDraft('escalation');
    setDraft(EMPTY_DRAFT);
    setErrors({});
    setPrivacyWarnings([]);
    setCopyStatus('');
    setFeedback('Local draft cleared from this browser.');
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(generatedText);
      setCopyStatus('Redacted draft copied to clipboard.');
    } catch {
      setCopyStatus('Clipboard unavailable. Select and copy the preview text manually.');
    }
  }

  function handlePrint() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  return (
    <div className="msd-stack">
      <section className="msd-card" aria-labelledby="msd-report-title">
        <h2 id="msd-report-title">Operator report &amp; unsafe dumping escalation draft</h2>
        <p className="msd-muted">
          Prepare a privacy-safe factual note to paste into your municipality, SPCB/PCC, or CPGRAMS portal.
          File uploads are disabled, and sensitive IDs, phone numbers, emails, bank/UPI details, credentials,
          coordinates, and raw reference tokens are automatically redacted on save and export.
        </p>

        <form onSubmit={handleSave} noValidate className="msd-form">
          <div className="msd-form-grid">
            <div className="msd-field msd-field--full">
              <label htmlFor="msd-issue-category">Issue category</label>
              <select
                id="msd-issue-category"
                value={draft.issueCategory}
                onChange={(e) => updateField('issueCategory', e.target.value)}
                aria-invalid={Boolean(errors.issueCategory)}
              >
                {REPORT_ISSUE_CATEGORIES.map((item) => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
              {errors.issueCategory && <p className="msd-error" role="alert">{errors.issueCategory}</p>}
            </div>

            <div className="msd-field">
              <label htmlFor="msd-draft-state">State / UT</label>
              <select
                id="msd-draft-state"
                value={draft.state}
                onChange={(e) => updateField('state', e.target.value)}
                aria-invalid={Boolean(errors.state)}
              >
                {STATE_OPTIONS.filter((opt) => opt !== 'All India').map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
              {errors.state && <p className="msd-error" role="alert">{errors.state}</p>}
            </div>

            <div className="msd-field">
              <label htmlFor="msd-draft-date">Observed / service date</label>
              <input
                id="msd-draft-date"
                type="date"
                value={draft.observedDate}
                onChange={(e) => updateField('observedDate', e.target.value)}
                aria-invalid={Boolean(errors.observedDate)}
              />
              {errors.observedDate && <p className="msd-error" role="alert">{errors.observedDate}</p>}
            </div>

            <div className="msd-field msd-field--full">
              <label htmlFor="msd-draft-locality">General ward, district, or public landmark</label>
              <input
                id="msd-draft-locality"
                type="text"
                maxLength={120}
                value={draft.locality}
                onChange={(e) => updateField('locality', e.target.value)}
                placeholder="e.g., Ward 7 storm drain culvert (no private house address)"
                aria-invalid={Boolean(errors.locality)}
              />
              {errors.locality && <p className="msd-error" role="alert">{errors.locality}</p>}
            </div>

            <div className="msd-field">
              <label htmlFor="msd-draft-operator">Operator / firm label (optional, no personal names)</label>
              <input
                id="msd-draft-operator"
                type="text"
                maxLength={100}
                value={draft.operatorLabel}
                onChange={(e) => updateField('operatorLabel', e.target.value)}
                placeholder="e.g., Unmarked tanker or flyer name"
                aria-invalid={Boolean(errors.operatorLabel)}
              />
              {errors.operatorLabel && <p className="msd-error" role="alert">{errors.operatorLabel}</p>}
            </div>

            <div className="msd-field">
              <label htmlFor="msd-draft-ref">Masked receipt / complaint note (optional)</label>
              <input
                id="msd-draft-ref"
                type="text"
                maxLength={80}
                value={draft.maskedReference}
                onChange={(e) => updateField('maskedReference', e.target.value)}
                placeholder="e.g., ending 42 (raw tokens are auto-masked)"
              />
            </div>

            <div className="msd-field msd-field--full">
              <label htmlFor="msd-draft-url">Public notice or listing URL (optional)</label>
              <input
                id="msd-draft-url"
                type="url"
                maxLength={200}
                value={draft.referenceUrl}
                onChange={(e) => updateField('referenceUrl', e.target.value)}
                placeholder="https://..."
                aria-invalid={Boolean(errors.referenceUrl)}
              />
              {errors.referenceUrl && <p className="msd-error" role="alert">{errors.referenceUrl}</p>}
            </div>

            <div className="msd-field msd-field--full">
              <label htmlFor="msd-draft-summary">Factual observation (minimum 15 characters)</label>
              <textarea
                id="msd-draft-summary"
                rows={4}
                maxLength={600}
                value={draft.summary}
                onChange={(e) => updateField('summary', e.target.value)}
                placeholder="Describe what happened without phone numbers, Aadhaar, OTPs, emails, or bank details."
                aria-invalid={Boolean(errors.summary)}
              />
              <span className="msd-muted">{draft.summary.length}/600 characters</span>
              {errors.summary && <p className="msd-error" role="alert">{errors.summary}</p>}
            </div>
          </div>

          {(privacyWarnings.length > 0 || liveValidation.privacyWarnings.length > 0) && (
            <div className="msd-alert msd-alert--warning" role="alert">
              <strong>Privacy check:</strong>
              <ul className="msd-compact-list">
                {Array.from(new Set([...privacyWarnings, ...liveValidation.privacyWarnings])).map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="msd-actions">
            <button type="submit" className="msd-btn msd-btn--primary">
              Save redacted draft locally
            </button>
            <button type="button" className="msd-btn msd-btn--secondary" onClick={handleCopy}>
              Copy redacted summary
            </button>
            <button type="button" className="msd-btn msd-btn--secondary" onClick={handlePrint}>
              Print summary
            </button>
            <button type="button" className="msd-btn msd-btn--ghost" onClick={handleClear}>
              Clear draft
            </button>
          </div>

          {feedback && <p className="msd-status-note" role="status" aria-live="polite">{feedback}</p>}
          {copyStatus && <p className="msd-status-note" role="status" aria-live="polite">{copyStatus}</p>}
        </form>

        <div className="msd-preview-wrap">
          <h3>Redacted follow-up preview (local only)</h3>
          <pre className="msd-preview">{generatedText}</pre>
        </div>
      </section>

      <section className="msd-card" aria-labelledby="msd-escalation-ladder-title">
        <h2 id="msd-escalation-ladder-title">Municipal escalation ladder</h2>
        <ol className="msd-steps">
          {ESCALATION_LADDER.map((step) => (
            <li key={step.level} className="msd-step">
              <span className="msd-step-num" aria-hidden="true">{step.level}</span>
              <div>
                <h3>{step.authority}</h3>
                <p>{step.action}</p>
                <p className="msd-muted"><strong>Helpful details to keep ready:</strong> {step.evidenceNeeded}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
