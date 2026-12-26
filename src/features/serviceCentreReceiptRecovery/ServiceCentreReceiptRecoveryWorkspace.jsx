/**
 * @file ServiceCentreReceiptRecoveryWorkspace.jsx
 * @description Modular citizen workspace for preserving government service centre
 * transaction references, distinguishing failed versus pending submissions,
 * checking jurisdiction-separated official source rules, organizing a redacted
 * evidence chronology, and printing a recovery summary (#6134).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { fillTextPrintWindow, PETITION_PRINT_BODY_STYLE } from '../../utils/printHtml.js';
import {
  EVIDENCE_CHECKLIST_ITEMS,
  JOURNEY_STEPS,
  JURISDICTION_SCOPES,
  JURISDICTION_SCOPE_LABELS,
  PLAIN_LANGUAGE_GLOSSARY,
  RECOVERY_RULE_CATALOG,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_META,
} from './catalog.js';
import {
  addReviewerNote,
  appendRuleAmendment,
  buildEvidenceChronology,
  buildPrintableRecoverySummary,
  checkJurisdictionMismatch,
  classifySubmissionState,
  computeChecklistProgress,
  detectDuplicateReceipts,
  detectDuplicateRules,
  evaluateRuleFreshness,
  filterRulesByJurisdiction,
  flagRuleForReview,
  groupRulesByJurisdiction,
  validateReceiptDraft,
} from './engine.js';
import { inspectSourceUrl, scanSensitiveInput } from './privacy.js';
import {
  appendAuditEntry,
  deleteDraft,
  loadAuditLog,
  loadDrafts,
  loadRuleOverrides,
  saveDraft,
  saveRuleOverride,
} from './storage.js';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'journey', label: 'Triage & Guided Journey' },
  { id: 'receipts', label: 'Receipt Log & Chronology' },
  { id: 'rules', label: 'Official Centres & Rules' },
  { id: 'glossary', label: 'Plain-Language Glossary' },
  { id: 'review', label: 'Review & Audit Log' },
]);

const EMPTY_DRAFT = Object.freeze({
  id: '',
  serviceName: '',
  centreName: '',
  jurisdictionLevel: 'state',
  attemptDate: '',
  transactionRef: '',
  paymentMode: 'unknown',
  failureMessage: '',
  userNote: '',
  submissionSignal: 'unknown',
});

function mergeRulesWithOverrides(baseRules, overrides) {
  return baseRules.map((rule) => (overrides[rule.id] ? { ...rule, ...overrides[rule.id] } : rule));
}

function getToneClass(tone) {
  if (tone === 'ok') return 'ok';
  if (tone === 'danger') return 'danger';
  if (tone === 'muted') return 'muted';
  return 'warn';
}

export default function ServiceCentreReceiptRecoveryWorkspace({
  initialRules = null,
  initialDrafts = null,
  initialState = 'ready',
  initialOffline = false,
  initialTab = 'journey',
  now = null,
}) {
  const [activeTab, setActiveTab] = useState(
    TABS.some((tab) => tab.id === initialTab) ? initialTab : 'journey',
  );
  const [viewState, setViewState] = useState(initialState);
  const [isOffline, setIsOffline] = useState(() => {
    if (initialOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const baseRules = useMemo(
    () => (Array.isArray(initialRules) ? initialRules : RECOVERY_RULE_CATALOG),
    [initialRules],
  );
  const [ruleOverrides, setRuleOverrides] = useState(() => loadRuleOverrides());
  const rules = useMemo(
    () => mergeRulesWithOverrides(baseRules, ruleOverrides),
    [baseRules, ruleOverrides],
  );

  const [drafts, setDrafts] = useState(() =>
    Array.isArray(initialDrafts) ? initialDrafts : loadDrafts(),
  );
  const [auditLog, setAuditLog] = useState(() => loadAuditLog());
  const [draftForm, setDraftForm] = useState({ ...EMPTY_DRAFT });
  const [checkedEvidence, setCheckedEvidence] = useState([]);
  const [selectedRuleId, setSelectedRuleId] = useState(() => baseRules[0]?.id || '');

  // Failed vs. pending triage state (user-reported only)
  const [triageInputs, setTriageInputs] = useState({
    gotAcknowledgement: false,
    paymentDebited: false,
    sawErrorMessage: false,
    markedRejected: false,
  });

  // Rule filters
  const [scopeFilter, setScopeFilter] = useState('all');
  const [ruleQuery, setRuleQuery] = useState('');

  // Reviewer controls (permission-gated)
  const [actorRole, setActorRole] = useState('citizen');
  const [actorScope, setActorScope] = useState('all');
  const [flagStatus, setFlagStatus] = useState('stale');
  const [flagReason, setFlagReason] = useState('');
  const [reviewerNoteText, setReviewerNoteText] = useState('');
  const [amendVersion, setAmendVersion] = useState('');
  const [amendSummary, setAmendSummary] = useState('');
  const [amendUrl, setAmendUrl] = useState('');

  // Feedback / print preview
  const [feedback, setFeedback] = useState(null);
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [showPrintPreview, setShowPrintPreview] = useState(false);

  const tabRefs = useRef([]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.addEventListener) return undefined;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const evaluationNow = useMemo(() => now || new Date(), [now]);
  const selectedRule = useMemo(
    () => rules.find((rule) => rule.id === selectedRuleId) || rules[0] || null,
    [rules, selectedRuleId],
  );
  const triage = useMemo(() => classifySubmissionState(triageInputs), [triageInputs]);
  const checklistProgress = useMemo(
    () => computeChecklistProgress(checkedEvidence),
    [checkedEvidence],
  );
  const filteredRules = useMemo(
    () => filterRulesByJurisdiction(rules, { level: scopeFilter, query: ruleQuery }),
    [rules, scopeFilter, ruleQuery],
  );
  const groupedRules = useMemo(() => groupRulesByJurisdiction(filteredRules), [filteredRules]);
  const duplicateRules = useMemo(() => detectDuplicateRules(rules), [rules]);
  const jurisdictionMismatch = useMemo(
    () => checkJurisdictionMismatch(draftForm.jurisdictionLevel, selectedRule),
    [draftForm.jurisdictionLevel, selectedRule],
  );
  const chronology = useMemo(
    () => buildEvidenceChronology(drafts, selectedRule),
    [drafts, selectedRule],
  );
  const livePiiScan = useMemo(
    () =>
      scanSensitiveInput(
        `${draftForm.serviceName} ${draftForm.centreName} ${draftForm.transactionRef} ${draftForm.failureMessage} ${draftForm.userNote}`,
      ),
    [draftForm],
  );
  const printableText = useMemo(
    () =>
      buildPrintableRecoverySummary({
        drafts,
        checkedEvidenceIds: checkedEvidence,
        selectedRule,
        triage,
      }),
    [drafts, checkedEvidence, selectedRule, triage],
  );

  const handleTabKeyDown = (event, index) => {
    let nextIndex = index;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  const toggleEvidence = (id) => {
    setCheckedEvidence((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleRetry = () => {
    setFeedback(null);
    setViewState('ready');
    setDrafts(loadDrafts());
    setRuleOverrides(loadRuleOverrides());
    setAuditLog(loadAuditLog());
  };

  const handleSaveDraft = (event) => {
    event.preventDefault();
    setFeedback(null);
    setDuplicateWarning(null);

    const validation = validateReceiptDraft({
      ...draftForm,
      submissionSignal: triage.code,
    });
    if (!validation.valid) {
      setFeedback({ type: 'danger', text: validation.errors.join(' ') });
      return;
    }

    const dup = detectDuplicateReceipts(
      { ...validation.normalized, id: draftForm.id || undefined },
      drafts,
    );
    if (dup.isDuplicate) {
      setDuplicateWarning(
        dup.matchType === 'reference'
          ? `Possible duplicate detected: another saved note shares the same masked reference (${validation.normalized.transactionRefMasked}).`
          : 'Possible duplicate detected: another saved note matches this service, centre, jurisdiction, and date.',
      );
    }

    const saved = saveDraft({
      ...validation.normalized,
      id: draftForm.id || undefined,
    });
    setDrafts(loadDrafts());
    setDraftForm({ ...EMPTY_DRAFT, jurisdictionLevel: saved.jurisdictionLevel });
    setFeedback({
      type: 'ok',
      text: `Saved user-entered receipt draft (${saved.transactionRefMasked}). Marked unofficial — not official case status.`,
    });
  };

  const handleEditDraft = (draft) => {
    setDraftForm({
      id: draft.id,
      serviceName: draft.serviceName || '',
      centreName: draft.centreName || '',
      jurisdictionLevel: draft.jurisdictionLevel || 'state',
      attemptDate: draft.attemptDate || '',
      transactionRef: '',
      paymentMode: draft.paymentMode || 'unknown',
      failureMessage: draft.failureMessage || '',
      userNote: draft.userNote || '',
      submissionSignal: draft.submissionSignal || 'unknown',
    });
    setFeedback({
      type: 'info',
      text: `Loaded draft (${draft.transactionRefMasked}) for editing. Re-enter a reference only if updating it.`,
    });
  };

  const handleDeleteDraft = (draftId) => {
    const updated = deleteDraft(draftId);
    setDrafts(updated);
    setFeedback({ type: 'info', text: 'Removed local draft from browser storage.' });
  };

  const handlePrintSummary = () => {
    if (typeof window === 'undefined') return;
    setShowPrintPreview(true);
    try {
      const printWin = window.open('', '_blank');
      if (printWin) {
        fillTextPrintWindow(
          printWin,
          'Civic Help Setu — Receipt & Recovery Summary',
          printableText,
          PETITION_PRINT_BODY_STYLE,
        );
        if (typeof printWin.print === 'function') printWin.print();
      } else if (typeof window.print === 'function') {
        window.print();
      }
    } catch {
      setFeedback({
        type: 'warn',
        text: 'Could not open a print window. Use the on-page printable summary below instead.',
      });
    }
  };

  const currentActor = { role: actorRole, jurisdictionLevel: actorScope };

  const applyRuleUpdate = (result, successMessage) => {
    saveRuleOverride(result.updatedRule.id, result.updatedRule);
    appendAuditEntry(result.auditEntry);
    setRuleOverrides(loadRuleOverrides());
    setAuditLog(loadAuditLog());
    setFeedback({ type: 'ok', text: successMessage });
  };

  const handleFlagSubmit = (event) => {
    event.preventDefault();
    if (!selectedRule) return;
    try {
      const result = flagRuleForReview(selectedRule, {
        nextStatus: flagStatus,
        reason: flagReason,
        actor: currentActor,
      });
      setFlagReason('');
      applyRuleUpdate(result, `Flagged "${selectedRule.title}" as "${flagStatus}" and logged audit entry.`);
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    }
  };

  const handleAddReviewerNote = (event) => {
    event.preventDefault();
    if (!selectedRule) return;
    try {
      const result = addReviewerNote(selectedRule, {
        note: reviewerNoteText,
        actor: currentActor,
      });
      setReviewerNoteText('');
      applyRuleUpdate(result, `Saved reviewer note on "${selectedRule.title}".`);
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    }
  };

  const handleAddAmendment = (event) => {
    event.preventDefault();
    if (!selectedRule) return;
    try {
      const result = appendRuleAmendment(selectedRule, {
        version: amendVersion,
        summary: amendSummary,
        sourceUrl: amendUrl || selectedRule.sourceUrl,
        actor: currentActor,
      });
      setAmendVersion('');
      setAmendSummary('');
      setAmendUrl('');
      applyRuleUpdate(
        result,
        `Recorded amendment v${result.updatedRule.version} and marked previous verified version as superseded.`,
      );
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    }
  };

  return (
    <main className="scrr-workspace" aria-labelledby="scrr-page-title">
      <nav className="scrr-back-links" aria-label="Related receipt pages">
        <a href="/submission-receipts">Submission Receipts</a>
        <a href="/fee-receipt-directory">Fee &amp; Receipt Directory</a>
        <a href="/services">Service Directory</a>
      </nav>

      <header className="scrr-header">
        <p className="scrr-kicker">Independent civic-information workspace</p>
        <h1 id="scrr-page-title">
          Government Service Centre Transaction Receipt &amp; Failed Application Recovery
        </h1>
        <p className="scrr-lead">
          Preserve transaction references, tell failed attempts apart from pending submissions,
          check jurisdiction-specific official portals, and keep a redacted summary for follow-up.
        </p>
      </header>

      <section className="scrr-callout scrr-callout--info" role="note" aria-label="Platform boundary notice">
        <strong>Independent guidance — not a government authority:</strong> Civic Help Setu never
        submits applications, checks live portal status, makes eligibility or refund decisions,
        or guarantees outcomes. Always confirm status, deadlines, fees, and contacts directly with
        the issuing authority.
      </section>

      <section className="scrr-callout scrr-callout--warn" role="note" aria-label="Privacy protection notice">
        <strong>Do not enter sensitive data:</strong> Never enter passwords, OTPs, PINs, bank
        account/card numbers, UPI IDs, full Aadhaar/PAN/Voter ID/passport numbers, emails, or phone
        numbers. References are masked locally before saving or printing.
      </section>

      {isOffline && (
        <div className="scrr-callout scrr-callout--warn" role="status" aria-live="polite">
          <strong>Offline mode active:</strong> You can still review saved local drafts, triage
          indicators, and checklists. Official portal links require an internet connection when you
          are ready to check live status.
        </div>
      )}

      {viewState === 'loading' && (
        <section className="scrr-card" role="status" aria-busy="true" aria-live="polite">
          <h2>Loading recovery records…</h2>
          <p className="scrr-hint">Preparing jurisdiction rules and local drafts.</p>
        </section>
      )}

      {viewState === 'error' && (
        <section className="scrr-card scrr-callout--danger" role="alert">
          <h2>Unable to load recovery records</h2>
          <p>A local read error interrupted loading. Your saved browser drafts are not deleted.</p>
          <button type="button" className="scrr-btn scrr-btn--primary" onClick={handleRetry}>
            Retry loading
          </button>
        </section>
      )}

      {viewState === 'ready' && (
        <>
          <div className="scrr-tablist" role="tablist" aria-label="Receipt recovery workspace sections">
            {TABS.map((tab, index) => (
              <button
                key={tab.id}
                ref={(el) => { tabRefs.current[index] = el; }}
                type="button"
                role="tab"
                id={`scrr-tab-${tab.id}`}
                aria-selected={activeTab === tab.id}
                aria-controls={`scrr-panel-${tab.id}`}
                tabIndex={activeTab === tab.id ? 0 : -1}
                className="scrr-tab"
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {feedback && (
            <div
              role={feedback.type === 'danger' ? 'alert' : 'status'}
              aria-live={feedback.type === 'danger' ? 'assertive' : 'polite'}
              className={`scrr-callout scrr-callout--${getToneClass(feedback.type)}`}
            >
              {feedback.text}
            </div>
          )}

          {activeTab === 'journey' && (
            <section
              id="scrr-panel-journey"
              role="tabpanel"
              aria-labelledby="scrr-tab-journey"
            >
              <div className="scrr-card">
                <h2>Failed vs. Pending Submission Check (Self-Reported)</h2>
                <p className="scrr-hint">
                  Answer based only on your slip or screen message. This does not check a live
                  government server.
                </p>
                <div className="scrr-grid-2">
                  {[
                    ['gotAcknowledgement', 'I received an acknowledgement slip or reference ID'],
                    ['paymentDebited', 'Money was paid or debited from my account'],
                    ['sawErrorMessage', 'I saw a timeout, network, or submission error message'],
                    ['markedRejected', 'The portal or centre explicitly marked it rejected/returned'],
                  ].map(([key, label]) => (
                    <label key={key} className="scrr-checklist-label">
                      <input
                        type="checkbox"
                        className="scrr-checkbox"
                        checked={triageInputs[key]}
                        onChange={(event) =>
                          setTriageInputs((prev) => ({
                            ...prev,
                            [key]: event.target.checked,
                          }))
                        }
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>

                <div
                  className={`scrr-callout scrr-callout--${getToneClass(triage.tone)}`}
                  role="status"
                  aria-live="polite"
                >
                  <div className="scrr-badge-row">
                    <span className={`scrr-badge scrr-badge--${getToneClass(triage.tone)}`}>
                      {triage.label}
                    </span>
                    <span className="scrr-badge scrr-badge--muted">Not live official status</span>
                  </div>
                  <p style={{ margin: '0.25rem 0' }}>{triage.explanation}</p>
                  <p style={{ margin: '0.25rem 0' }}>
                    <strong>Suggested next step:</strong> {triage.safeNextAction}
                  </p>
                  <p className="scrr-hint" style={{ margin: 0 }}>{triage.disclaimer}</p>
                </div>
              </div>

              <div className="scrr-card">
                <h2>Guided 5-Step Recovery Journey</h2>
                <ol className="scrr-steps">
                  {JOURNEY_STEPS.map((step) => (
                    <li key={step.id}>
                      <strong>{step.title}:</strong> {step.summary}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="scrr-card">
                <h2>Required vs. Optional Evidence Checklist</h2>
                <p className="scrr-hint" role="status" aria-live="polite">
                  Progress: {checklistProgress.requiredDone} of {checklistProgress.requiredTotal} required items ready
                  {' · '}
                  {checklistProgress.optionalDone} of {checklistProgress.optionalTotal} optional items ready
                  ({checklistProgress.overallPercent}% overall)
                </p>
                <div
                  className="scrr-progress"
                  role="progressbar"
                  aria-label="Evidence checklist progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={checklistProgress.overallPercent}
                >
                  <div
                    className="scrr-progress-fill"
                    style={{ width: `${checklistProgress.overallPercent}%` }}
                  />
                </div>
                <ul className="scrr-checklist">
                  {EVIDENCE_CHECKLIST_ITEMS.map((item) => (
                    <li key={item.id} className="scrr-checklist-item">
                      <label className="scrr-checklist-label">
                        <input
                          type="checkbox"
                          className="scrr-checkbox"
                          checked={checkedEvidence.includes(item.id)}
                          onChange={() => toggleEvidence(item.id)}
                        />
                        <span>
                          <strong>{item.label}</strong>{' '}
                          <span className={`scrr-badge scrr-badge--${item.required ? 'scope' : 'muted'}`}>
                            {item.required ? 'Required' : 'Optional'}
                          </span>
                          <span className="scrr-hint" style={{ display: 'block', marginTop: '0.2rem' }}>
                            {item.plainLanguageTip}
                          </span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {activeTab === 'receipts' && (
            <section
              id="scrr-panel-receipts"
              role="tabpanel"
              aria-labelledby="scrr-tab-receipts"
            >
              <form className="scrr-card" onSubmit={handleSaveDraft} aria-label="Save redacted receipt draft">
                <h2>Save Transaction Reference Note (User-Entered &amp; Local Only)</h2>
                <p className="scrr-hint">
                  Entries saved here stay in your browser storage and are always labelled as
                  unofficial user-entered notes.
                </p>

                {livePiiScan.blocked && (
                  <div className="scrr-callout scrr-callout--danger" role="alert">
                    <strong>Sensitive data detected:</strong> {livePiiScan.labels.join(', ')}.
                    Remove credentials, OTPs, bank numbers, emails, phone numbers, or full identity
                    numbers before saving.
                  </div>
                )}

                {duplicateWarning && (
                  <div className="scrr-callout scrr-callout--warn" role="status">
                    {duplicateWarning}
                  </div>
                )}

                {jurisdictionMismatch.mismatch && (
                  <div className="scrr-callout scrr-callout--warn" role="status">
                    {jurisdictionMismatch.message}
                  </div>
                )}

                <div className="scrr-grid-2">
                  <div className="scrr-field">
                    <label className="scrr-label" htmlFor="scrr-service-name">Service name</label>
                    <input
                      id="scrr-service-name"
                      type="text"
                      className="scrr-input"
                      value={draftForm.serviceName}
                      onChange={(event) => setDraftForm((prev) => ({ ...prev, serviceName: event.target.value }))}
                      placeholder="e.g., Residence Certificate"
                      required
                    />
                  </div>
                  <div className="scrr-field">
                    <label className="scrr-label" htmlFor="scrr-centre-name">Service centre / portal name</label>
                    <input
                      id="scrr-centre-name"
                      type="text"
                      className="scrr-input"
                      value={draftForm.centreName}
                      onChange={(event) => setDraftForm((prev) => ({ ...prev, centreName: event.target.value }))}
                      placeholder="e.g., Ward Citizen Facilitation Desk"
                    />
                  </div>
                  <div className="scrr-field">
                    <label className="scrr-label" htmlFor="scrr-jurisdiction">Jurisdiction level</label>
                    <select
                      id="scrr-jurisdiction"
                      className="scrr-select"
                      value={draftForm.jurisdictionLevel}
                      onChange={(event) => setDraftForm((prev) => ({ ...prev, jurisdictionLevel: event.target.value }))}
                    >
                      {JURISDICTION_SCOPES.map((scope) => (
                        <option key={scope} value={scope}>{JURISDICTION_SCOPE_LABELS[scope]}</option>
                      ))}
                    </select>
                  </div>
                  <div className="scrr-field">
                    <label className="scrr-label" htmlFor="scrr-attempt-date">Date of attempt</label>
                    <input
                      id="scrr-attempt-date"
                      type="date"
                      className="scrr-input"
                      value={draftForm.attemptDate}
                      onChange={(event) => setDraftForm((prev) => ({ ...prev, attemptDate: event.target.value }))}
                      required
                    />
                  </div>
                  <div className="scrr-field">
                    <label className="scrr-label" htmlFor="scrr-ref">Transaction / token reference (auto-masked)</label>
                    <input
                      id="scrr-ref"
                      type="text"
                      className="scrr-input"
                      value={draftForm.transactionRef}
                      onChange={(event) => setDraftForm((prev) => ({ ...prev, transactionRef: event.target.value }))}
                      placeholder="e.g., ACK-2026-4418"
                    />
                  </div>
                  <div className="scrr-field">
                    <label className="scrr-label" htmlFor="scrr-payment-mode">Payment status / mode (no credentials)</label>
                    <select
                      id="scrr-payment-mode"
                      className="scrr-select"
                      value={draftForm.paymentMode}
                      onChange={(event) => setDraftForm((prev) => ({ ...prev, paymentMode: event.target.value }))}
                    >
                      <option value="unknown">Unknown / not checked yet</option>
                      <option value="none">No payment required or attempted</option>
                      <option value="cash_counter">Paid at authorised counter (slip)</option>
                      <option value="online_gateway">Official portal payment gateway</option>
                    </select>
                  </div>
                </div>

                <div className="scrr-grid-2" style={{ marginTop: '0.85rem' }}>
                  <div className="scrr-field">
                    <label className="scrr-label" htmlFor="scrr-error-msg">Short on-screen or slip wording (optional)</label>
                    <textarea
                      id="scrr-error-msg"
                      rows={2}
                      className="scrr-textarea"
                      value={draftForm.failureMessage}
                      onChange={(event) => setDraftForm((prev) => ({ ...prev, failureMessage: event.target.value }))}
                      placeholder="e.g., Payment gateway timed out before slip printed"
                    />
                  </div>
                  <div className="scrr-field">
                    <label className="scrr-label" htmlFor="scrr-note">Personal reminder note (unofficial)</label>
                    <textarea
                      id="scrr-note"
                      rows={2}
                      className="scrr-textarea"
                      value={draftForm.userNote}
                      onChange={(event) => setDraftForm((prev) => ({ ...prev, userNote: event.target.value }))}
                      placeholder="e.g., Operator asked to check back after reconciliation"
                    />
                  </div>
                </div>

                <div className="scrr-btn-row" style={{ marginTop: '0.9rem' }}>
                  <button type="submit" className="scrr-btn scrr-btn--primary">
                    {draftForm.id ? 'Update Draft' : 'Save Redacted Draft'}
                  </button>
                  <button
                    type="button"
                    className="scrr-btn"
                    onClick={() => {
                      setDraftForm({ ...EMPTY_DRAFT });
                      setDuplicateWarning(null);
                    }}
                  >
                    Clear Form
                  </button>
                  <button type="button" className="scrr-btn" onClick={handlePrintSummary}>
                    Print / Export Summary
                  </button>
                </div>
              </form>

              <div className="scrr-card">
                <h2>Saved Local Drafts ({drafts.length})</h2>
                {drafts.length === 0 ? (
                  <p className="scrr-empty">
                    No receipt drafts saved yet. Add a masked reference above to keep an offline
                    follow-up note.
                  </p>
                ) : (
                  <ul className="scrr-chronology">
                    {drafts.map((draft) => (
                      <li key={draft.id} className="scrr-chronology-item scrr-chronology-item--user">
                        <div className="scrr-badge-row">
                          <span className="scrr-badge scrr-badge--warn">User-entered (unofficial)</span>
                          <span className="scrr-badge scrr-badge--scope">
                            {JURISDICTION_SCOPE_LABELS[draft.jurisdictionLevel] || draft.jurisdictionLevel}
                          </span>
                        </div>
                        <strong>{draft.serviceName}</strong> — <code>{draft.transactionRefMasked}</code>
                        <div className="scrr-hint">
                          Date: {draft.attemptDate || 'Not recorded'}
                          {draft.centreName ? ` · Centre: ${draft.centreName}` : ''}
                        </div>
                        {draft.failureMessage && (
                          <p style={{ margin: '0.3rem 0' }}>
                            <strong>Reported wording:</strong> {draft.failureMessage}
                          </p>
                        )}
                        {draft.userNote && (
                          <p style={{ margin: '0.3rem 0' }}>
                            <strong>Personal note:</strong> {draft.userNote}
                          </p>
                        )}
                        <div className="scrr-btn-row scrr-no-print" style={{ marginTop: '0.45rem' }}>
                          <button type="button" className="scrr-btn" onClick={() => handleEditDraft(draft)}>
                            Edit Draft
                          </button>
                          <button type="button" className="scrr-btn scrr-btn--danger" onClick={() => handleDeleteDraft(draft.id)}>
                            Delete Draft
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="scrr-card">
                <h2>Separated Evidence Chronology</h2>
                <p className="scrr-hint">
                  Personal updates (amber border) are strictly separated from published official
                  source references (green border) and are never presented as official case status.
                </p>
                <ul className="scrr-chronology">
                  {chronology.map((entry) => {
                    const safeUrl = entry.sourceUrl ? inspectSourceUrl(entry.sourceUrl).safeUrl : '';
                    return (
                      <li
                        key={entry.id}
                        className={`scrr-chronology-item ${entry.isOfficial ? 'scrr-chronology-item--official' : 'scrr-chronology-item--user'}`}
                      >
                        <div className="scrr-badge-row">
                          <span className={`scrr-badge scrr-badge--${entry.isOfficial ? 'ok' : 'warn'}`}>
                            {entry.originLabel}
                          </span>
                          <span className="scrr-badge scrr-badge--muted">{entry.date || 'Date not recorded'}</span>
                        </div>
                        <strong>{entry.title}</strong>
                        <p style={{ margin: '0.25rem 0 0' }}>{entry.detail}</p>
                        {safeUrl && (
                          <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                            Open official source
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>

              {showPrintPreview && (
                <div className="scrr-card">
                  <h2>Printable Redacted Summary Preview</h2>
                  <pre className="scrr-print-preview">{printableText}</pre>
                </div>
              )}
            </section>
          )}

          {activeTab === 'rules' && (
            <section
              id="scrr-panel-rules"
              role="tabpanel"
              aria-labelledby="scrr-tab-rules"
            >
              <div className="scrr-card">
                <h2>Official Service Centres &amp; Jurisdiction-Separated Rules</h2>
                <p className="scrr-hint">
                  National, state, district, municipal, and agency-specific rules are kept separate.
                  Always check the verification badge and last-verified date before relying on a record.
                </p>
                <div className="scrr-grid-2">
                  <div className="scrr-field">
                    <label className="scrr-label" htmlFor="scrr-scope-filter">Filter by jurisdiction level</label>
                    <select
                      id="scrr-scope-filter"
                      className="scrr-select"
                      value={scopeFilter}
                      onChange={(event) => setScopeFilter(event.target.value)}
                    >
                      <option value="all">All jurisdiction levels (kept separated)</option>
                      {JURISDICTION_SCOPES.map((scope) => (
                        <option key={scope} value={scope}>{JURISDICTION_SCOPE_LABELS[scope]}</option>
                      ))}
                    </select>
                  </div>
                  <div className="scrr-field">
                    <label className="scrr-label" htmlFor="scrr-rule-search">Search authority or service</label>
                    <input
                      id="scrr-rule-search"
                      type="search"
                      className="scrr-input"
                      value={ruleQuery}
                      onChange={(event) => setRuleQuery(event.target.value)}
                      placeholder="e.g., CPGRAMS, Aaple Sarkar, UIDAI, MCD"
                    />
                  </div>
                </div>
                {duplicateRules.length > 0 && (
                  <div className="scrr-callout scrr-callout--warn" role="status">
                    Duplicate public rule record(s) detected ({duplicateRules.length}). Review in
                    the Review &amp; Audit Log tab.
                  </div>
                )}
              </div>

              {filteredRules.length === 0 ? (
                <div className="scrr-empty" role="status">
                  No official source records match your current filter.
                </div>
              ) : (
                groupedRules
                  .filter((group) => group.rules.length > 0)
                  .map((group) => (
                    <section key={group.level} className="scrr-rule-group" aria-labelledby={`scrr-group-${group.level}`}>
                      <h3 id={`scrr-group-${group.level}`} className="scrr-rule-group-title">
                        {group.label} ({group.rules.length})
                      </h3>
                      {group.rules.map((rule) => {
                        const freshness = evaluateRuleFreshness(rule, { now: evaluationNow });
                        const isSelected = selectedRule?.id === rule.id;
                        return (
                          <article key={rule.id} className="scrr-card">
                            <div className="scrr-badge-row">
                              <span className="scrr-badge scrr-badge--scope">{group.label}</span>
                              <span className={`scrr-badge scrr-badge--${getToneClass(freshness.meta.tone)}`}>
                                {freshness.meta.label}
                              </span>
                              <span className="scrr-badge scrr-badge--muted">v{rule.version}</span>
                              {freshness.isExpired && (
                                <span className="scrr-badge scrr-badge--warn">
                                  Expired ({freshness.ageDays}d old)
                                </span>
                              )}
                            </div>
                            <h4 style={{ margin: '0.2rem 0' }}>{rule.title}</h4>
                            <p className="scrr-hint" style={{ margin: '0.15rem 0 0.45rem' }}>
                              <strong>Issuing authority:</strong> {rule.issuingAuthority}
                              {' · '}
                              <strong>Jurisdiction:</strong> {rule.jurisdictionName}
                            </p>
                            <p style={{ margin: '0.25rem 0 0.5rem' }}>{rule.summary}</p>
                            <p className="scrr-hint" style={{ margin: '0 0 0.45rem' }}>
                              Published: {rule.publicationDate || 'Not recorded'}
                              {' · '}
                              Effective: {rule.effectiveDate || 'Not recorded'}
                              {' · '}
                              Last verified: {rule.lastVerifiedAt || 'Not recorded'}
                            </p>
                            <p style={{ margin: '0 0 0.5rem', fontSize: '0.9rem' }}>
                              <strong>Contact guidance:</strong> {rule.contactGuidance}
                            </p>
                            <p className="scrr-hint" style={{ margin: '0 0 0.5rem' }}>
                              <em>{rule.officialDisclaimer}</em>
                            </p>
                            <div className="scrr-btn-row">
                              {freshness.urlCheck.safeUrl ? (
                                <a
                                  href={freshness.urlCheck.safeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="scrr-btn"
                                >
                                  {rule.sourceLabel || 'Official Source'}
                                  {freshness.urlCheck.isOfficialDomain ? ' (.gov/.nic)' : ' (external)'}
                                </a>
                              ) : (
                                <span className="scrr-badge scrr-badge--warn">Source URL unavailable</span>
                              )}
                              <button
                                type="button"
                                className={`scrr-btn ${isSelected ? 'scrr-btn--primary' : ''}`}
                                onClick={() => setSelectedRuleId(rule.id)}
                                aria-pressed={isSelected}
                              >
                                {isSelected ? 'Selected for Summary' : 'Use in Summary & Review'}
                              </button>
                            </div>
                            <details style={{ marginTop: '0.7rem' }}>
                              <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                                Version &amp; amendment history ({rule.amendmentHistory?.length || 0})
                              </summary>
                              <ul className="scrr-history-list">
                                {(rule.amendmentHistory || []).map((hist) => (
                                  <li key={`${rule.id}-${hist.version}-${hist.date}`}>
                                    <strong>v{hist.version}</strong> ({hist.date}, {hist.status}): {hist.summary}
                                  </li>
                                ))}
                              </ul>
                            </details>
                          </article>
                        );
                      })}
                    </section>
                  ))
              )}
            </section>
          )}

          {activeTab === 'glossary' && (
            <section
              id="scrr-panel-glossary"
              role="tabpanel"
              aria-labelledby="scrr-tab-glossary"
            >
              <div className="scrr-card">
                <h2>Plain-Language Official Terminology Glossary</h2>
                <p className="scrr-hint">
                  Prepared with translation-ready keys so future language packs can localize each
                  term without losing source distinctions.
                </p>
                <div className="scrr-grid-2">
                  {PLAIN_LANGUAGE_GLOSSARY.map((item) => {
                    const source = item.sourceRefId
                      ? rules.find((rule) => rule.id === item.sourceRefId)
                      : null;
                    const safeUrl = source ? inspectSourceUrl(source.sourceUrl).safeUrl : '';
                    return (
                      <article key={item.term} className="scrr-card" style={{ marginBottom: 0 }}>
                        <div className="scrr-badge-row">
                          <span className={`scrr-badge scrr-badge--${item.guidanceType === 'verified_source_context' ? 'ok' : 'muted'}`}>
                            {item.guidanceType === 'verified_source_context'
                              ? 'Verified source context'
                              : 'General guidance'}
                          </span>
                        </div>
                        <h3 style={{ fontSize: '1rem', marginBottom: '0.3rem' }}>{item.term}</h3>
                        <p style={{ margin: '0 0 0.4rem' }}>{item.plainMeaning}</p>
                        {item.note && <p className="scrr-hint" style={{ margin: 0 }}>{item.note}</p>}
                        {safeUrl && (
                          <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                            Source: {source.sourceLabel || source.title}
                          </a>
                        )}
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'review' && (
            <section
              id="scrr-panel-review"
              role="tabpanel"
              aria-labelledby="scrr-tab-review"
            >
              <div className="scrr-card">
                <h2>Reviewer Controls &amp; Auditable Change History</h2>
                <p className="scrr-hint">
                  Public rule flags, reviewer notes, and amendments require an authorized role and
                  matching jurisdiction scope. Citizen role is read-only.
                </p>
                <div className="scrr-grid-2">
                  <div className="scrr-field">
                    <label className="scrr-label" htmlFor="scrr-actor-role">Simulated actor role</label>
                    <select
                      id="scrr-actor-role"
                      className="scrr-select"
                      value={actorRole}
                      onChange={(event) => setActorRole(event.target.value)}
                    >
                      <option value="citizen">Citizen (read-only)</option>
                      <option value="reviewer">Reviewer</option>
                      <option value="maintainer">Maintainer</option>
                      <option value="officer">Officer</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                  <div className="scrr-field">
                    <label className="scrr-label" htmlFor="scrr-actor-scope">Reviewer jurisdiction scope</label>
                    <select
                      id="scrr-actor-scope"
                      className="scrr-select"
                      value={actorScope}
                      onChange={(event) => setActorScope(event.target.value)}
                    >
                      <option value="all">All jurisdictions</option>
                      {JURISDICTION_SCOPES.map((scope) => (
                        <option key={scope} value={scope}>{JURISDICTION_SCOPE_LABELS[scope]}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="scrr-field" style={{ marginTop: '0.75rem' }}>
                  <label className="scrr-label" htmlFor="scrr-review-rule">Selected public rule record</label>
                  <select
                    id="scrr-review-rule"
                    className="scrr-select"
                    value={selectedRule?.id || ''}
                    onChange={(event) => setSelectedRuleId(event.target.value)}
                  >
                    {rules.map((rule) => (
                      <option key={rule.id} value={rule.id}>
                        [{JURISDICTION_SCOPE_LABELS[rule.jurisdictionLevel]}] {rule.title} (v{rule.version})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedRule && (
                <div className="scrr-grid-2">
                  <form className="scrr-card" onSubmit={handleFlagSubmit}>
                    <h3>Flag Source Status for Review</h3>
                    <div className="scrr-field">
                      <label className="scrr-label" htmlFor="scrr-flag-status">Verification status</label>
                      <select
                        id="scrr-flag-status"
                        className="scrr-select"
                        value={flagStatus}
                        onChange={(event) => setFlagStatus(event.target.value)}
                      >
                        {VERIFICATION_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {VERIFICATION_STATUS_META[status].label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="scrr-field" style={{ marginTop: '0.6rem' }}>
                      <label className="scrr-label" htmlFor="scrr-flag-reason">Reason (no personal data)</label>
                      <input
                        id="scrr-flag-reason"
                        type="text"
                        className="scrr-input"
                        value={flagReason}
                        onChange={(event) => setFlagReason(event.target.value)}
                        placeholder="e.g., Portal circular updated on official site"
                      />
                    </div>
                    <button type="submit" className="scrr-btn scrr-btn--primary" style={{ marginTop: '0.7rem' }}>
                      Apply Review Flag
                    </button>
                  </form>

                  <form className="scrr-card" onSubmit={handleAddReviewerNote}>
                    <h3>Add Reviewer Note</h3>
                    <div className="scrr-field">
                      <label className="scrr-label" htmlFor="scrr-reviewer-note">Note (no personal data)</label>
                      <textarea
                        id="scrr-reviewer-note"
                        rows={3}
                        className="scrr-textarea"
                        value={reviewerNoteText}
                        onChange={(event) => setReviewerNoteText(event.target.value)}
                        placeholder="Internal provenance note for maintainers"
                      />
                    </div>
                    <button type="submit" className="scrr-btn" style={{ marginTop: '0.7rem' }}>
                      Save Reviewer Note
                    </button>
                  </form>
                </div>
              )}

              {selectedRule && (
                <form className="scrr-card" onSubmit={handleAddAmendment}>
                  <h3>Record New Version / Amendment</h3>
                  <div className="scrr-grid-2">
                    <div className="scrr-field">
                      <label className="scrr-label" htmlFor="scrr-amend-version">New version label</label>
                      <input
                        id="scrr-amend-version"
                        type="text"
                        className="scrr-input"
                        value={amendVersion}
                        onChange={(event) => setAmendVersion(event.target.value)}
                        placeholder="e.g., 2.2"
                      />
                    </div>
                    <div className="scrr-field">
                      <label className="scrr-label" htmlFor="scrr-amend-url">Official source URL</label>
                      <input
                        id="scrr-amend-url"
                        type="url"
                        className="scrr-input"
                        value={amendUrl}
                        onChange={(event) => setAmendUrl(event.target.value)}
                        placeholder={selectedRule.sourceUrl}
                      />
                    </div>
                  </div>
                  <div className="scrr-field" style={{ marginTop: '0.6rem' }}>
                    <label className="scrr-label" htmlFor="scrr-amend-summary">Amendment summary</label>
                    <textarea
                      id="scrr-amend-summary"
                      rows={2}
                      className="scrr-textarea"
                      value={amendSummary}
                      onChange={(event) => setAmendSummary(event.target.value)}
                      placeholder="Summarize what changed in the official published rule"
                    />
                  </div>
                  <button type="submit" className="scrr-btn scrr-btn--primary" style={{ marginTop: '0.7rem' }}>
                    Record Amendment
                  </button>
                </form>
              )}

              <div className="scrr-card">
                <h2>Auditable Change History ({auditLog.length})</h2>
                {auditLog.length === 0 ? (
                  <p className="scrr-empty">
                    No local review mutations recorded yet. Public catalog updates appear here
                    with role, jurisdiction, version, and redacted summaries.
                  </p>
                ) : (
                  <ul className="scrr-history-list">
                    {auditLog.map((entry) => (
                      <li key={entry.id}>
                        <strong>{entry.action}</strong> on <code>{entry.ruleId}</code>
                        {entry.version ? ` (v${entry.version})` : ''} — {entry.actorRole}
                        {entry.jurisdictionLevel ? ` [${entry.jurisdictionLevel}]` : ''}
                        {' · '}
                        <span>{entry.timestamp}</span>: {entry.summary}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
