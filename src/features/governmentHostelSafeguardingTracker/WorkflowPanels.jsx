/**
 * @file WorkflowPanels.jsx
 * @description Multi-step safeguarding & corrective action preparation workflow
 * (Tab 3): draft recovery, step validation, session-only privacy mode, PII
 * redaction preview, local follow-up ledger with auditable status transitions,
 * printable citizen view, and two-step data deletion dialog.
 */

import { useMemo, useState } from 'react';
import { RESPONSIBLE_OFFICES, SOURCE_DOCUMENTS } from './catalog.js';
import {
  buildPrintableNoteSummary,
  validateWorkflowStep,
} from './engine.js';
import { containsSensitiveData, redactHostelText } from './privacy.js';
import {
  FINDING_CATEGORIES,
  HOSTEL_CATEGORIES,
  SEVERITY_LEVELS,
  WORKFLOW_STATUS_TRANSITIONS,
} from './schema.js';
import { formatFindingCategoryLabel, formatHostelCategoryLabel } from './translations.js';

const STEPS = [
  { num: 1, title: 'Authority & Scope' },
  { num: 2, title: 'Finding Details' },
  { num: 3, title: 'Source References' },
  { num: 4, title: 'Privacy Check' },
  { num: 5, title: 'Review & Print' },
];

export default function WorkflowPanels({
  copy,
  language,
  draft,
  savedNotes,
  storageMode,
  sessionOnly,
  showRecoveryBanner,
  recoveredFromCorruption,
  onUpdateDraft,
  onToggleSessionOnly,
  onDismissRecovery,
  onResetDraft,
  onSaveNote,
  onTransitionNote,
  onPurgeAll,
  onPrintView,
}) {
  const [stepErrors, setStepErrors] = useState({});
  const [showPurgeConfirm, setShowPurgeConfirm] = useState(false);
  const [transitionNoteText, setTransitionNoteText] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const activeStep = Number(draft.activeStep) || 1;

  const statesList = useMemo(() => {
    const map = new Map();
    for (const o of RESPONSIBLE_OFFICES) {
      map.set(o.stateCode, o.stateName);
    }
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, []);

  const authoritiesForState = useMemo(() => {
    const list = draft.stateCode
      ? RESPONSIBLE_OFFICES.filter((o) => o.stateCode === draft.stateCode)
      : RESPONSIBLE_OFFICES;
    const seen = new Map();
    for (const o of list) seen.set(o.authorityId, o.officeName);
    return Array.from(seen.entries()).map(([value, label]) => ({ value, label }));
  }, [draft.stateCode]);

  const docsForState = useMemo(() => {
    if (!draft.stateCode) return SOURCE_DOCUMENTS;
    return SOURCE_DOCUMENTS.filter((d) => d.stateCode === draft.stateCode);
  }, [draft.stateCode]);

  const previewRedaction = useMemo(
    () => redactHostelText(draft.factualSummary || '', { max: 1500, multiline: true }),
    [draft.factualSummary],
  );

  const summaryHasSensitive = containsSensitiveData(draft.factualSummary);

  const goNext = () => {
    const check = validateWorkflowStep(draft, activeStep);
    setStepErrors(check.errors);
    if (!check.valid) return;
    onUpdateDraft({ activeStep: Math.min(5, activeStep + 1) });
  };

  const goBack = () => {
    setStepErrors({});
    onUpdateDraft({ activeStep: Math.max(1, activeStep - 1) });
  };

  const handleSave = () => {
    const res = onSaveNote();
    if (!res.ok) {
      setStepErrors(res.errors || {});
      setActionMessage('Please fix the highlighted validation issues before saving locally.');
      return;
    }
    setStepErrors({});
    setActionMessage(
      `Saved local follow-up note ${res.record.id}. Nothing was sent to any government server.`,
    );
  };

  const toggleLinkedDoc = (docId) => {
    const current = Array.isArray(draft.linkedDocumentIds) ? draft.linkedDocumentIds : [];
    const next = current.includes(docId)
      ? current.filter((id) => id !== docId)
      : [...current, docId];
    onUpdateDraft({ linkedDocumentIds: next });
  };

  const handleDownloadNoteText = (record) => {
    if (typeof window === 'undefined' || typeof Blob === 'undefined') return;
    const text = buildPrintableNoteSummary(record);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${record.id}-summary.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="ghst-stack">
      {recoveredFromCorruption && (
        <div className="ghst-alert ghst-alert--warn" role="alert">
          <strong>Local draft reset safely:</strong> Previous browser data could not be parsed, so a clean workspace was loaded.
        </div>
      )}

      {showRecoveryBanner && (
        <section className="ghst-alert ghst-alert--info" role="status" aria-label={copy.resumeDraftTitle}>
          <h3 className="ghst-alert__title">{copy.resumeDraftTitle}</h3>
          <p>{copy.resumeDraftBody}</p>
          <div className="ghst-toolbar">
            <button type="button" className="ghst-btn ghst-btn--primary" onClick={onDismissRecovery}>
              {copy.resumeDraftAction}
            </button>
            <button type="button" className="ghst-btn ghst-btn--secondary" onClick={onResetDraft}>
              {copy.discardDraftAction}
            </button>
          </div>
        </section>
      )}

      <section className="ghst-card" aria-labelledby="ghst-workflow-heading">
        <div className="ghst-stack-sm">
          <div>
            <h2 id="ghst-workflow-heading" className="ghst-section-title">{copy.workflowTitle}</h2>
            <p className="ghst-muted">{copy.workflowIntro}</p>
          </div>

          <div className="ghst-privacy-strip">
            <label className="ghst-checkbox-label" htmlFor="ghst-session-only-toggle">
              <input
                id="ghst-session-only-toggle"
                type="checkbox"
                checked={sessionOnly}
                onChange={(e) => onToggleSessionOnly(e.target.checked)}
              />
              <span>{copy.sessionOnlyLabel}</span>
            </label>
            <span className="ghst-badge ghst-badge--neutral">
              Storage: {storageMode}
            </span>
          </div>

          <ol className="ghst-stepper" aria-label="Workflow steps">
            {STEPS.map((s) => (
              <li
                key={s.num}
                className={`ghst-stepper__item${activeStep === s.num ? ' ghst-stepper__item--active' : activeStep > s.num ? ' ghst-stepper__item--done' : ''}`}
                aria-current={activeStep === s.num ? 'step' : undefined}
              >
                <span className="ghst-stepper__num">{s.num}</span>
                <span>{s.title}</span>
              </li>
            ))}
          </ol>

          {activeStep === 1 && (
            <div className="ghst-filter-grid">
              <div className="ghst-field">
                <label htmlFor="ghst-wf-state">State / UT (required)</label>
                <select
                  id="ghst-wf-state"
                  className="ghst-select"
                  value={draft.stateCode}
                  onChange={(e) => onUpdateDraft({ stateCode: e.target.value, authorityId: '' })}
                >
                  <option value="">Select state</option>
                  {statesList.map((st) => (
                    <option key={st.value} value={st.value}>{st.label}</option>
                  ))}
                </select>
                {stepErrors.stateCode && <p className="ghst-error-text" role="alert">{stepErrors.stateCode}</p>}
              </div>

              <div className="ghst-field">
                <label htmlFor="ghst-wf-district">District (required)</label>
                <input
                  id="ghst-wf-district"
                  type="text"
                  className="ghst-input"
                  value={draft.district}
                  onChange={(e) => onUpdateDraft({ district: e.target.value })}
                  placeholder="e.g., Pune"
                />
                {stepErrors.district && <p className="ghst-error-text" role="alert">{stepErrors.district}</p>}
              </div>

              <div className="ghst-field">
                <label htmlFor="ghst-wf-muni">Municipality / Block (optional)</label>
                <input
                  id="ghst-wf-muni"
                  type="text"
                  className="ghst-input"
                  value={draft.municipalityOrBlock}
                  onChange={(e) => onUpdateDraft({ municipalityOrBlock: e.target.value })}
                  placeholder="e.g., Pune Municipal Corporation"
                />
              </div>

              <div className="ghst-field">
                <label htmlFor="ghst-wf-authority">Responsible Authority (required)</label>
                <select
                  id="ghst-wf-authority"
                  className="ghst-select"
                  value={draft.authorityId}
                  onChange={(e) => onUpdateDraft({ authorityId: e.target.value })}
                >
                  <option value="">Select authority</option>
                  {authoritiesForState.map((a) => (
                    <option key={a.value} value={a.value}>{a.label}</option>
                  ))}
                </select>
                {stepErrors.authorityId && <p className="ghst-error-text" role="alert">{stepErrors.authorityId}</p>}
              </div>

              <div className="ghst-field">
                <label htmlFor="ghst-wf-hostel-cat">Hostel Category</label>
                <select
                  id="ghst-wf-hostel-cat"
                  className="ghst-select"
                  value={draft.hostelCategory}
                  onChange={(e) => onUpdateDraft({ hostelCategory: e.target.value })}
                >
                  {HOSTEL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{formatHostelCategoryLabel(c, language)}</option>
                  ))}
                </select>
              </div>

              <div className="ghst-field">
                <label htmlFor="ghst-wf-code">Masked Facility / Ref Code (required)</label>
                <input
                  id="ghst-wf-code"
                  type="text"
                  className="ghst-input"
                  value={draft.maskedFacilityCode}
                  onChange={(e) => onUpdateDraft({ maskedFacilityCode: e.target.value })}
                  placeholder="HST-MH-PUN-01"
                />
                {stepErrors.maskedFacilityCode && (
                  <p className="ghst-error-text" role="alert">{stepErrors.maskedFacilityCode}</p>
                )}
              </div>
            </div>
          )}

          {activeStep === 2 && (
            <div className="ghst-stack-sm">
              <div className="ghst-filter-grid">
                <div className="ghst-field">
                  <label htmlFor="ghst-wf-finding-cat">Finding Category</label>
                  <select
                    id="ghst-wf-finding-cat"
                    className="ghst-select"
                    value={draft.findingCategory}
                    onChange={(e) => onUpdateDraft({ findingCategory: e.target.value })}
                  >
                    {FINDING_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{formatFindingCategoryLabel(c, language)}</option>
                    ))}
                  </select>
                </div>

                <div className="ghst-field">
                  <label htmlFor="ghst-wf-severity">Concern Severity</label>
                  <select
                    id="ghst-wf-severity"
                    className="ghst-select"
                    value={draft.severity}
                    onChange={(e) => onUpdateDraft({ severity: e.target.value })}
                  >
                    {SEVERITY_LEVELS.map((sev) => (
                      <option key={sev} value={sev}>{sev.replace(/_/g, ' ')}</option>
                    ))}
                  </select>
                </div>

                <div className="ghst-field">
                  <label htmlFor="ghst-wf-date">Observation Date (YYYY-MM-DD)</label>
                  <input
                    id="ghst-wf-date"
                    type="date"
                    className="ghst-input"
                    value={draft.issueDate}
                    onChange={(e) => onUpdateDraft({ issueDate: e.target.value })}
                  />
                  {stepErrors.issueDate && <p className="ghst-error-text" role="alert">{stepErrors.issueDate}</p>}
                </div>
              </div>

              <div className="ghst-field">
                <label htmlFor="ghst-wf-summary">Factual Summary (no names, phone, room, Aadhaar, or minor IDs)</label>
                <textarea
                  id="ghst-wf-summary"
                  className="ghst-textarea"
                  rows={4}
                  value={draft.factualSummary}
                  onChange={(e) => onUpdateDraft({ factualSummary: e.target.value })}
                  placeholder="Describe the physical safety, hygiene, or notice issue objectively..."
                />
                {stepErrors.factualSummary && <p className="ghst-error-text" role="alert">{stepErrors.factualSummary}</p>}
                {summaryHasSensitive && (
                  <p className="ghst-warn-text" role="alert">
                    Privacy alert: Sensitive identifiers were detected and will be automatically redacted before saving locally.
                  </p>
                )}
              </div>

              <div className="ghst-field">
                <label htmlFor="ghst-wf-expected">Expected Corrective Action / Verification Request (optional)</label>
                <textarea
                  id="ghst-wf-expected"
                  className="ghst-textarea"
                  rows={2}
                  value={draft.correctiveActionExpected}
                  onChange={(e) => onUpdateDraft({ correctiveActionExpected: e.target.value })}
                  placeholder="e.g., Written fire-safety inspection update displayed on common noticeboard."
                />
              </div>
            </div>
          )}

          {activeStep === 3 && (
            <div className="ghst-stack-sm">
              <p className="ghst-muted">
                Select official notices or circulars to reference alongside your local follow-up note.
              </p>
              <fieldset className="ghst-fieldset">
                <legend>Linked Official Notices ({docsForState.length})</legend>
                {docsForState.map((doc) => {
                  const checked = (draft.linkedDocumentIds || []).includes(doc.documentId);
                  return (
                    <label key={doc.documentId} className="ghst-checkbox-label">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleLinkedDoc(doc.documentId)}
                      />
                      <span>
                        <strong>{doc.title}</strong> ({doc.version}, {doc.lifecycleStatus})
                      </span>
                    </label>
                  );
                })}
              </fieldset>
              <div className="ghst-field">
                <label htmlFor="ghst-wf-source-note">Optional Official Notice Reference or HTTPS Government URL</label>
                <input
                  id="ghst-wf-source-note"
                  type="text"
                  className="ghst-input"
                  value={draft.officialSourceNote}
                  onChange={(e) => onUpdateDraft({ officialSourceNote: e.target.value })}
                  placeholder="https://sjsa.maharashtra.gov.in/"
                />
                {stepErrors.officialSourceNote && (
                  <p className="ghst-error-text" role="alert">{stepErrors.officialSourceNote}</p>
                )}
              </div>
            </div>
          )}

          {activeStep === 4 && (
            <div className="ghst-stack-sm">
              <div className="ghst-subpanel">
                <h3 className="ghst-card-subtitle">Automatic Redaction Preview</h3>
                <p className="ghst-small ghst-muted">
                  This is the exact sanitized summary that will be stored locally on your device:
                </p>
                <pre className="ghst-pre">{previewRedaction.text || '(No summary text yet)'}</pre>
                {previewRedaction.redacted && (
                  <p className="ghst-warn-text">One or more sensitive tokens were redacted automatically.</p>
                )}
              </div>
              <label className="ghst-checkbox-label" htmlFor="ghst-wf-privacy-confirm">
                <input
                  id="ghst-wf-privacy-confirm"
                  type="checkbox"
                  checked={Boolean(draft.privacyConfirmed)}
                  onChange={(e) => onUpdateDraft({ privacyConfirmed: e.target.checked })}
                />
                <span>
                  I confirm this draft contains no real resident/minor names, Aadhaar, PAN, phone numbers, room/bed numbers, or passwords, and I understand it stays on my device only.
                </span>
              </label>
              {stepErrors.privacyConfirmed && (
                <p className="ghst-error-text" role="alert">{stepErrors.privacyConfirmed}</p>
              )}
            </div>
          )}

          {activeStep === 5 && (
            <div className="ghst-stack-sm">
              <div className="ghst-alert ghst-alert--info">
                <strong>Ready to Save Locally (Not an Official Filing)</strong>
                <p>Save this sanitized summary to your local browser tracker to print or track your personal follow-up milestones.</p>
              </div>
              <dl className="ghst-meta-grid">
                <div><dt>Jurisdiction</dt><dd>{draft.stateCode} / {draft.district}</dd></div>
                <div><dt>Masked Code</dt><dd>{draft.maskedFacilityCode}</dd></div>
                <div><dt>Category</dt><dd>{formatFindingCategoryLabel(draft.findingCategory, language)}</dd></div>
                <div><dt>Observation Date</dt><dd>{draft.issueDate}</dd></div>
              </dl>
              <pre className="ghst-pre">{previewRedaction.text}</pre>
              <div className="ghst-toolbar">
                <button type="button" className="ghst-btn ghst-btn--primary" onClick={handleSave}>
                  Save Follow-up Note Locally
                </button>
                <button type="button" className="ghst-btn ghst-btn--secondary" onClick={onPrintView}>
                  {copy.printButton}
                </button>
              </div>
            </div>
          )}

          {actionMessage && (
            <p className="ghst-small ghst-ok-text" role="status">{actionMessage}</p>
          )}

          <div className="ghst-toolbar ghst-workflow-nav">
            <button
              type="button"
              className="ghst-btn ghst-btn--secondary"
              disabled={activeStep <= 1}
              onClick={goBack}
            >
              Back
            </button>
            {activeStep < 5 && (
              <button
                type="button"
                className="ghst-btn ghst-btn--primary"
                onClick={goNext}
              >
                Next Step
              </button>
            )}
            <button
              type="button"
              className="ghst-btn ghst-btn--danger-outline"
              onClick={() => setShowPurgeConfirm(true)}
            >
              {copy.deleteLocalData}
            </button>
          </div>
        </div>
      </section>

      {showPurgeConfirm && (
        <div className="ghst-alert ghst-alert--danger" role="alertdialog" aria-labelledby="ghst-purge-title">
          <h3 id="ghst-purge-title" className="ghst-alert__title">{copy.confirmDeleteTitle}</h3>
          <p>{copy.confirmDeleteBody}</p>
          <div className="ghst-toolbar">
            <button
              type="button"
              className="ghst-btn ghst-btn--danger"
              onClick={() => {
                onPurgeAll();
                setShowPurgeConfirm(false);
                setActionMessage('All locally stored data has been deleted.');
              }}
            >
              {copy.confirmDeleteYes}
            </button>
            <button
              type="button"
              className="ghst-btn ghst-btn--secondary"
              onClick={() => setShowPurgeConfirm(false)}
            >
              {copy.confirmDeleteCancel}
            </button>
          </div>
        </div>
      )}

      <section className="ghst-card" aria-labelledby="ghst-saved-notes-heading">
        <h3 id="ghst-saved-notes-heading" className="ghst-section-title">
          Saved Local Follow-up Notes ({savedNotes.length})
        </h3>
        <p className="ghst-small ghst-muted">
          Local statuses track your personal preparation only — they never reflect live government status.
        </p>
        {savedNotes.length === 0 ? (
          <p className="ghst-muted">No saved local notes yet. Complete steps 1–5 above to add one.</p>
        ) : (
          <div className="ghst-stack-sm">
            <div className="ghst-field">
              <label htmlFor="ghst-transition-note">Optional note for status updates</label>
              <input
                id="ghst-transition-note"
                type="text"
                className="ghst-input"
                value={transitionNoteText}
                onChange={(e) => setTransitionNoteText(e.target.value)}
                placeholder="e.g., Logged reference date after calling district office"
              />
            </div>
            {savedNotes.map((rec) => {
              const allowedNext = WORKFLOW_STATUS_TRANSITIONS[rec.status] || [];
              return (
                <article key={rec.id} className="ghst-subpanel">
                  <div className="ghst-record-header">
                    <div>
                      <div className="ghst-badge-row">
                        <span className="ghst-badge ghst-badge--neutral">{rec.id}</span>
                        <span className="ghst-badge ghst-badge--origin">{rec.status}</span>
                        {rec.redactionApplied && (
                          <span className="ghst-badge ghst-badge--aging">Redacted</span>
                        )}
                      </div>
                      <p className="ghst-small">
                        <strong>{rec.maskedFacilityCode}</strong> · {rec.jurisdictionKey} · {rec.issueDate}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="ghst-btn ghst-btn--secondary"
                      onClick={() => handleDownloadNoteText(rec)}
                    >
                      Download .txt
                    </button>
                  </div>
                  <p className="ghst-small">{rec.factualSummary}</p>
                  {allowedNext.length > 0 && (
                    <div className="ghst-toolbar">
                      {allowedNext.map((nextSt) => (
                        <button
                          key={nextSt}
                          type="button"
                          className="ghst-btn ghst-btn--secondary"
                          onClick={() => {
                            onTransitionNote(rec.id, nextSt, transitionNoteText);
                            setTransitionNoteText('');
                          }}
                        >
                          Mark: {nextSt.replace(/_/g, ' ')}
                        </button>
                      ))}
                    </div>
                  )}
                  <ol className="ghst-timeline">
                    {(rec.auditHistory || []).map((evt) => (
                      <li key={evt.eventId}>
                        <strong>{evt.status}</strong> — {evt.timestamp} ({evt.sourceAttribution}): {evt.summary}
                      </li>
                    ))}
                  </ol>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
