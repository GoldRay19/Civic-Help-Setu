/**
 * @file WorkflowPanels.jsx
 * @description Multi-step citizen exception preparation workflow with draft progress,
 * interrupted-session recovery, privacy redaction, validation, auditable local
 * event history, downloads (JSON/CSV/TXT), and print-friendly citizen view (#5801).
 */

import { useMemo, useState } from 'react';
import { SOURCE_DOCUMENTS, VERIFICATION_CHECKLIST } from './catalog.js';
import {
  exportExceptionsAsCsv,
  exportExceptionsAsJson,
  exportExceptionsAsText,
  getDistrictOptions,
  getMunicipalityOptions,
  getStateOptions,
  validateExceptionDraft,
} from './engine.js';
import { getSafeHttpsUrl } from './privacy.js';
import {
  ALLOWED_EXCEPTION_TRANSITIONS,
  CARD_CATEGORIES,
  COMMODITIES,
  DEFAULT_REFERENCE_DATE,
  EXCEPTION_CATEGORIES,
  WORKFLOW_STEPS,
} from './schema.js';

function formatLabel(value) {
  return String(value || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

export default function WorkflowPanels({
  language,
  copy,
  draft,
  savedExceptions = [],
  allRecords = [],
  sessionOnly,
  onToggleSessionOnly,
  onUpdateDraft,
  onSaveException,
  onTransitionStatus,
  onResetDraft,
  onPurgeAll,
  onTogglePrintPreview,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [statusMessage, setStatusMessage] = useState('');
  const [confirmPurge, setConfirmPurge] = useState(false);

  const stateOptions = useMemo(() => getStateOptions(), []);
  const districtOptions = useMemo(
    () => getDistrictOptions(draft.stateCode, allRecords),
    [draft.stateCode, allRecords],
  );
  const municipalityOptions = useMemo(
    () => getMunicipalityOptions(draft.stateCode, draft.district, allRecords),
    [draft.stateCode, draft.district, allRecords],
  );

  const scopedDocs = useMemo(
    () =>
      SOURCE_DOCUMENTS.filter(
        (d) => !draft.stateCode || d.stateCode === draft.stateCode || d.stateCode === 'CENTRAL',
      ),
    [draft.stateCode],
  );

  const validation = useMemo(
    () => validateExceptionDraft(draft, savedExceptions, SOURCE_DOCUMENTS, referenceDate),
    [draft, savedExceptions, referenceDate],
  );

  const stepIndex = Math.max(1, Math.min(WORKFLOW_STEPS.length, Number(draft.activeStep) || 1));
  const progressPct = Math.round((stepIndex / WORKFLOW_STEPS.length) * 100);

  const goToStep = (nextStep) => {
    const clamped = Math.max(1, Math.min(WORKFLOW_STEPS.length, nextStep));
    onUpdateDraft({ activeStep: clamped });
    setStatusMessage(`Moved to step ${clamped} of ${WORKFLOW_STEPS.length}.`);
  };

  const toggleDoc = (docId) => {
    const current = new Set(draft.linkedDocumentIds || []);
    if (current.has(docId)) current.delete(docId);
    else current.add(docId);
    onUpdateDraft({ linkedDocumentIds: [...current] });
  };

  const toggleChecklist = (chkId) => {
    const current = new Set(draft.checklistDone || []);
    if (current.has(chkId)) current.delete(chkId);
    else current.add(chkId);
    onUpdateDraft({ checklistDone: [...current] });
  };

  const handleSave = () => {
    const res = onSaveException();
    if (res?.ok) {
      setStatusMessage(`Saved local exception record ${res.record.id} (not sent to government).`);
    } else {
      setStatusMessage('Please fix the highlighted fields before saving locally.');
    }
  };

  const handleDownload = (format) => {
    if (savedExceptions.length === 0) {
      setStatusMessage('Save at least one local record before downloading a packet.');
      return;
    }
    let ok;
    if (format === 'json') {
      ok = triggerDownload('pds-exception-packet.json', exportExceptionsAsJson(savedExceptions), 'application/json');
    } else if (format === 'csv') {
      ok = triggerDownload('pds-exception-packet.csv', exportExceptionsAsCsv(savedExceptions), 'text/csv;charset=utf-8');
    } else {
      ok = triggerDownload('pds-exception-summary.txt', exportExceptionsAsText(savedExceptions), 'text/plain;charset=utf-8');
    }
    setStatusMessage(ok ? `Downloaded ${format.toUpperCase()} citizen packet.` : 'Download unavailable in this browser.');
  };

  return (
    <div className="spds-stack">
      <section className="spds-card" aria-labelledby="spds-workflow-heading">
        <div className="spds-section-head">
          <div>
            <h2 id="spds-workflow-heading">Multi-Step FPS Exception Preparation Workflow</h2>
            <p className="spds-muted">{copy.privacyNotice}</p>
          </div>
          <label className="spds-checkbox-row spds-checkbox-row--compact">
            <input
              type="checkbox"
              checked={sessionOnly}
              onChange={(e) => onToggleSessionOnly(e.target.checked)}
            />
            <span>{copy.sessionOnlyLabel}</span>
          </label>
        </div>

        <div className="spds-progress" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100} aria-label="Workflow completion progress">
          <div className="spds-progress__bar" style={{ width: `${progressPct}%` }} />
        </div>

        <ol className="spds-stepper" aria-label="Workflow steps">
          {WORKFLOW_STEPS.map((step) => {
            const isCurrent = step.id === stepIndex;
            const isDone = step.id < stepIndex;
            return (
              <li key={step.id}>
                <button
                  type="button"
                  className={`spds-step-btn ${isCurrent ? 'is-current' : ''} ${isDone ? 'is-done' : ''}`}
                  aria-current={isCurrent ? 'step' : undefined}
                  onClick={() => goToStep(step.id)}
                >
                  <span className="spds-step-btn__num">{step.id}</span>
                  <span>{language === 'hi' ? step.titleHi : step.titleEn}</span>
                </button>
              </li>
            );
          })}
        </ol>

        <div className="spds-step-body">
          {stepIndex === 1 && (
            <div className="spds-stack-sm">
              <h3>Step 1: Jurisdiction & Journey</h3>
              <p className="spds-muted">
                Choose your exact state authority first. District and municipality lists update strictly within that state.
              </p>
              <div className="spds-filter-grid">
                <div className="spds-field">
                  <label htmlFor="spds-wf-state">State / UT *</label>
                  <select
                    id="spds-wf-state"
                    value={draft.stateCode}
                    aria-invalid={Boolean(validation.errors.stateCode)}
                    onChange={(e) =>
                      onUpdateDraft({
                        stateCode: e.target.value,
                        district: '',
                        municipalityOrBlock: '',
                        linkedDocumentIds: [],
                      })
                    }
                  >
                    <option value="">Select state authority</option>
                    {stateOptions.map((opt) => (
                      <option key={opt.stateCode} value={opt.stateCode}>
                        {opt.stateName} ({opt.stateCode})
                      </option>
                    ))}
                  </select>
                  {validation.errors.stateCode && <span className="spds-error-text">{validation.errors.stateCode}</span>}
                </div>

                <div className="spds-field">
                  <label htmlFor="spds-wf-district">District *</label>
                  <select
                    id="spds-wf-district"
                    value={draft.district}
                    disabled={!draft.stateCode}
                    aria-invalid={Boolean(validation.errors.district)}
                    onChange={(e) => onUpdateDraft({ district: e.target.value, municipalityOrBlock: '' })}
                  >
                    <option value="">Select district</option>
                    {districtOptions.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  {validation.errors.district && <span className="spds-error-text">{validation.errors.district}</span>}
                </div>

                <div className="spds-field">
                  <label htmlFor="spds-wf-muni">Municipality / Block / Circle *</label>
                  <select
                    id="spds-wf-muni"
                    value={draft.municipalityOrBlock}
                    disabled={!draft.district}
                    aria-invalid={Boolean(validation.errors.municipalityOrBlock)}
                    onChange={(e) => onUpdateDraft({ municipalityOrBlock: e.target.value })}
                  >
                    <option value="">Select local body</option>
                    {municipalityOptions.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                  {validation.errors.municipalityOrBlock && (
                    <span className="spds-error-text">{validation.errors.municipalityOrBlock}</span>
                  )}
                </div>

                <div className="spds-field">
                  <label htmlFor="spds-wf-card">Ration Card Category</label>
                  <select
                    id="spds-wf-card"
                    value={draft.cardCategory}
                    onChange={(e) => onUpdateDraft({ cardCategory: e.target.value })}
                  >
                    {CARD_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {stepIndex === 2 && (
            <div className="spds-stack-sm">
              <h3>Step 2: Shop & Source Context</h3>
              <div className="spds-filter-grid">
                <div className="spds-field">
                  <label htmlFor="spds-wf-fps">Masked FPS Code / Shop Reference *</label>
                  <input
                    id="spds-wf-fps"
                    type="text"
                    value={draft.maskedFpsCode}
                    aria-invalid={Boolean(validation.errors.maskedFpsCode)}
                    onChange={(e) => onUpdateDraft({ maskedFpsCode: e.target.value })}
                    placeholder="e.g., UP-FPS-401-LKO"
                  />
                  <span className="spds-help">Do NOT enter Aadhaar, phone, PAN, or ration card numbers.</span>
                  {validation.errors.maskedFpsCode && (
                    <span className="spds-error-text">{validation.errors.maskedFpsCode}</span>
                  )}
                </div>

                <div className="spds-field">
                  <label htmlFor="spds-wf-month">Allocation Month (YYYY-MM) *</label>
                  <input
                    id="spds-wf-month"
                    type="month"
                    value={draft.allocationMonth}
                    aria-invalid={Boolean(validation.errors.allocationMonth)}
                    onChange={(e) => onUpdateDraft({ allocationMonth: e.target.value })}
                  />
                  {validation.errors.allocationMonth && (
                    <span className="spds-error-text">{validation.errors.allocationMonth}</span>
                  )}
                </div>
              </div>

              <fieldset className="spds-fieldset">
                <legend>Link Official Notice(s) for Attribution</legend>
                <div className="spds-checklist">
                  {scopedDocs.map((doc) => (
                    <label key={doc.documentId} className="spds-checkbox-row">
                      <input
                        type="checkbox"
                        checked={(draft.linkedDocumentIds || []).includes(doc.documentId)}
                        onChange={() => toggleDoc(doc.documentId)}
                      />
                      <span>
                        <strong>{doc.title}</strong> ({doc.stateCode} · {doc.version} · {formatLabel(doc.lifecycleState)})
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          )}

          {stepIndex === 3 && (
            <div className="spds-stack-sm">
              <h3>Step 3: Allocation & Exception Details</h3>
              <p className="spds-muted">
                Leave any stock board figure blank if unpublished or illegible. Blank values stay marked <strong>indeterminate</strong> — never coerced to zero.
              </p>

              <div className="spds-filter-grid">
                <div className="spds-field">
                  <label htmlFor="spds-wf-cat">Exception Category</label>
                  <select
                    id="spds-wf-cat"
                    value={draft.exceptionCategory}
                    onChange={(e) => onUpdateDraft({ exceptionCategory: e.target.value })}
                  >
                    {EXCEPTION_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{formatLabel(c)}</option>
                    ))}
                  </select>
                </div>

                <div className="spds-field">
                  <label htmlFor="spds-wf-comm">Commodity</label>
                  <select
                    id="spds-wf-comm"
                    value={draft.commodity}
                    onChange={(e) => onUpdateDraft({ commodity: e.target.value })}
                  >
                    {COMMODITIES.map((c) => (
                      <option key={c} value={c}>{formatLabel(c)}</option>
                    ))}
                  </select>
                </div>

                <div className="spds-field">
                  <label htmlFor="spds-wf-visit">Visit Date (optional)</label>
                  <input
                    id="spds-wf-visit"
                    type="date"
                    value={draft.visitDate}
                    aria-invalid={Boolean(validation.errors.visitDate)}
                    onChange={(e) => onUpdateDraft({ visitDate: e.target.value })}
                  />
                  {validation.errors.visitDate && <span className="spds-error-text">{validation.errors.visitDate}</span>}
                </div>

                <div className="spds-field">
                  <label htmlFor="spds-wf-slip">Printed e-PoS Slip Provided?</label>
                  <select
                    id="spds-wf-slip"
                    value={draft.printedSlipIssued}
                    onChange={(e) => onUpdateDraft({ printedSlipIssued: e.target.value })}
                  >
                    <option value="unknown">Unknown / not applicable</option>
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </select>
                </div>

                <div className="spds-field">
                  <label htmlFor="spds-wf-open">Opening Stock on Board (kg)</label>
                  <input
                    id="spds-wf-open"
                    type="number"
                    min="0"
                    step="0.5"
                    value={draft.openingStockKg}
                    onChange={(e) => onUpdateDraft({ openingStockKg: e.target.value })}
                    placeholder="Leave blank if unavailable"
                  />
                </div>

                <div className="spds-field">
                  <label htmlFor="spds-wf-recv">Allocation Received (kg)</label>
                  <input
                    id="spds-wf-recv"
                    type="number"
                    min="0"
                    step="0.5"
                    value={draft.receivedStockKg}
                    onChange={(e) => onUpdateDraft({ receivedStockKg: e.target.value })}
                    placeholder="Leave blank if unavailable"
                  />
                </div>

                <div className="spds-field">
                  <label htmlFor="spds-wf-dist">Distributed Quantity (kg)</label>
                  <input
                    id="spds-wf-dist"
                    type="number"
                    min="0"
                    step="0.5"
                    value={draft.distributedStockKg}
                    onChange={(e) => onUpdateDraft({ distributedStockKg: e.target.value })}
                    placeholder="Leave blank if unavailable"
                  />
                </div>

                <div className="spds-field">
                  <label htmlFor="spds-wf-close">Displayed Closing Balance (kg)</label>
                  <input
                    id="spds-wf-close"
                    type="number"
                    min="0"
                    step="0.5"
                    value={draft.displayedClosingStockKg}
                    onChange={(e) => onUpdateDraft({ displayedClosingStockKg: e.target.value })}
                    placeholder="Leave blank if unavailable"
                  />
                </div>
              </div>

              {validation.errors.stockNumbers && (
                <p className="spds-error-text" role="alert">{validation.errors.stockNumbers}</p>
              )}

              <div className={`spds-banner ${validation.reconciliation.status === 'mismatch_signal' || validation.reconciliation.status === 'negative_balance_signal' ? 'spds-banner--warn' : 'spds-banner--info'}`} role="status">
                <strong>Board Reconciliation ({formatLabel(validation.reconciliation.status)}):</strong>{' '}
                {validation.reconciliation.message}
              </div>

              <div className="spds-field">
                <label htmlFor="spds-wf-notes">Observation Notes (auto-redacts sensitive identifiers)</label>
                <textarea
                  id="spds-wf-notes"
                  rows={3}
                  value={draft.notes}
                  onChange={(e) => onUpdateDraft({ notes: e.target.value })}
                  placeholder="Describe what was shown on the stock board or stated at the counter. Personal IDs are redacted automatically before saving."
                />
                {validation.noteCheck.redactions.length > 0 && (
                  <p className="spds-incomplete-note" role="status">
                    Privacy guardrail will redact: <strong>{validation.noteCheck.redactions.join(', ')}</strong>.
                  </p>
                )}
              </div>

              <fieldset className="spds-fieldset">
                <legend>Quick Citizen Verification Checklist</legend>
                <div className="spds-checklist">
                  {VERIFICATION_CHECKLIST.map((item) => (
                    <label key={item.id} className="spds-checkbox-row">
                      <input
                        type="checkbox"
                        checked={(draft.checklistDone || []).includes(item.id)}
                        onChange={() => toggleChecklist(item.id)}
                      />
                      <span>{language === 'hi' ? item.labelHi : item.labelEn}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          )}

          {stepIndex === 4 && (
            <div className="spds-stack-sm">
              <h3>Step 4: Validation, Privacy Check & Escalation Review</h3>
              {!validation.valid && (
                <div className="spds-banner spds-banner--danger" role="alert">
                  <strong>Fix required fields before saving:</strong>
                  <ul>
                    {Object.entries(validation.errors).map(([key, msg]) => (
                      <li key={key}>{msg}</li>
                    ))}
                  </ul>
                </div>
              )}

              {validation.valid && (
                <div className="spds-banner spds-banner--ok" role="status">
                  <strong>Ready to save locally:</strong> No blocking validation errors. Remember, saving here keeps a private draft on this device only — it does NOT submit to a government portal.
                </div>
              )}

              {validation.warnings.length > 0 && (
                <div className="spds-banner spds-banner--warn" role="status">
                  <strong>Cautions & Source Warnings ({validation.warnings.length}):</strong>
                  <ul>
                    {validation.warnings.map((w, idx) => (
                      <li key={`${idx}-${w.slice(0, 20)}`}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="spds-subpanel">
                <h4>Redacted Note Preview</h4>
                <p>{validation.noteCheck.sanitized || '(No notes entered)'}</p>
              </div>

              {validation.escalationOffices.length > 0 && (
                <div className="spds-subpanel">
                  <h4>Official Escalation Offices for {draft.stateCode}</h4>
                  <ul className="spds-compact-list">
                    {validation.escalationOffices.map((off) => {
                      const safeUrl = getSafeHttpsUrl(off.officialPortalUrl);
                      return (
                        <li key={off.officeId}>
                          <strong>{off.name}</strong> ({formatLabel(off.level)}) — {off.role}{' '}
                          Helpline: {off.publicHelpline || 'Unavailable'}{' '}
                          {safeUrl && (
                            <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                              Official portal
                            </a>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}

          {stepIndex === 5 && (
            <div className="spds-stack-sm">
              <h3>Step 5: Local Register, Auditable Event Log & Exports</h3>
              <p className="spds-muted">{copy.localStatusNote}</p>

              <div className="spds-inline-controls spds-no-print">
                <button type="button" className="spds-btn spds-btn--primary" onClick={() => handleDownload('json')}>
                  Download JSON
                </button>
                <button type="button" className="spds-btn spds-btn--ghost" onClick={() => handleDownload('csv')}>
                  Download CSV (Formula-Safe)
                </button>
                <button type="button" className="spds-btn spds-btn--ghost" onClick={() => handleDownload('txt')}>
                  Download Plain Text
                </button>
                <button type="button" className="spds-btn spds-btn--ghost" onClick={onTogglePrintPreview}>
                  {copy.printPreviewOff}
                </button>
              </div>

              {savedExceptions.length === 0 ? (
                <p className="spds-muted">
                  No local exception records saved yet. Complete steps 1–4 and click <strong>Save Local Draft</strong>.
                </p>
              ) : (
                <div className="spds-stack-sm">
                  {savedExceptions.map((rec) => {
                    const allowedNext = ALLOWED_EXCEPTION_TRANSITIONS[rec.status] || [];
                    return (
                      <article key={rec.id} className="spds-record-card">
                        <div className="spds-record-card__top">
                          <span className="spds-badge spds-badge--info">{formatLabel(rec.status)}</span>
                          <span className="spds-badge spds-badge--neutral">{rec.stateCode} · {rec.maskedFpsCode}</span>
                          <span className="spds-badge spds-badge--neutral">{rec.allocationMonth}</span>
                        </div>
                        <h4>{formatLabel(rec.exceptionCategory)} — {rec.district} / {rec.municipalityOrBlock}</h4>
                        <p>{rec.notes || '(No observation notes recorded.)'}</p>
                        <p className="spds-muted">
                          Reconciliation: <strong>{formatLabel(rec.reconciliation?.status)}</strong> ·{' '}
                          {rec.reconciliation?.message}
                        </p>

                        {allowedNext.length > 0 && (
                          <div className="spds-inline-controls spds-no-print">
                            <span className="spds-muted">Update local status:</span>
                            {allowedNext.map((nextState) => (
                              <button
                                key={nextState}
                                type="button"
                                className="spds-btn spds-btn--ghost spds-btn--sm"
                                onClick={() => onTransitionStatus(rec.id, nextState)}
                              >
                                Mark {formatLabel(nextState)}
                              </button>
                            ))}
                          </div>
                        )}

                        <details className="spds-table-disclosure" open>
                          <summary>Auditable Event History ({(rec.events || []).length}) — Local Only</summary>
                          <ol className="spds-event-log">
                            {(rec.events || []).map((evt) => (
                              <li key={evt.eventId}>
                                <strong>{formatLabel(evt.toStatus)}</strong> (from {formatLabel(evt.fromStatus)}) ·{' '}
                                <time dateTime={evt.timestamp}>{evt.timestamp}</time> ·{' '}
                                <span className="spds-muted">Source: {evt.sourceTitle}</span>
                                <div>{evt.note}</div>
                              </li>
                            ))}
                          </ol>
                        </details>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="spds-workflow-footer spds-no-print">
          <div className="spds-inline-controls">
            <button
              type="button"
              className="spds-btn spds-btn--ghost"
              disabled={stepIndex <= 1}
              onClick={() => goToStep(stepIndex - 1)}
            >
              Back
            </button>
            {stepIndex < 5 && (
              <button
                type="button"
                className="spds-btn spds-btn--ghost"
                onClick={() => goToStep(stepIndex + 1)}
              >
                Next Step
              </button>
            )}
            <button
              type="button"
              className="spds-btn spds-btn--primary"
              onClick={handleSave}
              disabled={!validation.valid}
            >
              Save Local Draft
            </button>
          </div>

          <div className="spds-inline-controls">
            <button type="button" className="spds-btn spds-btn--ghost" onClick={onResetDraft}>
              Clear Form
            </button>
            {!confirmPurge ? (
              <button
                type="button"
                className="spds-btn spds-btn--danger-outline"
                onClick={() => setConfirmPurge(true)}
              >
                {copy.purgeBtn}
              </button>
            ) : (
              <span className="spds-inline-controls">
                <button
                  type="button"
                  className="spds-btn spds-btn--danger"
                  onClick={() => {
                    onPurgeAll();
                    setConfirmPurge(false);
                    setStatusMessage('Deleted all locally stored data for this module.');
                  }}
                >
                  Confirm Delete
                </button>
                <button type="button" className="spds-btn spds-btn--ghost" onClick={() => setConfirmPurge(false)}>
                  Cancel
                </button>
              </span>
            )}
          </div>
        </div>

        {statusMessage && (
          <p className="spds-muted" role="status" aria-live="polite">
            {statusMessage}
          </p>
        )}
      </section>
    </div>
  );
}
