/**
 * @file TrackerPanels.jsx
 * @description Accessible UI panels for Crop Procurement Centre Token & Payment Delay Tracker (Issue #7815).
 */

import { useState } from 'react';
import {
  CROPS,
  PAYMENT_STATUS_OPTIONS,
  PORTAL_STATUS_OPTIONS,
  QUALITY_ASSESSMENT_OPTIONS,
  SEASONS,
  STATE_CONFIGS,
  TOKEN_STATUS_OPTIONS,
} from './catalog.js';
import { buildSafeSummaryExport } from './engine.js';
import { buildLocalLogEntry } from './privacy.js';

function statusBadgeClass(kind) {
  switch (kind) {
    case 'ok':
      return 'proc-tracker__badge proc-tracker__badge--ok';
    case 'warn':
      return 'proc-tracker__badge proc-tracker__badge--warn';
    case 'danger':
      return 'proc-tracker__badge proc-tracker__badge--danger';
    default:
      return 'proc-tracker__badge';
  }
}

function formatInr(amount) {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return '—';
  return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function WorkflowOverviewPanel({
  plan,
  stateCode,
  onStateChange,
  seasonId,
  onSeasonChange,
  cropId,
  onCropChange,
  portalStatus,
  onPortalStatusChange,
}) {
  const { stateConfig, seasonConfig, cropConfig, cropMatchesSeason, portalAssessment } = plan;

  return (
    <section className="proc-tracker__panel" aria-label="Workflow setup and procurement stages">
      <div className="proc-tracker__card">
        <h2>1. Configure State, Crop Season &amp; Portal Availability</h2>
        <p className="proc-tracker__muted">
          Choose your state, crop season, crop, and whether the official portal is currently reachable.
          This app never connects to live procurement APIs.
        </p>

        <div className="proc-tracker__grid">
          <div className="proc-tracker__field">
            <label htmlFor="proc-state">State / Jurisdiction</label>
            <select
              id="proc-state"
              className="proc-tracker__select"
              value={stateCode}
              onChange={(e) => onStateChange(e.target.value)}
            >
              {STATE_CONFIGS.map((st) => (
                <option key={st.code} value={st.code}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>

          <div className="proc-tracker__field">
            <label htmlFor="proc-season">Crop Season</label>
            <select
              id="proc-season"
              className="proc-tracker__select"
              value={seasonId}
              onChange={(e) => onSeasonChange(e.target.value)}
            >
              {SEASONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="proc-tracker__field">
            <label htmlFor="proc-crop">Crop</label>
            <select
              id="proc-crop"
              className="proc-tracker__select"
              value={cropId}
              onChange={(e) => onCropChange(e.target.value)}
            >
              {CROPS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="proc-tracker__field">
            <label htmlFor="proc-portal-status">Official Portal Availability (Self-Reported)</label>
            <select
              id="proc-portal-status"
              className="proc-tracker__select"
              value={portalStatus}
              onChange={(e) => onPortalStatusChange(e.target.value)}
            >
              {PORTAL_STATUS_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!cropMatchesSeason && (
          <div className="proc-tracker__banner proc-tracker__banner--warning" role="alert">
            <strong>Season mismatch notice:</strong> {cropConfig.label} is typically notified outside{' '}
            {seasonConfig.label}. Confirm with your district procurement circular before booking a slot.
          </div>
        )}

        <div
          className={`proc-tracker__banner ${
            portalAssessment.severity === 'critical'
              ? 'proc-tracker__banner--danger'
              : portalAssessment.severity === 'warning'
                ? 'proc-tracker__banner--warning'
                : 'proc-tracker__banner--info'
          }`}
          role="status"
        >
          <strong>{portalAssessment.headline}</strong>
          <p>{portalAssessment.summary}</p>
          {portalAssessment.isServiceDisrupted && (
            <>
              <p className="proc-tracker__strong-label">Fallback actions while service is disrupted:</p>
              <ul className="proc-tracker__list">
                {portalAssessment.fallbackSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>
              <p className="proc-tracker__strong-label">Proof to capture:</p>
              <ul className="proc-tracker__list">
                {portalAssessment.proofToCapture.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>

      <div className="proc-tracker__grid">
        <div className="proc-tracker__card">
          <h3>State Reference Snapshot</h3>
          <div className="proc-tracker__badges">
            <span className={statusBadgeClass('warn')}>No Live API Integration</span>
            <span className={statusBadgeClass('info')}>{stateConfig.name}</span>
          </div>
          <p>
            <strong>Portal:</strong> {stateConfig.portalName}
          </p>
          <p>
            <strong>Receipt format:</strong> {stateConfig.receiptName}
          </p>
          <p>
            <strong>Indicative payment window:</strong> {stateConfig.indicativeSlaDays} day(s) ({stateConfig.slaNote})
          </p>
          <p>
            <strong>Registration guidance:</strong> {stateConfig.registrationLeadNotes}
          </p>
          <p>
            <strong>Token rules:</strong> {stateConfig.tokenRules}
          </p>
        </div>

        <div className="proc-tracker__card">
          <h3>Season &amp; Crop Reference</h3>
          <p>
            <strong>Season window:</strong> {seasonConfig.typicalWindow}
          </p>
          <p>{seasonConfig.notes}</p>
          <p>
            <strong>Quality focus ({cropConfig.label}):</strong> {cropConfig.qualityFocus}
          </p>
          <p>
            <strong>MSP verification:</strong> {cropConfig.mspNote}
          </p>
          <p className="proc-tracker__muted">
            Offline desk fallback: {stateConfig.offlineFallbackDesk}
          </p>
        </div>
      </div>

      <div className="proc-tracker__card">
        <h2>End-to-End Procurement Workflow</h2>
        <ol className="proc-tracker__steps">
          {plan.stages.map((stage) => (
            <li key={stage.id} className="proc-tracker__step">
              <h3>
                Step {stage.step}: {stage.title}
              </h3>
              <p>{stage.summary}</p>
              <ul className="proc-tracker__list">
                {stage.keyChecks.map((check) => (
                  <li key={check}>{check}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function TokenAndQualityPanel({
  plan,
  tokenStatus,
  onTokenStatusChange,
  slotDate,
  onSlotDateChange,
  cancellationReason,
  onCancellationReasonChange,
  qualityStatus,
  onQualityStatusChange,
  hasWeighmentSlip,
  onToggleWeighmentSlip,
  hasQualitySlip,
  onToggleQualitySlip,
  hasSignedBill,
  onToggleSignedBill,
}) {
  const { tokenAssessment, qualityAssessment } = plan;
  const tokenTone = tokenAssessment.isCancelled
    ? 'danger'
    : tokenAssessment.isExpired || tokenAssessment.overdueActiveSlot
      ? 'warn'
      : tokenAssessment.status === 'completed'
        ? 'ok'
        : 'info';

  return (
    <section className="proc-tracker__panel" aria-label="Token and quality record guidance">
      <div className="proc-tracker__card">
        <h2>Token / Appointment Status Tracker</h2>
        <p className="proc-tracker__muted">
          Record the status shown on your SMS or official state portal. No live token lookup is performed.
        </p>

        <div className="proc-tracker__grid">
          <div className="proc-tracker__field">
            <label htmlFor="proc-token-status">Token / Appointment Status</label>
            <select
              id="proc-token-status"
              className="proc-tracker__select"
              value={tokenStatus}
              onChange={(e) => onTokenStatusChange(e.target.value)}
            >
              {TOKEN_STATUS_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="proc-tracker__field">
            <label htmlFor="proc-slot-date">Scheduled Slot Date (Optional)</label>
            <input
              id="proc-slot-date"
              type="date"
              className="proc-tracker__input"
              value={slotDate}
              onChange={(e) => onSlotDateChange(e.target.value)}
            />
          </div>
        </div>

        {(tokenAssessment.isCancelled || tokenAssessment.isExpired || tokenStatus === 'rescheduled') && (
          <div className="proc-tracker__field proc-tracker__spaced">
            <label htmlFor="proc-cancel-reason">Cancellation / Reschedule Reason (No PII)</label>
            <input
              id="proc-cancel-reason"
              type="text"
              className="proc-tracker__input"
              value={cancellationReason}
              onChange={(e) => onCancellationReasonChange(e.target.value)}
              placeholder="e.g., Portal outage on slot date / warehouse full / rain"
            />
          </div>
        )}

        <div
          className={`proc-tracker__banner ${
            tokenTone === 'danger'
              ? 'proc-tracker__banner--danger'
              : tokenTone === 'warn'
                ? 'proc-tracker__banner--warning'
                : 'proc-tracker__banner--info'
          }`}
          role="status"
        >
          <div className="proc-tracker__badges">
            <span className={statusBadgeClass(tokenTone)}>{tokenAssessment.label}</span>
            {tokenAssessment.requiresRebooking && (
              <span className={statusBadgeClass('warn')}>Re-booking Needed</span>
            )}
            {tokenAssessment.escalationRecommended && (
              <span className={statusBadgeClass('danger')}>Escalation Recommended</span>
            )}
          </div>
          <p>{tokenAssessment.summary}</p>
          {tokenAssessment.reasonRecorded && (
            <p>
              <strong>Recorded reason:</strong> {tokenAssessment.reasonRecorded}
            </p>
          )}
          <p className="proc-tracker__strong-label">Next steps:</p>
          <ul className="proc-tracker__list">
            {tokenAssessment.nextSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
          <p className="proc-tracker__strong-label">Evidence to keep:</p>
          <ul className="proc-tracker__list">
            {tokenAssessment.requiredEvidence.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="proc-tracker__card">
        <h2>Quality Assessment &amp; Weighment Record Check</h2>
        <p className="proc-tracker__muted">
          Crop quality focus ({plan.cropConfig.label}): {plan.cropConfig.qualityFocus}
        </p>

        <div className="proc-tracker__field">
          <label htmlFor="proc-quality-status">Quality Assessment Outcome</label>
          <select
            id="proc-quality-status"
            className="proc-tracker__select"
            value={qualityStatus}
            onChange={(e) => onQualityStatusChange(e.target.value)}
          >
            {QUALITY_ASSESSMENT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <ul className="proc-tracker__checklist proc-tracker__spaced">
          <li className="proc-tracker__check-item">
            <input
              id="proc-has-weighment"
              type="checkbox"
              checked={hasWeighmentSlip}
              onChange={(e) => onToggleWeighmentSlip(e.target.checked)}
            />
            <label htmlFor="proc-has-weighment">
              I hold the electronic weighment slip (kanta parchi) showing gross, tare, and net weight.
            </label>
          </li>
          <li className="proc-tracker__check-item">
            <input
              id="proc-has-quality"
              type="checkbox"
              checked={hasQualitySlip}
              onChange={(e) => onToggleQualitySlip(e.target.checked)}
            />
            <label htmlFor="proc-has-quality">
              I hold a written moisture / FAQ quality assessment note (or written rejection/deduction reason).
            </label>
          </li>
          <li className="proc-tracker__check-item">
            <input
              id="proc-has-bill"
              type="checkbox"
              checked={hasSignedBill}
              onChange={(e) => onToggleSignedBill(e.target.checked)}
            />
            <label htmlFor="proc-has-bill">
              I hold the signed procurement receipt / J-Form ({plan.stateConfig.receiptName}).
            </label>
          </li>
        </ul>

        <div
          className={`proc-tracker__banner ${
            qualityAssessment.disputeRecommended
              ? 'proc-tracker__banner--danger'
              : qualityAssessment.issues.length > 0
                ? 'proc-tracker__banner--warning'
                : 'proc-tracker__banner--info'
          }`}
          role="status"
        >
          <p>{qualityAssessment.summary}</p>
          {qualityAssessment.issues.length > 0 && (
            <ul className="proc-tracker__list">
              {qualityAssessment.issues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

export function PaymentCheckerPanel({ plan, paymentInput, onPaymentInputChange }) {
  const { paymentAssessment } = plan;

  const updateField = (key, value) => {
    onPaymentInputChange({ ...paymentInput, [key]: value });
  };

  const bannerTone = paymentAssessment.hasMismatch || paymentAssessment.isDelayed
    ? 'danger'
    : paymentAssessment.code === 'exact_match'
      ? 'ok'
      : 'info';

  return (
    <section className="proc-tracker__panel" aria-label="Payment reconciliation and delay checker">
      <div className="proc-tracker__card">
        <h2>Payment Reconciliation &amp; Delay Tracker</h2>
        <p className="proc-tracker__muted">
          Enter figures from your signed procurement receipt and bank passbook to detect short payments,
          deduction errors, failed DBT, or delays beyond the indicative state window. No bank or PFMS API is queried.
        </p>

        <div className="proc-tracker__grid">
          <div className="proc-tracker__field">
            <label htmlFor="proc-pay-status">Payment Status (Self-Reported)</label>
            <select
              id="proc-pay-status"
              className="proc-tracker__select"
              value={paymentInput.paymentStatus}
              onChange={(e) => updateField('paymentStatus', e.target.value)}
            >
              {PAYMENT_STATUS_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="proc-tracker__field">
            <label htmlFor="proc-pay-date">Procurement / J-Form Date</label>
            <input
              id="proc-pay-date"
              type="date"
              className="proc-tracker__input"
              value={paymentInput.procurementDate}
              onChange={(e) => updateField('procurementDate', e.target.value)}
            />
          </div>

          <div className="proc-tracker__field">
            <label htmlFor="proc-pay-qty">Accepted Quantity (Quintals)</label>
            <input
              id="proc-pay-qty"
              type="number"
              min="0"
              step="0.01"
              className="proc-tracker__input"
              value={paymentInput.acceptedQuintals}
              onChange={(e) => updateField('acceptedQuintals', e.target.value)}
              placeholder="e.g., 25"
            />
          </div>

          <div className="proc-tracker__field">
            <label htmlFor="proc-pay-rate">Notified Rate per Quintal (₹ from receipt/CACP)</label>
            <input
              id="proc-pay-rate"
              type="number"
              min="0"
              step="0.01"
              className="proc-tracker__input"
              value={paymentInput.ratePerQuintal}
              onChange={(e) => updateField('ratePerQuintal', e.target.value)}
              placeholder="Verify current MSP circular"
            />
          </div>

          <div className="proc-tracker__field">
            <label htmlFor="proc-pay-deductions">Written Authorized Deductions (₹)</label>
            <input
              id="proc-pay-deductions"
              type="number"
              min="0"
              step="0.01"
              className="proc-tracker__input"
              value={paymentInput.authorizedDeductions}
              onChange={(e) => updateField('authorizedDeductions', e.target.value)}
              placeholder="0"
            />
          </div>

          <div className="proc-tracker__field">
            <label htmlFor="proc-pay-received">Actual Bank Credit Received (₹)</label>
            <input
              id="proc-pay-received"
              type="number"
              min="0"
              step="0.01"
              className="proc-tracker__input"
              value={paymentInput.receivedAmount}
              onChange={(e) => updateField('receivedAmount', e.target.value)}
              placeholder="e.g., 52000"
            />
          </div>
        </div>

        <div
          className={`proc-tracker__banner proc-tracker__spaced ${
            bannerTone === 'danger'
              ? 'proc-tracker__banner--danger'
              : bannerTone === 'ok'
                ? 'proc-tracker__banner--ok'
                : 'proc-tracker__banner--info'
          }`}
          role="alert"
        >
          <div className="proc-tracker__badges">
            <span className={statusBadgeClass(bannerTone)}>{paymentAssessment.label}</span>
            {paymentAssessment.hasMismatch && (
              <span className={statusBadgeClass('danger')}>Mismatch Flagged</span>
            )}
            {paymentAssessment.isDelayed && (
              <span className={statusBadgeClass('danger')}>Past Indicative SLA</span>
            )}
          </div>
          <p>{paymentAssessment.summary}</p>
          <div className="proc-tracker__metrics">
            <div>
              <span className="proc-tracker__muted">Gross Expected</span>
              <strong>{formatInr(paymentAssessment.grossExpected)}</strong>
            </div>
            <div>
              <span className="proc-tracker__muted">Authorized Deductions</span>
              <strong>{formatInr(paymentAssessment.authorizedDeductions)}</strong>
            </div>
            <div>
              <span className="proc-tracker__muted">Net Expected</span>
              <strong>{formatInr(paymentAssessment.netExpected)}</strong>
            </div>
            <div>
              <span className="proc-tracker__muted">Received</span>
              <strong>{formatInr(paymentAssessment.receivedAmount)}</strong>
            </div>
            <div>
              <span className="proc-tracker__muted">Shortfall / Variance</span>
              <strong>
                {paymentAssessment.shortfallAmount !== null
                  ? `-${formatInr(paymentAssessment.shortfallAmount)}`
                  : paymentAssessment.overpaymentAmount !== null
                    ? `+${formatInr(paymentAssessment.overpaymentAmount)}`
                    : formatInr(paymentAssessment.variance)}
              </strong>
            </div>
          </div>
          <p className="proc-tracker__strong-label">Recommended actions:</p>
          <ul className="proc-tracker__list">
            {paymentAssessment.recommendedActions.map((action) => (
              <li key={action}>{action}</li>
            ))}
          </ul>
          <p className="proc-tracker__muted">{paymentAssessment.slaNote}</p>
        </div>
      </div>

      <div className="proc-tracker__card">
        <h3>Official Payment Verification Channels (Manual Only)</h3>
        <div className="proc-tracker__table-wrap">
          <table className="proc-tracker__table">
            <thead>
              <tr>
                <th>Channel</th>
                <th>Reference</th>
                <th>Live Integration</th>
              </tr>
            </thead>
            <tbody>
              {paymentAssessment.verificationChannels.map((ch) => (
                <tr key={ch.label}>
                  <td>{ch.label}</td>
                  <td>
                    {ch.url ? (
                      <a href={ch.url} target="_blank" rel="noopener noreferrer">
                        {ch.url}
                      </a>
                    ) : ch.phone ? (
                      <span>Toll-free: {ch.phone}</span>
                    ) : (
                      'Verify via official state desk'
                    )}
                  </td>
                  <td>No (manual check only)</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export function ReceiptChecklistPanel({
  plan,
  checkedReceipts,
  onToggleReceipt,
  entries,
  onAddEntry,
  onClearAll,
  storageMode,
}) {
  const [referenceId, setReferenceId] = useState('');
  const [stage, setStage] = useState('token');
  const [status, setStatus] = useState('recorded');
  const [note, setNote] = useState('');
  const [showExport, setShowExport] = useState(false);

  const total = plan.receiptChecklist.length;
  const completed = checkedReceipts.length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  const handleSubmit = (event) => {
    event.preventDefault();
    const entry = buildLocalLogEntry({
      referenceId,
      stage,
      status,
      note,
      recordedAt: plan.referenceDate,
    });
    onAddEntry(entry);
    setReferenceId('');
    setNote('');
  };

  const summaryJson = showExport
    ? JSON.stringify(
        buildSafeSummaryExport({ checkedReceipts, entries }, plan),
        null,
        2,
      )
    : '';

  return (
    <section className="proc-tracker__panel" aria-label="Receipt checklist and local log">
      <div className="proc-tracker__card">
        <h2>Receipt &amp; Record Checklist</h2>
        <p className="proc-tracker__muted">
          Saved locally only ({storageMode === 'localStorage' ? 'browser localStorage' : 'temporary in-memory fallback'}).
          Progress: <strong>{completed} of {total}</strong> ({pct}%).
        </p>
        <div
          className="proc-tracker__progress"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Receipt checklist completion"
        >
          <div className="proc-tracker__progress-fill" style={{ width: `${pct}%` }} />
        </div>

        <ul className="proc-tracker__checklist proc-tracker__spaced">
          {plan.receiptChecklist.map((item) => {
            const checked = checkedReceipts.includes(item.id);
            return (
              <li key={item.id} className="proc-tracker__check-item">
                <input
                  id={`proc-rcpt-${item.id}`}
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleReceipt(item.id)}
                />
                <label htmlFor={`proc-rcpt-${item.id}`}>
                  <strong>{item.title}</strong> ({item.stage})
                  <br />
                  <span className="proc-tracker__muted">{item.detail}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="proc-tracker__card">
        <h2>Local Event Log (Auto-Masked)</h2>
        <p className="proc-tracker__muted">
          Only the last 4 characters of reference numbers are saved. Aadhaar, PAN, mobile, IFSC, and long
          bank account numbers typed in notes are automatically redacted.
        </p>

        <form onSubmit={handleSubmit} className="proc-tracker__form">
          <div className="proc-tracker__grid">
            <div className="proc-tracker__field">
              <label htmlFor="proc-log-ref">Token / Receipt / Docket Ref (Masked on Save)</label>
              <input
                id="proc-log-ref"
                type="text"
                className="proc-tracker__input"
                value={referenceId}
                onChange={(e) => setReferenceId(e.target.value)}
                placeholder="e.g., TOK-2026-4821"
              />
            </div>

            <div className="proc-tracker__field">
              <label htmlFor="proc-log-stage">Workflow Stage</label>
              <select
                id="proc-log-stage"
                className="proc-tracker__select"
                value={stage}
                onChange={(e) => setStage(e.target.value)}
              >
                <option value="registration">Registration</option>
                <option value="token">Token / Appointment</option>
                <option value="quality">Quality / Weighment</option>
                <option value="payment">Payment / DBT</option>
                <option value="grievance">Grievance / Outage</option>
              </select>
            </div>

            <div className="proc-tracker__field">
              <label htmlFor="proc-log-status">Event Tag</label>
              <select
                id="proc-log-status"
                className="proc-tracker__select"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="recorded">Recorded</option>
                <option value="cancelled_token">Cancelled token</option>
                <option value="payment_mismatch">Payment mismatch</option>
                <option value="portal_unavailable">Portal unavailable</option>
                <option value="escalated">Escalated</option>
              </select>
            </div>
          </div>

          <div className="proc-tracker__field proc-tracker__spaced">
            <label htmlFor="proc-log-note">Notes (PII auto-redacted locally)</label>
            <textarea
              id="proc-log-note"
              className="proc-tracker__textarea"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Portal returned unavailable error when re-booking slot; handed written copy to society desk."
            />
          </div>

          <div className="proc-tracker__btn-row proc-tracker__spaced proc-tracker__no-print">
            <button type="submit" className="proc-tracker__btn">
              Save Masked Log Entry
            </button>
            <button
              type="button"
              className="proc-tracker__btn proc-tracker__btn--secondary"
              onClick={() => setShowExport((v) => !v)}
            >
              {showExport ? 'Hide Safe Summary JSON' : 'Preview Safe Summary JSON'}
            </button>
            <button
              type="button"
              className="proc-tracker__btn proc-tracker__btn--danger"
              onClick={onClearAll}
            >
              Clear All Local Data
            </button>
          </div>
        </form>

        {showExport && (
          <pre className="proc-tracker__pre proc-tracker__spaced" aria-label="Safe redacted summary JSON">
            {summaryJson}
          </pre>
        )}

        {entries.length > 0 ? (
          <ul className="proc-tracker__steps proc-tracker__spaced">
            {entries.map((entry) => (
              <li key={entry.id} className="proc-tracker__step">
                <div className="proc-tracker__badges">
                  <span className={statusBadgeClass('info')}>{entry.maskedRef}</span>
                  <span className={statusBadgeClass('ok')}>{entry.stage}</span>
                  <span className={statusBadgeClass('warn')}>{entry.status}</span>
                  <span className="proc-tracker__muted">{entry.recordedAt}</span>
                </div>
                {entry.note && <p>{entry.note}</p>}
                {entry.redactionsApplied.length > 0 && (
                  <p className="proc-tracker__muted">
                    Redacted before saving: {entry.redactionsApplied.join(', ')}
                  </p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="proc-tracker__muted proc-tracker__spaced">
            No local log entries saved yet.
          </p>
        )}
      </div>
    </section>
  );
}

export function ChannelsAndEscalationPanel({ plan }) {
  const { stateConfig, nationalChannels, portalAssessment } = plan;

  return (
    <section className="proc-tracker__panel" aria-label="Official channels and grievance escalation">
      <div className="proc-tracker__card">
        <h2>Tiered Grievance Escalation ({stateConfig.name})</h2>
        <p className="proc-tracker__muted">
          Always request a dated diary number or stamped physical acknowledgement at every tier.
          {plan.escalationRecommended
            ? ' Based on your current token, quality, payment, or outage selections, escalation preparation is recommended.'
            : ''}
        </p>

        <ol className="proc-tracker__steps">
          {stateConfig.escalationTiers.map((tier) => (
            <li key={tier.tier} className="proc-tracker__step">
              <h3>
                Tier {tier.tier}: {tier.authority}
              </h3>
              <p>
                <strong>Channel:</strong> {tier.channel}
              </p>
              <p>
                <strong>Reference window:</strong> {tier.targetWindow}
              </p>
            </li>
          ))}
        </ol>
      </div>

      <div className="proc-tracker__card">
        <h2>Offline Fallback &amp; National Reference Channels</h2>
        {portalAssessment.isServiceDisrupted && (
          <div className="proc-tracker__banner proc-tracker__banner--danger" role="status">
            <strong>Active fallback reminder:</strong> {portalAssessment.headline}. Use the physical desk ({stateConfig.offlineFallbackDesk}) or Kisan Call Centre (1800-180-1551) and retain outage proof.
          </div>
        )}
        <div className="proc-tracker__table-wrap">
          <table className="proc-tracker__table">
            <thead>
              <tr>
                <th>Resource</th>
                <th>Purpose</th>
                <th>Official Reference</th>
                <th>Live Status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{stateConfig.portalName}</td>
                <td>State registration, token, and payment ledger reference</td>
                <td>
                  <a href={stateConfig.portalUrl} target="_blank" rel="noopener noreferrer">
                    {stateConfig.portalUrl}
                  </a>
                </td>
                <td>No (manual only)</td>
              </tr>
              {nationalChannels.map((ch) => (
                <tr key={ch.id}>
                  <td>{ch.label}</td>
                  <td>{ch.purpose}</td>
                  <td>
                    {ch.url ? (
                      <a href={ch.url} target="_blank" rel="noopener noreferrer">
                        {ch.url}
                      </a>
                    ) : (
                      <span>{ch.phone}</span>
                    )}
                  </td>
                  <td>No (manual only)</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
