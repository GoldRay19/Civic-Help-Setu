/**
 * @file NavigatorPanels.jsx
 * @description Accessible, responsive panels for the State Bus Pass Eligibility
 * and Renewal Rules Engine (#7286).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  NON_CONFLATION_NOTICE,
  OFFICIAL_SOURCES,
  OPERATORS,
  PASS_CATEGORY_META,
  REJECTION_AND_CORRECTION_CATALOG,
} from './catalog.js';
import {
  buildCorrectionPlan,
  buildSafeChecklistSummary,
  compareRuleVersions,
  exportSourcesCsv,
  filterOfficialSources,
  formatCorrectionDraft,
  formatGapReportDraft,
  VERDICT_CODES,
} from './engine.js';
import { detectSensitivePatterns, safeShareableHttpsUrl, sanitizeDraftForStorage } from './privacy.js';
import { validateCorrectionDraftInput, validateGapReportInput } from './schema.js';
import { GLOSSARY_ITEMS } from './translations.js';

const STATUS_BADGE_MAP = Object.freeze({
  verified: { symbol: '✓', label: 'Verified reference', className: 'sbp-badge--verified' },
  stale: { symbol: '⚠', label: 'Stale — re-verify', className: 'sbp-badge--stale' },
  conflicting: { symbol: '⇄', label: 'Conflicting notices', className: 'sbp-badge--conflict' },
  expired: { symbol: '✕', label: 'Expired', className: 'sbp-badge--expired' },
  missing_fields: { symbol: '?', label: 'Missing / unverified fields', className: 'sbp-badge--missing' },
  unavailable: { symbol: '⊘', label: 'URL unavailable', className: 'sbp-badge--unavailable' },
  not_verified: { symbol: '?', label: 'Not verified', className: 'sbp-badge--missing' },
});

const TRACE_BADGE_MAP = Object.freeze({
  pass: { symbol: '✓', label: 'Aligned', className: 'sbp-badge--verified' },
  caution: { symbol: '⚠', label: 'Exception / check', className: 'sbp-badge--stale' },
  unknown: { symbol: '?', label: 'Unverified / missing', className: 'sbp-badge--missing' },
  block: { symbol: '✕', label: 'Blocked / mismatch', className: 'sbp-badge--expired' },
});

const VERDICT_CLASS_MAP = Object.freeze({
  [VERDICT_CODES.POTENTIALLY_ELIGIBLE]: 'sbp-verdict--ok',
  [VERDICT_CODES.CONDITIONAL_WITH_EXCEPTIONS]: 'sbp-verdict--caution',
  [VERDICT_CODES.NOT_ELIGIBLE_UNDER_RULE]: 'sbp-verdict--block',
  [VERDICT_CODES.CANNOT_DETERMINE]: 'sbp-verdict--unknown',
  [VERDICT_CODES.WRONG_MODE]: 'sbp-verdict--block',
  [VERDICT_CODES.CHECK_STALE_OR_EXPIRED]: 'sbp-verdict--stale',
  [VERDICT_CODES.VALIDATION_ERROR]: 'sbp-verdict--block',
});

function StatusBadge({ status }) {
  const meta = STATUS_BADGE_MAP[status] || STATUS_BADGE_MAP.missing_fields;
  return (
    <span className={`sbp-badge ${meta.className}`}>
      <span aria-hidden="true">{meta.symbol}</span> {meta.label}
    </span>
  );
}

function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return false;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return true;
}

export function SourceCard({ source }) {
  if (!source) return null;
  const status = source.freshness?.status || source.dataStatus || 'missing_fields';
  const safeUrl = safeShareableHttpsUrl(source.freshness?.safeUrl || source.url || '');
  return (
    <article className="sbp-source-card">
      <div className="sbp-source-card__header">
        <div>
          <h4 className="sbp-source-card__title">{source.title}</h4>
          <p className="sbp-meta">
            <strong>Authority:</strong> {source.authority} · <strong>Jurisdiction:</strong>{' '}
            {source.jurisdiction}
          </p>
          <p className="sbp-meta">
            <strong>Last verified:</strong> {source.lastVerifiedDate || 'Not recorded'}
            {source.validUntil ? ` · Valid until: ${source.validUntil}` : ''}
            {source.dataKind === 'illustrative_edge_case'
              ? ' · Illustrative edge-case record (not an active circular)'
              : ''}
          </p>
        </div>
        <StatusBadge status={status} />
      </div>
      <p className="sbp-body">{source.summary}</p>
      {Array.isArray(source.freshness?.warnings) && source.freshness.warnings.length > 0 && (
        <ul className="sbp-warning-list">
          {source.freshness.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}
      {safeUrl ? (
        <p className="sbp-source-card__link-row">
          <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="sbp-link">
            Open official source ({safeUrl})
          </a>
        </p>
      ) : (
        <p className="sbp-meta sbp-meta--warn">
          ⊘ Official URL unavailable or invalid — verify directly at the issuing SRTC depot or
          services.india.gov.in.
        </p>
      )}
    </article>
  );
}

export function EligibilityAndRulesPanel({ evaluation, inputs, onAnnounce }) {
  const [copyStatus, setCopyStatus] = useState('');

  if (!evaluation) {
    return (
      <EmptyState
        title="No rule evaluation yet"
        message="Select your state/operator and pass category above to inspect versioned eligibility rules."
      />
    );
  }

  const handleCopySummary = async () => {
    const text = buildSafeChecklistSummary(evaluation, inputs);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopyStatus('Copied privacy-safe summary to clipboard.');
        onAnnounce?.('Copied privacy-safe eligibility summary to clipboard.');
      } else {
        setCopyStatus('Clipboard API unavailable in this browser — use Download summary (.txt).');
      }
    } catch {
      setCopyStatus('Could not copy to clipboard — use Download summary (.txt).');
    }
  };

  const handleDownloadSummary = () => {
    const text = buildSafeChecklistSummary(evaluation, inputs);
    downloadTextFile('state-bus-pass-eligibility-summary.txt', text);
    setCopyStatus('Downloaded privacy-safe summary (.txt).');
    onAnnounce?.('Downloaded privacy-safe eligibility summary.');
  };

  const verdictClass = VERDICT_CLASS_MAP[evaluation.verdict] || 'sbp-verdict--unknown';

  return (
    <div className="sbp-stack">
      <section className={`sbp-verdict ${verdictClass}`} aria-live="polite">
        <p className="sbp-eyebrow">
          Rule evaluation result · Version {evaluation.matchedRule?.ruleVersion || '—'} · Ref date{' '}
          {evaluation.referenceDate}
        </p>
        <h3 className="sbp-verdict__title">{evaluation.verdictLabel}</h3>
        <p className="sbp-body">{evaluation.plainExplanation}</p>
        {evaluation.operator && (
          <p className="sbp-meta">
            <strong>Operator:</strong> {evaluation.operator.name} ({evaluation.operator.jurisdiction})
          </p>
        )}
      </section>

      <div className="sbp-note-box" role="note">
        <strong>Railway / Metro Separation:</strong> {NON_CONFLATION_NOTICE}
      </div>

      {evaluation.dataQualityAlerts?.length > 0 && (
        <section className="sbp-card sbp-card--warn" aria-label="Data freshness and conflict alerts">
          <h3 className="sbp-card__title">⚠ Transparent Data Alerts (No Guessed Values)</h3>
          <ul className="sbp-list">
            {evaluation.dataQualityAlerts.map((alert) => (
              <li key={alert}>{alert}</li>
            ))}
          </ul>
        </section>
      )}

      {evaluation.ruleTrace?.length > 0 && (
        <section className="sbp-card" aria-label="Step-by-step rule trace">
          <h3 className="sbp-card__title">Step-by-Step Rule Evaluation Trace</h3>
          <ol className="sbp-trace-list">
            {evaluation.ruleTrace.map((item) => {
              const badge = TRACE_BADGE_MAP[item.outcome] || TRACE_BADGE_MAP.unknown;
              return (
                <li key={item.step} className="sbp-trace-item">
                  <div className="sbp-trace-item__head">
                    <strong>{item.label}</strong>
                    <span className={`sbp-badge ${badge.className}`}>
                      <span aria-hidden="true">{badge.symbol}</span> {badge.label}
                    </span>
                  </div>
                  <p className="sbp-body">{item.detail}</p>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {(evaluation.feeInfo || evaluation.deadlineInfo) && (
        <section className="sbp-grid-2" aria-label="Fee and deadline transparency">
          <article className="sbp-card">
            <div className="sbp-card__head-inline">
              <h3 className="sbp-card__title">Fees & Tariff Status</h3>
              <StatusBadge status={evaluation.feeInfo?.status || 'not_verified'} />
            </div>
            <p className="sbp-body">{evaluation.feeInfo?.summary}</p>
            {evaluation.feeInfo?.source && (
              <p className="sbp-meta">
                <strong>Source:</strong> {evaluation.feeInfo.source.authority} ({evaluation.feeInfo.source.jurisdiction}) ·{' '}
                <strong>Verified:</strong> {evaluation.feeInfo.source.lastVerifiedDate || 'Not recorded'}
                {evaluation.feeInfo.source.freshness?.safeUrl && (
                  <>
                    {' '}
                    ·{' '}
                    <a
                      href={evaluation.feeInfo.source.freshness.safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="sbp-link"
                    >
                      Verify portal
                    </a>
                  </>
                )}
              </p>
            )}
          </article>
          <article className="sbp-card">
            <div className="sbp-card__head-inline">
              <h3 className="sbp-card__title">Deadlines & Renewal Window</h3>
              <StatusBadge status={evaluation.deadlineInfo?.status || 'not_verified'} />
            </div>
            <p className="sbp-body">{evaluation.deadlineInfo?.summary}</p>
            {evaluation.deadlineInfo?.source && (
              <p className="sbp-meta">
                <strong>Source:</strong> {evaluation.deadlineInfo.source.authority} ({evaluation.deadlineInfo.source.jurisdiction}) ·{' '}
                <strong>Verified:</strong> {evaluation.deadlineInfo.source.lastVerifiedDate || 'Not recorded'}
                {evaluation.deadlineInfo.source.freshness?.safeUrl && (
                  <>
                    {' '}
                    ·{' '}
                    <a
                      href={evaluation.deadlineInfo.source.freshness.safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="sbp-link"
                    >
                      Verify portal
                    </a>
                  </>
                )}
              </p>
            )}
          </article>
        </section>
      )}

      {evaluation.operatorExceptions?.length > 0 && (
        <section className="sbp-card" aria-label="Operator-specific exceptions">
          <h3 className="sbp-card__title">Operator-Specific Exceptions & Nuances</h3>
          <ul className="sbp-list">
            {evaluation.operatorExceptions.map((ex) => (
              <li key={ex}>{ex}</li>
            ))}
          </ul>
        </section>
      )}

      {evaluation.nextSteps?.length > 0 && (
        <section className="sbp-card" aria-label="Recommended next steps">
          <h3 className="sbp-card__title">Recommended Citizen Next Steps</h3>
          <ul className="sbp-list">
            {evaluation.nextSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
          <div className="sbp-actions">
            <button type="button" className="sbp-btn sbp-btn--primary" onClick={handleCopySummary}>
              Copy safe summary
            </button>
            <button type="button" className="sbp-btn" onClick={handleDownloadSummary}>
              Download summary (.txt)
            </button>
            <button
              type="button"
              className="sbp-btn"
              onClick={() => typeof window !== 'undefined' && window.print?.()}
            >
              Print checklist
            </button>
          </div>
          {copyStatus && (
            <p className="sbp-status-inline" role="status" aria-live="polite">
              {copyStatus}
            </p>
          )}
        </section>
      )}

      {evaluation.sources?.length > 0 && (
        <section className="sbp-card" aria-label="Linked official sources">
          <h3 className="sbp-card__title">Linked Official Sources</h3>
          <div className="sbp-stack-sm">
            {evaluation.sources.map((src) => (
              <SourceCard key={src.id} source={src} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function DocumentVariantsPanel({
  variants = [],
  checkedDocIds = [],
  onToggleDoc,
  categoryLabel,
}) {
  if (!variants.length) {
    return (
      <EmptyState
        title="No document variants for this selection"
        message="Choose a supported bus service class (Ordinary, Express, AC/Volvo, or Inter-State) to view tailored document checklists."
      />
    );
  }

  return (
    <div className="sbp-stack">
      <div className="sbp-note-box" role="note">
        <strong>Privacy reminder:</strong> This checklist is for offline preparation only. Do not
        upload scans or enter Aadhaar, phone, OTP, or full UDID/pass numbers here.
      </div>
      <p className="sbp-meta">
        Showing document variants for <strong>{categoryLabel}</strong>, ordered for your selected
        workflow.
      </p>
      {variants.map((variant) => (
        <article key={variant.id} className="sbp-card">
          <div className="sbp-card__head-inline">
            <h3 className="sbp-card__title">{variant.label}</h3>
            <span className="sbp-chip">{variant.workflow.replace(/_/g, ' ')}</span>
          </div>
          {variant.operatorSpecificNote && (
            <p className="sbp-banner sbp-banner--info">{variant.operatorSpecificNote}</p>
          )}
          <h4 className="sbp-subheading">Core Documents (Verify exact list on official portal)</h4>
          <ul className="sbp-checklist">
            {variant.required.map((item, idx) => {
              const id = `${variant.id}-req-${idx}`;
              const checked = checkedDocIds.includes(id);
              return (
                <li key={id}>
                  <label className="sbp-check-label">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleDoc(id)}
                    />
                    <span>{item}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          {variant.conditional?.length > 0 && (
            <>
              <h4 className="sbp-subheading">Conditional / Case-Specific Documents</h4>
              <ul className="sbp-checklist">
                {variant.conditional.map((item, idx) => {
                  const id = `${variant.id}-cond-${idx}`;
                  const checked = checkedDocIds.includes(id);
                  return (
                    <li key={id}>
                      <label className="sbp-check-label">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleDoc(id)}
                        />
                        <span>{item}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          <p className="sbp-meta">
            <strong>Masking tip:</strong> {variant.maskingTip}
          </p>
          {variant.source && <SourceCard source={variant.source} />}
        </article>
      ))}
    </div>
  );
}

export function RenewalPlannerPanel({ renewalPlan, expiryDate, onExpiryDateChange, expiryError }) {
  return (
    <div className="sbp-stack">
      <section className="sbp-card">
        <h3 className="sbp-card__title">Renewal Timeline & Expiry Calculator</h3>
        <div className="sbp-field">
          <label htmlFor="sbp-renewal-expiry">Printed pass expiry date (YYYY-MM-DD)</label>
          <input
            id="sbp-renewal-expiry"
            type="date"
            value={expiryDate}
            onChange={(e) => onExpiryDateChange(e.target.value)}
            aria-invalid={Boolean(expiryError)}
            aria-describedby={expiryError ? 'sbp-renewal-expiry-err' : 'sbp-renewal-expiry-hint'}
          />
          <p id="sbp-renewal-expiry-hint" className="sbp-meta">
            Leave blank if you are applying for a new pass or do not know the printed date.
          </p>
          {expiryError && (
            <p id="sbp-renewal-expiry-err" className="sbp-field-error" role="alert">
              {expiryError}
            </p>
          )}
        </div>

        {renewalPlan && (
          <div className="sbp-stack-sm">
            <div className="sbp-card__head-inline">
              <h4 className="sbp-subheading">{renewalPlan.headline}</h4>
              <StatusBadge
                status={
                  renewalPlan.windowStatus === 'conflicting'
                    ? 'conflicting'
                    : renewalPlan.windowStatus === 'not_verified'
                      ? 'not_verified'
                      : 'verified'
                }
              />
            </div>
            <p className="sbp-body">
              <strong>Recommended renewal channel:</strong> {renewalPlan.recommendedChannel}
            </p>
            {renewalPlan.warnings?.length > 0 && (
              <ul className="sbp-warning-list">
                {renewalPlan.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            )}
            <h4 className="sbp-subheading">Renewal Steps</h4>
            <ol className="sbp-list-ordered">
              {renewalPlan.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            {renewalPlan.source && <SourceCard source={renewalPlan.source} />}
          </div>
        )}
      </section>
    </div>
  );
}

export function RejectionCorrectionPanel({
  operatorId,
  passCategory,
  selectedIssueCode,
  onIssueCodeChange,
  savedDrafts,
  onSaveDraft,
  onDeleteDraft,
  referenceDate,
  onAnnounce,
}) {
  const [incidentDate, setIncidentDate] = useState('');
  const [routeHint, setRouteHint] = useState('');
  const [shortSummary, setShortSummary] = useState('');
  const [hasWrittenRejection, setHasWrittenRejection] = useState(false);
  const [hasPaymentReceipt, setHasPaymentReceipt] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [draftStatus, setDraftStatus] = useState('');

  const plan = useMemo(
    () =>
      buildCorrectionPlan(
        { operatorId, passCategory, issueCode: selectedIssueCode },
        referenceDate,
      ),
    [operatorId, passCategory, selectedIssueCode, referenceDate],
  );

  const sensitiveWarnings = useMemo(
    () => detectSensitivePatterns(`${routeHint} ${shortSummary}`),
    [routeHint, shortSummary],
  );

  const handleSave = (event) => {
    event.preventDefault();
    const validation = validateCorrectionDraftInput({
      operatorId,
      issueCode: selectedIssueCode,
      incidentDate,
      shortSummary,
    });
    if (!validation.valid) {
      setFormErrors(validation.errors);
      setDraftStatus('Fix the highlighted fields before saving.');
      return;
    }
    setFormErrors({});
    const clean = sanitizeDraftForStorage({
      id: `draft-${Date.now()}`,
      operatorId,
      passCategory,
      issueCode: selectedIssueCode,
      incidentDate,
      routeHint,
      shortSummary,
      hasWrittenRejection,
      hasPaymentReceipt,
      updatedAt: new Date().toISOString(),
    });
    onSaveDraft(clean);
    setDraftStatus('Saved redacted local draft (nothing was submitted to any portal).');
    onAnnounce?.('Saved redacted correction draft locally.');
    setShortSummary('');
    setRouteHint('');
    setIncidentDate('');
  };

  return (
    <div className="sbp-stack">
      <section className="sbp-card">
        <h3 className="sbp-card__title">Rejection Diagnosis & Correction Workflow</h3>
        <div className="sbp-field">
          <label htmlFor="sbp-rejection-reason">Select rejection, error, or dispute reason</label>
          <select
            id="sbp-rejection-reason"
            value={selectedIssueCode}
            onChange={(e) => onIssueCodeChange(e.target.value)}
          >
            {REJECTION_AND_CORRECTION_CATALOG.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <p className="sbp-body">
          <strong>Plain-language reason:</strong> {plan.issue.plainLabel}
        </p>
        <p className="sbp-body">
          <strong>Likely root cause:</strong> {plan.issue.rootCause}
        </p>

        <h4 className="sbp-subheading">Correction Steps</h4>
        <ol className="sbp-list-ordered">
          {plan.correctiveSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>

        <div className="sbp-note-box" role="note">
          {plan.safeguardReminder}
        </div>
        {plan.source && <SourceCard source={plan.source} />}
      </section>

      <section className="sbp-card" aria-label="Official escalation ladder">
        <h3 className="sbp-card__title">Escalation Ladder ({plan.operator.code})</h3>
        <ol className="sbp-trace-list">
          {plan.escalationLadder.map((tier) => (
            <li key={tier.level} className="sbp-trace-item">
              <div className="sbp-trace-item__head">
                <strong>{tier.title}</strong>
                {tier.isRecommended && (
                  <span className="sbp-badge sbp-badge--verified">Recommended step</span>
                )}
              </div>
              <p className="sbp-body">{tier.role}</p>
              {tier.source && (
                <p className="sbp-meta">
                  <strong>Jurisdiction:</strong> {tier.source.jurisdiction} ·{' '}
                  <strong>Verified:</strong> {tier.source.lastVerifiedDate || 'Not recorded'}
                </p>
              )}
              {tier.channelUrl ? (
                <a
                  href={tier.channelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sbp-link"
                >
                  Official channel ({tier.channelUrl})
                </a>
              ) : (
                <p className="sbp-meta">Use local depot counter or services.india.gov.in.</p>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className="sbp-card" aria-label="Local privacy-redacted correction draft">
        <h3 className="sbp-card__title">Build a Local Privacy-Safe Correction Note</h3>
        <p className="sbp-meta">
          Automatically redacts emails, phone numbers, Aadhaar/PAN, OTPs, IFSC/UPI, and pass/UDID
          numbers before saving locally. Never submitted anywhere.
        </p>
        {sensitiveWarnings.length > 0 && (
          <div className="sbp-banner sbp-banner--warn" role="alert">
            Sensitive pattern detected ({sensitiveWarnings.join(', ')}). It will be automatically
            redacted before saving or exporting.
          </div>
        )}
        <form onSubmit={handleSave} noValidate className="sbp-form-grid">
          <div className="sbp-field">
            <label htmlFor="sbp-draft-date">Date of rejection or refusal (YYYY-MM-DD)</label>
            <input
              id="sbp-draft-date"
              type="date"
              value={incidentDate}
              onChange={(e) => setIncidentDate(e.target.value)}
              aria-invalid={Boolean(formErrors.incidentDate)}
            />
            {formErrors.incidentDate && (
              <p className="sbp-field-error" role="alert">
                {formErrors.incidentDate}
              </p>
            )}
          </div>
          <div className="sbp-field">
            <label htmlFor="sbp-draft-route">Route corridor hint (non-sensitive, optional)</label>
            <input
              id="sbp-draft-route"
              type="text"
              placeholder="e.g., Central Bus Stand to University Stop"
              value={routeHint}
              onChange={(e) => setRouteHint(e.target.value)}
            />
          </div>
          <div className="sbp-field sbp-field--full">
            <label htmlFor="sbp-draft-summary">Short summary (no personal IDs or phone numbers)</label>
            <textarea
              id="sbp-draft-summary"
              rows={3}
              value={shortSummary}
              onChange={(e) => setShortSummary(e.target.value)}
              aria-invalid={Boolean(formErrors.shortSummary)}
              placeholder="Describe what happened in plain language (e.g., renewal returned for outdated seal)."
            />
            {formErrors.shortSummary && (
              <p className="sbp-field-error" role="alert">
                {formErrors.shortSummary}
              </p>
            )}
          </div>
          <div className="sbp-field--full sbp-inline-checks">
            <label className="sbp-check-label">
              <input
                type="checkbox"
                checked={hasWrittenRejection}
                onChange={(e) => setHasWrittenRejection(e.target.checked)}
              />
              <span>Have written rejection note</span>
            </label>
            <label className="sbp-check-label">
              <input
                type="checkbox"
                checked={hasPaymentReceipt}
                onChange={(e) => setHasPaymentReceipt(e.target.checked)}
              />
              <span>Have payment receipt / ticket</span>
            </label>
          </div>
          <div className="sbp-field--full sbp-actions">
            <button type="submit" className="sbp-btn sbp-btn--primary">
              Save redacted draft locally
            </button>
          </div>
        </form>
        {draftStatus && (
          <p className="sbp-status-inline" role="status" aria-live="polite">
            {draftStatus}
          </p>
        )}

        <h4 className="sbp-subheading">Saved Local Drafts ({savedDrafts.length})</h4>
        {savedDrafts.length === 0 ? (
          <EmptyState
            compact
            title="No saved correction drafts yet"
            message="Drafts stay inside your browser only and are never sent to any government or third-party server."
          />
        ) : (
          <div className="sbp-stack-sm">
            {savedDrafts.map((draft) => {
              const formatted = formatCorrectionDraft(draft);
              return (
                <article key={draft.id} className="sbp-subcard">
                  <pre className="sbp-pre">{formatted}</pre>
                  <div className="sbp-actions">
                    <button
                      type="button"
                      className="sbp-btn"
                      onClick={() => downloadTextFile(`${draft.id}.txt`, formatted)}
                    >
                      Download draft (.txt)
                    </button>
                    <button
                      type="button"
                      className="sbp-btn sbp-btn--danger"
                      onClick={() => onDeleteDraft(draft.id)}
                    >
                      Delete draft
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export function RuleVersionsAndSourcesPanel({ passCategory, referenceDate }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [includeIllustrative, setIncludeIllustrative] = useState(true);

  const versionInfo = useMemo(() => compareRuleVersions(passCategory), [passCategory]);
  const jurisdictions = useMemo(
    () => Array.from(new Set(OFFICIAL_SOURCES.map((s) => s.jurisdiction))).sort(),
    [],
  );

  const filteredSources = useMemo(
    () =>
      filterOfficialSources(
        {
          query,
          status: statusFilter,
          jurisdiction: jurisdictionFilter,
          includeIllustrative,
        },
        referenceDate,
      ),
    [query, statusFilter, jurisdictionFilter, includeIllustrative, referenceDate],
  );

  const handleExportCsv = () => {
    downloadTextFile(
      'state-bus-pass-official-sources.csv',
      exportSourcesCsv(filteredSources),
      'text/csv;charset=utf-8',
    );
  };

  return (
    <div className="sbp-stack">
      <section className="sbp-card" aria-label="Rule version history">
        <h3 className="sbp-card__title">
          Rule Version History ({PASS_CATEGORY_META[passCategory]?.shortLabel || passCategory})
        </h3>
        {versionInfo.all.length === 0 ? (
          <EmptyState compact title="No version history recorded" message="Select another category." />
        ) : (
          <ol className="sbp-trace-list">
            {versionInfo.all.map((entry) => (
              <li key={entry.id} className="sbp-trace-item">
                <div className="sbp-trace-item__head">
                  <strong>
                    v{entry.ruleVersion} ({entry.id})
                  </strong>
                  <span
                    className={`sbp-badge ${entry.isCurrent ? 'sbp-badge--verified' : 'sbp-badge--expired'}`}
                  >
                    {entry.isCurrent ? '✓ Current' : 'Superseded'}
                  </span>
                </div>
                <p className="sbp-meta">
                  Effective: {entry.effectiveFrom}
                  {entry.validUntil ? ` · Ended: ${entry.validUntil}` : ' · Active'}
                  {entry.supersededBy ? ` · Superseded by: ${entry.supersededBy}` : ''}
                </p>
                <p className="sbp-body">{entry.changeSummary}</p>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="sbp-card" aria-label="Official source freshness register">
        <div className="sbp-card__head-inline">
          <h3 className="sbp-card__title">Official Source & Freshness Register</h3>
          <button type="button" className="sbp-btn" onClick={handleExportCsv}>
            Export CSV
          </button>
        </div>
        <div className="sbp-form-grid">
          <div className="sbp-field">
            <label htmlFor="sbp-src-search">Search sources</label>
            <input
              id="sbp-src-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search operator, authority, or gap..."
            />
          </div>
          <div className="sbp-field">
            <label htmlFor="sbp-src-status">Freshness status</label>
            <select
              id="sbp-src-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="verified">Verified</option>
              <option value="stale">Stale (&gt;120 days)</option>
              <option value="conflicting">Conflicting</option>
              <option value="expired">Expired</option>
              <option value="missing_fields">Missing fields</option>
              <option value="unavailable">URL unavailable</option>
            </select>
          </div>
          <div className="sbp-field">
            <label htmlFor="sbp-src-jurisdiction">Jurisdiction</label>
            <select
              id="sbp-src-jurisdiction"
              value={jurisdictionFilter}
              onChange={(e) => setJurisdictionFilter(e.target.value)}
            >
              <option value="all">All jurisdictions</option>
              {jurisdictions.map((jur) => (
                <option key={jur} value={jur}>
                  {jur}
                </option>
              ))}
            </select>
          </div>
          <div className="sbp-field sbp-field--align-end">
            <label className="sbp-check-label">
              <input
                type="checkbox"
                checked={includeIllustrative}
                onChange={(e) => setIncludeIllustrative(e.target.checked)}
              />
              <span>Include illustrative edge cases</span>
            </label>
          </div>
        </div>

        <p className="sbp-meta">
          Showing <strong>{filteredSources.length}</strong> source record(s) as of reference date{' '}
          <strong>{referenceDate}</strong>.
        </p>

        {filteredSources.length === 0 ? (
          <EmptyState
            compact
            title="No sources match your filters"
            message="Reset search or status filters to inspect all official sources."
            actionLabel="Reset filters"
            onAction={() => {
              setQuery('');
              setStatusFilter('all');
              setJurisdictionFilter('all');
              setIncludeIllustrative(true);
            }}
          />
        ) : (
          <div className="sbp-stack-sm">
            {filteredSources.map((src) => (
              <SourceCard key={src.id} source={src} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function ReportGapPanel({ defaultOperatorId, onAnnounce }) {
  const [operatorId, setOperatorId] = useState(defaultOperatorId || 'maharashtra_msrtc');
  const [gapType, setGapType] = useState('outdated_circular');
  const [officialReferenceUrl, setOfficialReferenceUrl] = useState('');
  const [details, setDetails] = useState('');
  const [errors, setErrors] = useState({});
  const [generatedDraft, setGeneratedDraft] = useState('');

  const sensitiveWarnings = useMemo(() => detectSensitivePatterns(details), [details]);

  const handleGenerate = (event) => {
    event.preventDefault();
    const validation = validateGapReportInput({
      operatorId,
      gapType,
      details,
      officialReferenceUrl,
    });
    if (!validation.valid) {
      setErrors(validation.errors);
      setGeneratedDraft('');
      return;
    }
    setErrors({});
    const formatted = formatGapReportDraft({
      operatorId,
      gapType,
      officialReferenceUrl,
      details,
    });
    setGeneratedDraft(formatted);
    onAnnounce?.('Generated sanitized data-gap report draft.');
  };

  return (
    <section className="sbp-card" aria-label="Report outdated, missing, or conflicting rule data">
      <h3 className="sbp-card__title">Report Outdated, Missing, or Conflicting Rule Data</h3>
      <p className="sbp-body">
        Generates a privacy-redacted issue draft for maintainers to review against an official
        circular. Nothing is transmitted automatically.
      </p>
      {sensitiveWarnings.length > 0 && (
        <div className="sbp-banner sbp-banner--warn" role="alert">
          Sensitive text detected ({sensitiveWarnings.join(', ')}). It will be redacted in the
          generated draft.
        </div>
      )}
      <form onSubmit={handleGenerate} noValidate className="sbp-form-grid">
        <div className="sbp-field">
          <label htmlFor="sbp-gap-op">Operator / State</label>
          <select
            id="sbp-gap-op"
            value={operatorId}
            onChange={(e) => setOperatorId(e.target.value)}
          >
            {OPERATORS.map((op) => (
              <option key={op.id} value={op.id}>
                {op.code} — {op.state}
              </option>
            ))}
          </select>
        </div>
        <div className="sbp-field">
          <label htmlFor="sbp-gap-type">Issue type</label>
          <select id="sbp-gap-type" value={gapType} onChange={(e) => setGapType(e.target.value)}>
            <option value="outdated_circular">Outdated / expired circular</option>
            <option value="conflicting_rule">Conflicting portal vs depot rule</option>
            <option value="missing_fee_or_deadline">Missing fee schedule or deadline</option>
            <option value="broken_link">Broken or moved official URL</option>
          </select>
        </div>
        <div className="sbp-field sbp-field--full">
          <label htmlFor="sbp-gap-url">Official HTTPS reference URL (optional)</label>
          <input
            id="sbp-gap-url"
            type="url"
            placeholder="https://..."
            value={officialReferenceUrl}
            onChange={(e) => setOfficialReferenceUrl(e.target.value)}
            aria-invalid={Boolean(errors.officialReferenceUrl)}
          />
          {errors.officialReferenceUrl && (
            <p className="sbp-field-error" role="alert">
              {errors.officialReferenceUrl}
            </p>
          )}
        </div>
        <div className="sbp-field sbp-field--full">
          <label htmlFor="sbp-gap-details">Describe the data gap (no personal data)</label>
          <textarea
            id="sbp-gap-details"
            rows={4}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            aria-invalid={Boolean(errors.details)}
            placeholder="Explain which rule, circular date, fee field, or link needs updating."
          />
          {errors.details && (
            <p className="sbp-field-error" role="alert">
              {errors.details}
            </p>
          )}
        </div>
        <div className="sbp-field--full sbp-actions">
          <button type="submit" className="sbp-btn sbp-btn--primary">
            Generate sanitized report draft
          </button>
        </div>
      </form>
      {generatedDraft && (
        <div className="sbp-subcard" role="status" aria-live="polite">
          <h4 className="sbp-subheading">Generated Issue Draft (Privacy-Minimized)</h4>
          <pre className="sbp-pre">{generatedDraft}</pre>
          <button
            type="button"
            className="sbp-btn"
            onClick={() => downloadTextFile('bus-pass-rules-gap-report.md', generatedDraft)}
          >
            Download draft (.md)
          </button>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="sbp-card" aria-label="Plain-language glossary">
      <h3 className="sbp-card__title">Plain-Language Bus Pass Glossary</h3>
      <dl className="sbp-glossary">
        {GLOSSARY_ITEMS.map((item) => (
          <div key={item.id} className="sbp-glossary__item">
            <dt>{item.term}</dt>
            <dd>{item.meaning}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
