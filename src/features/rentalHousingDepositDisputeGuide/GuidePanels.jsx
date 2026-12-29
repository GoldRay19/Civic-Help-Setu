/**
 * @file GuidePanels.jsx
 * @description Accessible, modular panels for the Rental Housing Deposit Dispute
 * and Tenant Grievance Guide (#7312): deduction ledger, tenancy term review,
 * state-law comparison, evidence checklist & grievance draft, follow-up log,
 * escalation ladder, source freshness directory, gap reporting, and glossary.
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DEDUCTION_CATEGORY_META,
  ESCALATION_LADDER,
  EVIDENCE_CHECKLIST,
  FOLLOW_UP_STAGE_META,
  STATE_PROFILES,
  TENANCY_TERM_QUESTIONS,
  getSourceById,
} from './catalog.js';
import {
  buildGrievanceDraft,
  buildSourceCorrectionDraft,
  evaluateSourceFreshness,
  exportLedgerCsv,
  exportLedgerJson,
  reviewTenancyTerms,
  summarizeOfficialSources,
} from './engine.js';
import { containsSensitiveIdentifier, redactHousingText } from './privacy.js';
import {
  MAX_DEDUCTION_ITEMS,
  MAX_FOLLOW_UP_ENTRIES,
  validateCorrectionDraft,
  validateDeductionItem,
  validateFollowUpEntry,
} from './schema.js';
import { GLOSSARY_TERMS } from './translations.js';

function downloadText(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(href);
}

export function SourceLinkCard({ source, referenceDate }) {
  const freshness = source?.freshness || evaluateSourceFreshness(source, referenceDate);
  const badgeClass = `rhd-badge rhd-badge--${freshness.status}`;

  return (
    <article className="rhd-source-card">
      <div className="rhd-source-card__top">
        <strong>{source?.title || 'Untitled source'}</strong>
        <span className={badgeClass}>{freshness.badgeLabel}</span>
      </div>
      <p className="rhd-hint">
        <strong>Authority:</strong> {source?.authority || 'Not specified'} ·{' '}
        <strong>Jurisdiction:</strong> {source?.jurisdiction || 'Not specified'} ·{' '}
        <strong>Last verified:</strong> {source?.lastVerifiedDate || 'Not recorded'}
      </p>
      {source?.dataKind === 'illustrative_edge_case' && (
        <p className="rhd-hint">
          <span className="rhd-badge rhd-badge--illustrative">
            Illustrative edge case — not live official authority
          </span>
        </p>
      )}
      {source?.scope && <p>{source.scope}</p>}
      {freshness.warning && (
        <p className="rhd-error-text" role="status">
          Warning: {freshness.warning}
        </p>
      )}
      {source?.notes && <p className="rhd-hint">{source.notes}</p>}
      {freshness.safeUrl ? (
        <p>
          <a href={freshness.safeUrl} target="_blank" rel="noopener noreferrer">
            Open official portal ({freshness.safeUrl})
          </a>
        </p>
      ) : (
        <p className="rhd-hint">No verified HTTPS link available.</p>
      )}
    </article>
  );
}

export function DeductionLedgerPanel({
  totalDepositInput,
  onTotalDepositChange,
  monthlyRentInput,
  onMonthlyRentChange,
  deductions,
  onAddDeduction,
  onRemoveDeduction,
  onToggleDeductionStatus,
  ledger,
  route,
  referenceDate,
}) {
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('normal_wear_and_tear');
  const [tenantStatus, setTenantStatus] = useState('disputed');
  const [hasWrittenInvoice, setHasWrittenInvoice] = useState(false);
  const [hasBeforeAfterPhoto, setHasBeforeAfterPhoto] = useState(false);
  const [claimDate, setClaimDate] = useState('');
  const [note, setNote] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    setStatusMessage('');
    if (deductions.length >= MAX_DEDUCTION_ITEMS) {
      setFormErrors({ form: `Limit of ${MAX_DEDUCTION_ITEMS} deduction items reached.` });
      return;
    }
    const result = validateDeductionItem({
      label,
      amount,
      category,
      tenantStatus,
      hasWrittenInvoice,
      hasBeforeAfterPhoto,
      claimDate,
      note,
    });
    if (!result.valid) {
      setFormErrors(result.errors);
      return;
    }
    const hadSensitive =
      containsSensitiveIdentifier(result.normalized.label) ||
      containsSensitiveIdentifier(result.normalized.note);

    onAddDeduction({
      ...result.normalized,
      id: `ded-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      label: redactHousingText(result.normalized.label, { max: 140, multiline: false }),
      note: redactHousingText(result.normalized.note, { max: 300 }),
    });
    setLabel('');
    setAmount('');
    setClaimDate('');
    setNote('');
    setHasWrittenInvoice(false);
    setHasBeforeAfterPhoto(false);
    setFormErrors({});
    setStatusMessage(
      hadSensitive
        ? 'Deduction item added. Potential personal identifiers were automatically redacted.'
        : 'Deduction item added to your local ledger.'
    );
  }

  return (
    <section className="rhd-panel" aria-labelledby="rhd-deductions-heading">
      <h2 id="rhd-deductions-heading">Deposit Deduction Ledger</h2>
      <p>
        Record your total security deposit, monthly rent (optional), and each claimed deduction.
        Amounts are calculated locally without implying legal entitlement or outcome guarantees.
      </p>

      <div className="rhd-grid">
        <div className="rhd-field">
          <label htmlFor="rhd-total-deposit">Total security deposit paid (₹)</label>
          <input
            id="rhd-total-deposit"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={totalDepositInput}
            onChange={(e) => onTotalDepositChange(e.target.value)}
            placeholder="e.g. 50000"
          />
        </div>
        <div className="rhd-field">
          <label htmlFor="rhd-monthly-rent">Monthly rent (₹, optional)</label>
          <input
            id="rhd-monthly-rent"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={monthlyRentInput}
            onChange={(e) => onMonthlyRentChange(e.target.value)}
            placeholder="e.g. 18000"
          />
        </div>
      </div>

      {ledger.validationWarnings.length > 0 && (
        <div className="rhd-banner rhd-banner--warning" role="alert">
          <strong>Check entered figures:</strong>
          <ul className="rhd-list">
            {ledger.validationWarnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="rhd-stats" aria-label="Calculated deposit summary">
        <div className="rhd-stat-card">
          <div className="rhd-stat-card__label">Total deposit entered</div>
          <div className="rhd-stat-card__value">
            {ledger.totalDeposit !== null ? `₹${ledger.totalDeposit}` : 'Not entered'}
          </div>
        </div>
        <div className="rhd-stat-card">
          <div className="rhd-stat-card__label">Total claimed deductions</div>
          <div className="rhd-stat-card__value">₹{ledger.totalClaimed}</div>
        </div>
        <div className="rhd-stat-card">
          <div className="rhd-stat-card__label">Disputed amount</div>
          <div className="rhd-stat-card__value">₹{ledger.disputedAmount}</div>
        </div>
        <div className="rhd-stat-card">
          <div className="rhd-stat-card__label">Awaiting proof</div>
          <div className="rhd-stat-card__value">₹{ledger.needsProofAmount}</div>
        </div>
        <div className="rhd-stat-card">
          <div className="rhd-stat-card__label">Balance after accepted</div>
          <div className="rhd-stat-card__value">
            {ledger.netExpectedAfterAccepted !== null
              ? `₹${ledger.netExpectedAfterAccepted}`
              : '—'}
          </div>
        </div>
      </div>

      <p className="rhd-hint">{ledger.capComparisonNote}</p>

      <h3>Add a claimed deduction</h3>
      <form onSubmit={handleSubmit} noValidate>
        {formErrors.form && (
          <p className="rhd-error-text" role="alert">
            {formErrors.form}
          </p>
        )}
        <div className="rhd-grid">
          <div className="rhd-field">
            <label htmlFor="rhd-ded-label">Deduction description</label>
            <input
              id="rhd-ded-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Full apartment repainting charge"
              aria-invalid={Boolean(formErrors.label)}
              aria-describedby={formErrors.label ? 'rhd-ded-label-err' : undefined}
            />
            {formErrors.label && (
              <p id="rhd-ded-label-err" className="rhd-error-text" role="alert">
                {formErrors.label}
              </p>
            )}
          </div>
          <div className="rhd-field">
            <label htmlFor="rhd-ded-amount">Amount claimed (₹)</label>
            <input
              id="rhd-ded-amount"
              type="number"
              min="0.01"
              step="0.01"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 12000"
              aria-invalid={Boolean(formErrors.amount)}
              aria-describedby={formErrors.amount ? 'rhd-ded-amount-err' : undefined}
            />
            {formErrors.amount && (
              <p id="rhd-ded-amount-err" className="rhd-error-text" role="alert">
                {formErrors.amount}
              </p>
            )}
          </div>
          <div className="rhd-field">
            <label htmlFor="rhd-ded-category">Category</label>
            <select
              id="rhd-ded-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {Object.entries(DEDUCTION_CATEGORY_META).map(([key, meta]) => (
                <option key={key} value={key}>
                  {meta.label}
                </option>
              ))}
            </select>
          </div>
          <div className="rhd-field">
            <label htmlFor="rhd-ded-status">Your position</label>
            <select
              id="rhd-ded-status"
              value={tenantStatus}
              onChange={(e) => setTenantStatus(e.target.value)}
            >
              <option value="disputed">Disputed</option>
              <option value="needs_proof">Needs written bill/proof</option>
              <option value="accepted">Accepted (undisputed)</option>
            </select>
          </div>
          <div className="rhd-field">
            <label htmlFor="rhd-ded-date">Claim date (optional)</label>
            <input
              id="rhd-ded-date"
              type="date"
              value={claimDate}
              onChange={(e) => setClaimDate(e.target.value)}
              aria-invalid={Boolean(formErrors.claimDate)}
            />
            {formErrors.claimDate && (
              <p className="rhd-error-text" role="alert">
                {formErrors.claimDate}
              </p>
            )}
          </div>
          <div className="rhd-field">
            <label htmlFor="rhd-ded-note">Short factual note (optional, no PII)</label>
            <input
              id="rhd-ded-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. No bill shared with move-out message"
            />
          </div>
        </div>

        <label className="rhd-checkbox-row">
          <input
            type="checkbox"
            checked={hasWrittenInvoice}
            onChange={(e) => setHasWrittenInvoice(e.target.checked)}
          />
          <span>Landlord provided a written invoice / receipt for this item</span>
        </label>
        <label className="rhd-checkbox-row">
          <input
            type="checkbox"
            checked={hasBeforeAfterPhoto}
            onChange={(e) => setHasBeforeAfterPhoto(e.target.checked)}
          />
          <span>Dated move-in vs move-out comparison photos exist for this item</span>
        </label>

        <div className="rhd-actions">
          <button type="submit" className="rhd-btn">
            Add deduction item
          </button>
          <button
            type="button"
            className="rhd-btn rhd-btn--secondary"
            disabled={ledger.annotatedItems.length === 0}
            onClick={() =>
              downloadText(
                `deposit-deduction-ledger-${referenceDate}.csv`,
                exportLedgerCsv(ledger.annotatedItems, route.stateLabel),
                'text/csv;charset=utf-8'
              )
            }
          >
            Export CSV (safe)
          </button>
          <button
            type="button"
            className="rhd-btn rhd-btn--secondary"
            onClick={() =>
              downloadText(
                `deposit-deduction-ledger-${referenceDate}.json`,
                exportLedgerJson({ route, ledger }),
                'application/json;charset=utf-8'
              )
            }
          >
            Export JSON
          </button>
        </div>

        {statusMessage && (
          <p className="rhd-banner rhd-banner--success" role="status" aria-live="polite">
            {statusMessage}
          </p>
        )}
      </form>

      <h3>Logged deductions ({ledger.annotatedItems.length})</h3>
      {ledger.annotatedItems.length === 0 ? (
        <EmptyState
          title="No deductions logged yet"
          message="Add any deduction items claimed by the landlord (such as repainting, repairs, or unpaid utility bills) to flag missing proof and calculate balances."
          compact
        />
      ) : (
        <div className="rhd-table-wrap">
          <table className="rhd-table">
            <thead>
              <tr>
                <th scope="col">Item & review flags</th>
                <th scope="col">Category</th>
                <th scope="col">Amount (₹)</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {ledger.annotatedItems.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.label}</strong>
                    {item.claimDate && <div className="rhd-hint">Date: {item.claimDate}</div>}
                    {item.note && <div className="rhd-hint">{item.note}</div>}
                    {item.flags.map((flag) => (
                      <span key={flag} className="rhd-flag-chip">
                        {flag}
                      </span>
                    ))}
                  </td>
                  <td>{item.categoryLabel}</td>
                  <td>₹{item.amount}</td>
                  <td>
                    <label className="rhd-hint" htmlFor={`status-${item.id}`}>
                      Position
                    </label>
                    <select
                      id={`status-${item.id}`}
                      value={item.tenantStatus}
                      onChange={(e) => onToggleDeductionStatus(item.id, e.target.value)}
                    >
                      <option value="disputed">Disputed</option>
                      <option value="needs_proof">Needs proof</option>
                      <option value="accepted">Accepted</option>
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="rhd-btn rhd-btn--secondary"
                      onClick={() => onRemoveDeduction(item.id)}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function TenancyTermsPanel({ termAnswers, onTermAnswerChange, selectedStateId }) {
  const review = useMemo(() => reviewTenancyTerms(termAnswers), [termAnswers]);

  return (
    <section className="rhd-panel" aria-labelledby="rhd-terms-heading">
      <h2 id="rhd-terms-heading">Tenancy Terms Review & State-Law Differences</h2>
      <p>
        Check whether your agreement covers common deposit clauses. Results highlight potential
        documentation gaps — they are not a legal validity ruling.
      </p>

      <div className="rhd-stats">
        <div className="rhd-stat-card">
          <div className="rhd-stat-card__label">Readiness</div>
          <div className="rhd-stat-card__value">{review.readinessLabel}</div>
        </div>
        <div className="rhd-stat-card">
          <div className="rhd-stat-card__label">Confirmed</div>
          <div className="rhd-stat-card__value">
            {review.confirmedCount} / {review.totalQuestions}
          </div>
        </div>
        <div className="rhd-stat-card">
          <div className="rhd-stat-card__label">Gaps flagged</div>
          <div className="rhd-stat-card__value">{review.gapCount}</div>
        </div>
      </div>

      {TENANCY_TERM_QUESTIONS.map((q) => {
        const value = termAnswers[q.id] || 'unsure';
        return (
          <fieldset key={q.id} className="rhd-source-card">
            <legend>
              <strong>{q.label}</strong>
            </legend>
            <p className="rhd-hint">Clause to check: {q.clauseHint}</p>
            <div className="rhd-actions">
              {[
                ['yes', 'Yes, clearly stated'],
                ['no', 'No / missing'],
                ['unsure', 'Unsure — need to check'],
              ].map(([optVal, optLabel]) => (
                <label key={optVal} className="rhd-checkbox-row">
                  <input
                    type="radio"
                    name={`term-${q.id}`}
                    value={optVal}
                    checked={value === optVal}
                    onChange={() => onTermAnswerChange(q.id, optVal)}
                  />
                  <span>{optLabel}</span>
                </label>
              ))}
            </div>
            {value === 'no' && <p className="rhd-error-text">{q.riskIfNo}</p>}
          </fieldset>
        );
      })}

      <h3>State-by-State Tenancy Law Differences</h3>
      <p className="rhd-hint">
        Housing and tenancy are State subjects in India. The central Model Tenancy Act, 2021 is
        advisory only until a State enacts or adapts it.
      </p>
      <div className="rhd-table-wrap">
        <table className="rhd-table">
          <thead>
            <tr>
              <th scope="col">State / UT</th>
              <th scope="col">Framework</th>
              <th scope="col">Primary Route</th>
              <th scope="col">Deposit Cap Caveat</th>
            </tr>
          </thead>
          <tbody>
            {STATE_PROFILES.map((st) => (
              <tr
                key={st.id}
                aria-current={st.id === selectedStateId ? 'true' : undefined}
              >
                <td>
                  <strong>{st.label}</strong>
                  {st.id === selectedStateId && (
                    <div className="rhd-hint">Selected jurisdiction</div>
                  )}
                </td>
                <td>{st.statuteName}</td>
                <td>{st.authorityRoute}</td>
                <td>{st.mtaCapNote}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function EvidenceAndDraftPanel({
  route,
  ledger,
  termAnswers,
  checkedEvidenceIds,
  onToggleEvidence,
  referenceDate,
}) {
  const [summaryNote, setSummaryNote] = useState('');
  const [copyStatus, setCopyStatus] = useState('');

  const termReview = useMemo(() => reviewTenancyTerms(termAnswers), [termAnswers]);
  const draft = useMemo(
    () =>
      buildGrievanceDraft({
        route,
        ledger,
        termReview,
        checkedEvidenceIds,
        summaryNote,
        noticeDate: referenceDate,
      }),
    [route, ledger, termReview, checkedEvidenceIds, summaryNote, referenceDate]
  );

  const prioritySet = useMemo(() => new Set(route.priorityEvidenceIds || []), [route]);
  const checkedCount = checkedEvidenceIds.length;
  const requiredItems = EVIDENCE_CHECKLIST.filter((i) => i.required);
  const requiredChecked = requiredItems.filter((i) => checkedEvidenceIds.includes(i.id)).length;

  async function handleCopy() {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(draft);
        setCopyStatus('Privacy-safe draft copied to clipboard.');
      } else {
        setCopyStatus('Clipboard unavailable here — select and copy text from the box below.');
      }
    } catch {
      setCopyStatus('Could not copy automatically — select and copy text from the box below.');
    }
  }

  return (
    <section className="rhd-panel" aria-labelledby="rhd-evidence-heading">
      <h2 id="rhd-evidence-heading">Evidence Checklist & Privacy-Safe Grievance Draft</h2>
      <p>
        Tick records you already hold privately (do not upload IDs or scans). Priority items for{' '}
        <strong>{route.disputeLabel}</strong> are highlighted.
      </p>

      <div className="rhd-stats">
        <div className="rhd-stat-card">
          <div className="rhd-stat-card__label">Total checked</div>
          <div className="rhd-stat-card__value">
            {checkedCount} / {EVIDENCE_CHECKLIST.length}
          </div>
        </div>
        <div className="rhd-stat-card">
          <div className="rhd-stat-card__label">Core items checked</div>
          <div className="rhd-stat-card__value">
            {requiredChecked} / {requiredItems.length}
          </div>
        </div>
      </div>

      <div>
        {EVIDENCE_CHECKLIST.map((item) => {
          const isPriority = prioritySet.has(item.id);
          return (
            <label key={item.id} className="rhd-checkbox-row">
              <input
                type="checkbox"
                checked={checkedEvidenceIds.includes(item.id)}
                onChange={() => onToggleEvidence(item.id)}
              />
              <span>
                <strong>{item.label}</strong>{' '}
                {isPriority && <span className="rhd-flag-chip">Priority for this dispute</span>}
                {item.required && <span className="rhd-hint"> (Recommended core record)</span>}
                <div className="rhd-hint">{item.tip}</div>
              </span>
            </label>
          );
        })}
      </div>

      <h3>Optional factual summary for the draft</h3>
      <div className="rhd-field">
        <label htmlFor="rhd-draft-note">
          Short factual summary (personal IDs, phones, bank/UPI numbers & flat numbers are auto-redacted)
        </label>
        <textarea
          id="rhd-draft-note"
          rows={3}
          value={summaryNote}
          onChange={(e) => setSummaryNote(e.target.value)}
          placeholder="e.g. Keys returned in person with final electricity reading photographed. Awaiting itemized statement."
        />
      </div>

      {containsSensitiveIdentifier(summaryNote) && (
        <p className="rhd-banner rhd-banner--warning" role="status">
          Sensitive-looking text detected (such as phone, email, ID, bank/UPI, or unit number) — it
          is automatically redacted in the draft preview below.
        </p>
      )}

      <h3>Draft preview (not submitted anywhere)</h3>
      <pre className="rhd-pre" aria-label="Generated grievance draft preview">
        {draft}
      </pre>

      <div className="rhd-actions">
        <button type="button" className="rhd-btn" onClick={handleCopy}>
          Copy draft
        </button>
        <button
          type="button"
          className="rhd-btn rhd-btn--secondary"
          onClick={() =>
            downloadText(
              `deposit-grievance-draft-${referenceDate}.txt`,
              draft,
              'text/plain;charset=utf-8'
            )
          }
        >
          Download draft (.txt)
        </button>
      </div>
      {copyStatus && (
        <p className="rhd-banner rhd-banner--success" role="status" aria-live="polite">
          {copyStatus}
        </p>
      )}
    </section>
  );
}

export function FollowUpLogPanel({
  entries,
  onAddEntry,
  onUpdateStage,
  onRemoveEntry,
  referenceDate,
}) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(referenceDate);
  const [stage, setStage] = useState('written_demand_sent');
  const [forum, setForum] = useState('');
  const [nextCheckDate, setNextCheckDate] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    setFeedback('');
    if (entries.length >= MAX_FOLLOW_UP_ENTRIES) {
      setErrors({ form: `Maximum of ${MAX_FOLLOW_UP_ENTRIES} follow-up entries reached.` });
      return;
    }
    const result = validateFollowUpEntry({
      title,
      date,
      stage,
      forum,
      nextCheckDate,
      notes,
    });
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    onAddEntry({
      ...result.normalized,
      id: `flw-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: redactHousingText(result.normalized.title, { max: 140, multiline: false }),
      forum: redactHousingText(result.normalized.forum, { max: 120, multiline: false }),
      notes: redactHousingText(result.normalized.notes, { max: 400 }),
    });
    setTitle('');
    setForum('');
    setNextCheckDate('');
    setNotes('');
    setErrors({});
    setFeedback('Follow-up milestone logged locally (no external tracking or submission).');
  }

  return (
    <section className="rhd-panel" aria-labelledby="rhd-followup-heading">
      <h2 id="rhd-followup-heading">Local Follow-Up & Mediation Log</h2>
      <p>
        Track your own milestones (demand sent, reply received, DLSA mediation requested). This does
        not connect to any live government or court system.
      </p>

      <form onSubmit={handleSubmit} noValidate>
        {errors.form && (
          <p className="rhd-error-text" role="alert">
            {errors.form}
          </p>
        )}
        <div className="rhd-grid">
          <div className="rhd-field">
            <label htmlFor="rhd-flw-title">Milestone title</label>
            <input
              id="rhd-flw-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Sent written deposit accounting request"
              aria-invalid={Boolean(errors.title)}
            />
            {errors.title && (
              <p className="rhd-error-text" role="alert">
                {errors.title}
              </p>
            )}
          </div>
          <div className="rhd-field">
            <label htmlFor="rhd-flw-date">Date</label>
            <input
              id="rhd-flw-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-invalid={Boolean(errors.date)}
            />
            {errors.date && (
              <p className="rhd-error-text" role="alert">
                {errors.date}
              </p>
            )}
          </div>
          <div className="rhd-field">
            <label htmlFor="rhd-flw-stage">Stage</label>
            <select
              id="rhd-flw-stage"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
            >
              {Object.entries(FOLLOW_UP_STAGE_META).map(([key, meta]) => (
                <option key={key} value={key}>
                  {meta.label}
                </option>
              ))}
            </select>
          </div>
          <div className="rhd-field">
            <label htmlFor="rhd-flw-forum">Channel / forum (optional)</label>
            <input
              id="rhd-flw-forum"
              type="text"
              value={forum}
              onChange={(e) => setForum(e.target.value)}
              placeholder="e.g. Registered post / DLSA office"
            />
          </div>
          <div className="rhd-field">
            <label htmlFor="rhd-flw-next">Next check date (optional)</label>
            <input
              id="rhd-flw-next"
              type="date"
              value={nextCheckDate}
              onChange={(e) => setNextCheckDate(e.target.value)}
            />
            {errors.nextCheckDate && (
              <p className="rhd-error-text" role="alert">
                {errors.nextCheckDate}
              </p>
            )}
          </div>
          <div className="rhd-field">
            <label htmlFor="rhd-flw-notes">Notes (optional, auto-redacted)</label>
            <input
              id="rhd-flw-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Keep brief and factual; no reference IDs or PII"
            />
          </div>
        </div>
        <div className="rhd-actions">
          <button type="submit" className="rhd-btn">
            Add follow-up entry
          </button>
        </div>
        {feedback && (
          <p className="rhd-banner rhd-banner--success" role="status" aria-live="polite">
            {feedback}
          </p>
        )}
      </form>

      <h3>Timeline ({entries.length})</h3>
      {entries.length === 0 ? (
        <EmptyState
          title="No follow-up milestones logged"
          message="Add dates for written requests, landlord replies, or DLSA mediation appointments to keep an organized chronology."
          compact
        />
      ) : (
        entries.map((entry) => (
          <article key={entry.id} className="rhd-step-card">
            <div className="rhd-source-card__top">
              <strong>{entry.title}</strong>
              <span className="rhd-hint">{entry.date}</span>
            </div>
            {entry.forum && <p className="rhd-hint">Channel / forum: {entry.forum}</p>}
            {entry.nextCheckDate && (
              <p className="rhd-hint">Next check date: {entry.nextCheckDate}</p>
            )}
            {entry.notes && <p>{entry.notes}</p>}
            <div className="rhd-actions">
              <label htmlFor={`flw-stage-${entry.id}`} className="rhd-hint">
                Stage
              </label>
              <select
                id={`flw-stage-${entry.id}`}
                value={entry.stage}
                onChange={(e) => onUpdateStage(entry.id, e.target.value)}
              >
                {Object.entries(FOLLOW_UP_STAGE_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="rhd-btn rhd-btn--secondary"
                onClick={() => onRemoveEntry(entry.id)}
              >
                Remove
              </button>
            </div>
          </article>
        ))
      )}
    </section>
  );
}

export function EscalationPanel({ referenceDate }) {
  return (
    <section className="rhd-panel" aria-labelledby="rhd-escalation-heading">
      <h2 id="rhd-escalation-heading">Mediation & Escalation Ladder</h2>
      <p>
        Typical step-by-step path from informal reconciliation to statutory or legal forums. Exact
        eligibility, filing fees, and limitation periods vary by State — verify officially before
        acting.
      </p>
      {ESCALATION_LADDER.map((item) => {
        const src = getSourceById(item.sourceId);
        const freshness = src ? evaluateSourceFreshness(src, referenceDate) : null;
        return (
          <article key={item.step} className="rhd-step-card">
            <h3>
              Step {item.step}: {item.title}
            </h3>
            <p>{item.summary}</p>
            <p className="rhd-hint">{item.note}</p>
            {src && freshness?.safeUrl && (
              <p className="rhd-hint">
                Source:{' '}
                <a href={freshness.safeUrl} target="_blank" rel="noopener noreferrer">
                  {src.title}
                </a>{' '}
                (Last verified {src.lastVerifiedDate})
              </p>
            )}
          </article>
        );
      })}
    </section>
  );
}

export function SourcesDirectoryPanel({ referenceDate }) {
  const { enriched, counts } = useMemo(
    () => summarizeOfficialSources(referenceDate),
    [referenceDate]
  );
  const [filter, setFilter] = useState('all');

  const visibleSources = useMemo(() => {
    if (filter === 'all') return enriched;
    if (filter === 'needs_review') {
      return enriched.filter((s) => s.freshness.status !== 'verified');
    }
    if (filter === 'illustrative') {
      return enriched.filter((s) => s.dataKind === 'illustrative_edge_case');
    }
    return enriched.filter((s) => s.freshness.status === filter);
  }, [enriched, filter]);

  return (
    <section className="rhd-panel" aria-labelledby="rhd-sources-heading">
      <h2 id="rhd-sources-heading">Official Source Registry & Freshness Audit</h2>
      <p>
        Every authority route and statutory note links to an entry below with jurisdiction and
        last-verified date. Entries older than 180 days, missing links, conflicting rules, or
        expired circulars are flagged visibly.
      </p>

      <div className="rhd-stats">
        <div className="rhd-stat-card">
          <div className="rhd-stat-card__label">Total sources</div>
          <div className="rhd-stat-card__value">{counts.total}</div>
        </div>
        <div className="rhd-stat-card">
          <div className="rhd-stat-card__label">Verified (&le;180d)</div>
          <div className="rhd-stat-card__value">{counts.verified}</div>
        </div>
        <div className="rhd-stat-card">
          <div className="rhd-stat-card__label">Stale / review due</div>
          <div className="rhd-stat-card__value">{counts.stale}</div>
        </div>
        <div className="rhd-stat-card">
          <div className="rhd-stat-card__label">Conflict / unavail / expired</div>
          <div className="rhd-stat-card__value">
            {counts.conflicting + counts.unavailable + counts.expired + counts.missing}
          </div>
        </div>
      </div>

      <div className="rhd-field">
        <label htmlFor="rhd-src-filter">Filter source status</label>
        <select id="rhd-src-filter" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All records ({counts.total})</option>
          <option value="verified">Verified only ({counts.verified})</option>
          <option value="needs_review">Needs review / flagged</option>
          <option value="illustrative">Illustrative edge cases ({counts.illustrativeCount})</option>
        </select>
      </div>

      <div style={{ marginTop: '1rem' }}>
        {visibleSources.length === 0 ? (
          <EmptyState
            title="No sources match this filter"
            message="Choose another status filter to view all curated references."
            compact
          />
        ) : (
          visibleSources.map((src) => (
            <SourceLinkCard key={src.id} source={src} referenceDate={referenceDate} />
          ))
        )}
      </div>
    </section>
  );
}

export function CorrectionReportPanel({ selectedStateLabel }) {
  const [sourceId, setSourceId] = useState('');
  const [jurisdiction, setJurisdiction] = useState(selectedStateLabel || '');
  const [issueType, setIssueType] = useState('outdated');
  const [summary, setSummary] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [errors, setErrors] = useState({});
  const [generated, setGenerated] = useState('');

  function handleGenerate(event) {
    event.preventDefault();
    const result = validateCorrectionDraft({
      sourceId,
      jurisdiction,
      issueType,
      summary,
      officialUrl,
    });
    if (!result.valid) {
      setErrors(result.errors);
      setGenerated('');
      return;
    }
    setErrors({});
    setGenerated(buildSourceCorrectionDraft(result.normalized));
  }

  return (
    <section className="rhd-panel" aria-labelledby="rhd-correction-heading">
      <h2 id="rhd-correction-heading">Report Missing, Conflicting, or Outdated Information</h2>
      <p>
        Generate a sanitized issue report template for maintainers — no personal data is sent or
        stored on any server.
      </p>

      <form onSubmit={handleGenerate} noValidate>
        <div className="rhd-grid">
          <div className="rhd-field">
            <label htmlFor="rhd-corr-type">Issue type</label>
            <select
              id="rhd-corr-type"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              <option value="outdated">Outdated / stale rule</option>
              <option value="missing">Missing state profile or rule</option>
              <option value="conflicting">Conflicting information</option>
              <option value="broken_link">Broken or moved official link</option>
              <option value="wrong_jurisdiction">Wrong authority routing</option>
            </select>
          </div>
          <div className="rhd-field">
            <label htmlFor="rhd-corr-src">Source ID (optional)</label>
            <input
              id="rhd-corr-src"
              type="text"
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)}
              placeholder="e.g. src-wb-stale"
            />
          </div>
          <div className="rhd-field">
            <label htmlFor="rhd-corr-jur">State / UT</label>
            <input
              id="rhd-corr-jur"
              type="text"
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
              placeholder="e.g. Kerala"
            />
          </div>
          <div className="rhd-field">
            <label htmlFor="rhd-corr-url">Official HTTPS source link (optional)</label>
            <input
              id="rhd-corr-url"
              type="url"
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
              placeholder="https://..."
              aria-invalid={Boolean(errors.officialUrl)}
            />
            {errors.officialUrl && (
              <p className="rhd-error-text" role="alert">
                {errors.officialUrl}
              </p>
            )}
          </div>
        </div>
        <div className="rhd-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="rhd-corr-summary">Summary of the gap (do not include personal data)</label>
          <textarea
            id="rhd-corr-summary"
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe which state notification, fee link, or portal URL needs updating."
            aria-invalid={Boolean(errors.summary)}
          />
          {errors.summary && (
            <p className="rhd-error-text" role="alert">
              {errors.summary}
            </p>
          )}
        </div>
        <div className="rhd-actions">
          <button type="submit" className="rhd-btn">
            Generate sanitized report draft
          </button>
        </div>
      </form>

      {generated && (
        <div style={{ marginTop: '1rem' }}>
          <p className="rhd-banner rhd-banner--success" role="status">
            Report draft generated locally — copy it into a repository issue when ready.
          </p>
          <pre className="rhd-pre">{generated}</pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="rhd-panel" aria-labelledby="rhd-glossary-heading">
      <h2 id="rhd-glossary-heading">Plain-Language Tenancy Glossary</h2>
      <p>Short definitions to make statutory and mediation terms easier to navigate.</p>
      <dl>
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="rhd-source-card">
            <dt>
              <strong>{item.term}</strong>
            </dt>
            <dd style={{ margin: '0.35rem 0 0' }}>{item.plain}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
