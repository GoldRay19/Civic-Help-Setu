/**
 * @file AssistantPanels.jsx
 * @description Accessible sub-panels for the PDS Ration Portability and
 * Entitlement Dispute Assistant (#7274): official source cards, entitlement
 * verification safeguard panel, evidence checklist & draft builder, local
 * follow-up log, escalation ladder, source directory, gap reporter, and glossary.
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CENTRAL_NFSA_BASELINE,
  ESCALATION_LADDER,
  FOLLOW_UP_STAGE_LABELS,
  GLOSSARY_TERMS,
  ISSUE_TYPE_META,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildComplaintDraft,
  buildCorrectionDraft,
  buildEvidenceChecklist,
  buildFollowUpExports,
  evaluateEntitlementSafeguard,
  evaluateSourceFreshness,
  getSourceById,
} from './engine.js';
import { sanitizeFollowUpForStorage } from './privacy.js';
import {
  ALLOWED_CORRECTION_REASONS,
  ALLOWED_FOLLOWUP_STAGES,
  DEFAULT_REFERENCE_DATE,
  validateFollowUpEntry,
} from './schema.js';

const STATUS_BADGE_LABELS = {
  verified: 'Verified',
  stale: 'Stale (> review window)',
  conflicting: 'Conflicting / varies by state',
  unavailable: 'Unavailable',
  expired: 'Expired / superseded',
  missing: 'Missing locally',
  out_of_scope: 'Out of scope',
};

function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function StatusBadge({ status }) {
  const key = STATUS_BADGE_LABELS[status] ? status : 'missing';
  return (
    <span className={`pds-badge pds-badge--${key}`}>
      {STATUS_BADGE_LABELS[key]}
    </span>
  );
}

export function SourceLinkCard({ source, referenceDate = DEFAULT_REFERENCE_DATE }) {
  const freshness = source.freshness || evaluateSourceFreshness(source, referenceDate);
  const label = STATUS_BADGE_LABELS[freshness.effectiveStatus] || freshness.effectiveStatus;

  return (
    <article className="pds-card" aria-label={source.title}>
      <div className="pds-card-head">
        <h4 className="pds-card-title">{source.title}</h4>
        <StatusBadge status={freshness.effectiveStatus} />
      </div>
      <p className="pds-meta-line">
        <strong>Authority:</strong> {source.issuingAuthority} · <strong>Jurisdiction:</strong> {source.jurisdiction}
      </p>
      <p className="pds-meta-line">
        <strong>Last verified:</strong> {source.lastVerifiedDate || 'Not recorded'}
        {source.expiresOn ? ` · Expires: ${source.expiresOn}` : ''}
        {freshness.ageDays !== null ? ` (${freshness.ageDays}d ago; window ${freshness.maxAgeDays}d)` : ''}
      </p>
      <p className="pds-card-body">{source.summary}</p>
      {source.caveat && (
        <p className="pds-caveat">
          <strong>Caveat ({label}):</strong> {source.caveat}
        </p>
      )}
      {freshness.reasons.length > 0 && (
        <ul className="pds-reason-list">
          {freshness.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
      {freshness.safeUrl ? (
        <a
          className="pds-link"
          href={freshness.safeUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open official source (leaves Civic Help Setu)
        </a>
      ) : (
        <p className="pds-muted">No verified HTTPS link available — confirm directly with local office.</p>
      )}
    </article>
  );
}

export function EntitlementSafeguardPanel({
  cardCategory,
  onCardCategoryChange,
  stateId,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [memberCount, setMemberCount] = useState('4');
  const [receivedKg, setReceivedKg] = useState('');
  const [amountChargedInr, setAmountChargedInr] = useState('');
  const [includeStateTopUpClaim, setIncludeStateTopUpClaim] = useState(false);

  const result = useMemo(
    () =>
      evaluateEntitlementSafeguard({
        cardCategory,
        memberCount,
        receivedKg,
        amountChargedInr,
        stateId,
        includeStateTopUpClaim,
      }),
    [cardCategory, memberCount, receivedKg, amountChargedInr, stateId, includeStateTopUpClaim]
  );

  return (
    <section aria-labelledby="pds-entitlement-heading" className="pds-panel">
      <h2 id="pds-entitlement-heading" className="pds-section-title">
        Entitlement Verification &amp; Safeguard Checker
      </h2>
      <p className="pds-section-intro">
        This checker compares your reported foodgrain receipt strictly against the{' '}
        <strong>verified central NFSA 2013 Schedule I baseline</strong> (AAY / PHH). It never
        invents or adds unverified state top-ups, seasonal kits, or cash transfers.
      </p>

      <div className="pds-grid">
        <div className="pds-field">
          <label htmlFor="pds-ent-card">Confirmed card category</label>
          <select
            id="pds-ent-card"
            value={cardCategory}
            onChange={(e) => onCardCategoryChange(e.target.value)}
          >
            {Object.entries(CENTRAL_NFSA_BASELINE).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>
        </div>

        {cardCategory === 'phh' && (
          <div className="pds-field">
            <label htmlFor="pds-ent-members">Active seeded household members (PHH)</label>
            <input
              id="pds-ent-members"
              type="number"
              min="1"
              max="30"
              value={memberCount}
              onChange={(e) => setMemberCount(e.target.value)}
              aria-invalid={Boolean(result.errors?.memberCount)}
              aria-describedby={result.errors?.memberCount ? 'pds-ent-members-err' : undefined}
            />
            {result.errors?.memberCount && (
              <span id="pds-ent-members-err" className="pds-error-text" role="alert">
                {result.errors.memberCount}
              </span>
            )}
          </div>
        )}

        <div className="pds-field">
          <label htmlFor="pds-ent-received">Total grain actually received this month (kg, optional)</label>
          <input
            id="pds-ent-received"
            type="number"
            min="0"
            max="500"
            step="0.1"
            placeholder="e.g., 18"
            value={receivedKg}
            onChange={(e) => setReceivedKg(e.target.value)}
            aria-invalid={Boolean(result.errors?.receivedKg)}
            aria-describedby={result.errors?.receivedKg ? 'pds-ent-received-err' : undefined}
          />
          {result.errors?.receivedKg && (
            <span id="pds-ent-received-err" className="pds-error-text" role="alert">
              {result.errors.receivedKg}
            </span>
          )}
        </div>

        <div className="pds-field">
          <label htmlFor="pds-ent-amount">Amount charged at FPS (INR, optional)</label>
          <input
            id="pds-ent-amount"
            type="number"
            min="0"
            max="10000"
            step="1"
            placeholder="e.g., 0"
            value={amountChargedInr}
            onChange={(e) => setAmountChargedInr(e.target.value)}
            aria-invalid={Boolean(result.errors?.amountChargedInr)}
            aria-describedby={result.errors?.amountChargedInr ? 'pds-ent-amount-err' : undefined}
          />
          {result.errors?.amountChargedInr && (
            <span id="pds-ent-amount-err" className="pds-error-text" role="alert">
              {result.errors.amountChargedInr}
            </span>
          )}
        </div>
      </div>

      <label className="pds-checkbox-row">
        <input
          type="checkbox"
          checked={includeStateTopUpClaim}
          onChange={(e) => setIncludeStateTopUpClaim(e.target.checked)}
        />
        <span>I also expected state-specific add-ons (pulses, oil, sugar, extra rice, or cash DBT)</span>
      </label>

      <div className="pds-result-box" role="status" aria-live="polite">
        <div className="pds-card-head">
          <h3>Central Baseline Result</h3>
          <StatusBadge
            status={
              result.status === 'invalid_input'
                ? 'missing'
                : result.status === 'unverified_card_category'
                  ? 'unavailable'
                  : 'verified'
            }
          />
        </div>
        {result.expectedCentralKg !== null ? (
          <p className="pds-highlight-stat">
            Central NFSA baseline: <strong>{result.expectedCentralKg} kg/month</strong>
            {result.deficitKg !== null && result.deficitKg > 0 && (
              <> · Reported gap vs central baseline: <strong>{result.deficitKg} kg</strong></>
            )}
          </p>
        ) : (
          <p className="pds-highlight-stat">
            Expected quantity: <strong>Not calculated (unverified / non-NFSA category)</strong>
          </p>
        )}
        {result.statutoryCipLabel && (
          <p className="pds-meta-line">
            <strong>Statutory Pricing Reference:</strong> {result.statutoryCipLabel}
          </p>
        )}
        {result.pmgkayNote && (
          <p className="pds-meta-line">
            <strong>PMGKAY Note:</strong> {result.pmgkayNote}
          </p>
        )}
        {result.priceCheckNote && (
          <p className="pds-meta-line">
            <strong>Payment Check:</strong> {result.priceCheckNote}
          </p>
        )}
        <ul className="pds-list">
          {result.safeguardMessages.map((msg) => (
            <li key={msg}>{msg}</li>
          ))}
        </ul>
        <p className="pds-caveat">
          <strong>State-Specific Caveat:</strong> {result.stateCaveat}
        </p>
      </div>

      <div className="pds-stack">
        <h3>Official Sources Behind This Baseline</h3>
        {['src-nfsa-act', 'src-dfpd', 'src-essential-commodities'].map((id) => {
          const src = getSourceById(id);
          return src ? <SourceLinkCard key={id} source={src} referenceDate={referenceDate} /> : null;
        })}
      </div>
    </section>
  );
}

export function EvidenceAndDraftPanel({
  issueType,
  homeStateId,
  destinationStateId,
  cardCategory,
  checkedEvidenceIds,
  onToggleEvidence,
}) {
  const [incidentDate, setIncidentDate] = useState(DEFAULT_REFERENCE_DATE);
  const [shopAreaHint, setShopAreaHint] = useState('');
  const [summaryNotes, setSummaryNotes] = useState('');
  const [escalationTier, setEscalationTier] = useState('2');
  const [reviewConfirmed, setReviewConfirmed] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState('');

  const checklist = useMemo(() => buildEvidenceChecklist(issueType), [issueType]);
  const entitlementResult = useMemo(
    () => evaluateEntitlementSafeguard({ cardCategory, memberCount: 1, stateId: destinationStateId }),
    [cardCategory, destinationStateId]
  );

  const draft = useMemo(
    () =>
      buildComplaintDraft({
        issueType,
        homeStateId,
        destinationStateId,
        cardCategory,
        incidentDate,
        shopAreaHint,
        summaryNotes,
        escalationTier: Number(escalationTier),
        checkedEvidenceIds,
        entitlementResult: cardCategory === 'aay' ? entitlementResult : null,
      }),
    [
      issueType,
      homeStateId,
      destinationStateId,
      cardCategory,
      incidentDate,
      shopAreaHint,
      summaryNotes,
      escalationTier,
      checkedEvidenceIds,
      entitlementResult,
    ]
  );

  const handleCopy = async () => {
    if (!reviewConfirmed) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(draft.text);
        setCopyFeedback('Draft copied to clipboard. Remember to fill personal identifiers offline only.');
      } else {
        setCopyFeedback('Clipboard unavailable — use Download TXT or Print instead.');
      }
    } catch {
      setCopyFeedback('Could not copy automatically — use Download TXT or select the text below.');
    }
  };

  return (
    <section aria-labelledby="pds-draft-heading" className="pds-panel">
      <h2 id="pds-draft-heading" className="pds-section-title">
        Evidence Checklist &amp; Privacy-Safe Complaint Draft
      </h2>

      <h3>1. Tailored Evidence Checklist</h3>
      <p className="pds-section-intro">
        Mark what you have prepared offline. Nothing is uploaded.
      </p>
      <ul className="pds-checklist">
        {checklist.map((item) => {
          const checked = checkedEvidenceIds.includes(item.id);
          return (
            <li key={item.id} className="pds-checklist-item">
              <label className="pds-checkbox-row">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleEvidence(item.id)}
                />
                <span>
                  <strong>{item.required ? '[Required] ' : '[Optional] '}</strong>
                  {item.label}
                </span>
              </label>
              <p className="pds-meta-line">
                <strong>Privacy:</strong> {item.privacyTip} · <strong>Offline:</strong> {item.offlineAlternative}
              </p>
            </li>
          );
        })}
      </ul>

      <h3>2. Draft Complaint Template (Non-Sensitive)</h3>
      <div className="pds-grid">
        <div className="pds-field">
          <label htmlFor="pds-draft-tier">Target escalation level</label>
          <select
            id="pds-draft-tier"
            value={escalationTier}
            onChange={(e) => setEscalationTier(e.target.value)}
          >
            {ESCALATION_LADDER.map((step) => (
              <option key={step.tier} value={String(step.tier)}>
                Tier {step.tier}: {step.authority}
              </option>
            ))}
          </select>
        </div>

        <div className="pds-field">
          <label htmlFor="pds-draft-date">Incident date</label>
          <input
            id="pds-draft-date"
            type="date"
            value={incidentDate}
            onChange={(e) => setIncidentDate(e.target.value)}
          />
        </div>

        <div className="pds-field pds-field--full">
          <label htmlFor="pds-draft-area">FPS area / ward / locality (no house numbers or phone numbers)</label>
          <input
            id="pds-draft-area"
            type="text"
            placeholder="e.g., Ward 14 Fair Price Shop, Near Town Hall"
            value={shopAreaHint}
            onChange={(e) => setShopAreaHint(e.target.value)}
          />
        </div>

        <div className="pds-field pds-field--full">
          <label htmlFor="pds-draft-notes">What happened? (sensitive numbers are automatically redacted)</label>
          <textarea
            id="pds-draft-notes"
            rows={4}
            placeholder="Describe the error message, refusal, short-weighing, or delay..."
            value={summaryNotes}
            onChange={(e) => setSummaryNotes(e.target.value)}
          />
        </div>
      </div>

      {draft.detectedSensitive.length > 0 && (
        <div className="pds-banner pds-banner--error" role="alert">
          <strong>Privacy Shield Redaction Active:</strong> Detected and masked possible{' '}
          {draft.detectedSensitive.join(', ')}. Never paste Aadhaar, OTP, phone, email, or full ration card numbers.
        </div>
      )}

      <div className="pds-draft-preview-wrap">
        <label htmlFor="pds-draft-output" className="pds-sr-only">
          Generated complaint draft preview
        </label>
        <textarea
          id="pds-draft-output"
          readOnly
          rows={14}
          className="pds-draft-preview"
          value={draft.text}
        />
      </div>

      <label className="pds-checkbox-row">
        <input
          type="checkbox"
          checked={reviewConfirmed}
          onChange={(e) => setReviewConfirmed(e.target.checked)}
        />
        <span>
          I reviewed this draft, understand it is NOT submitted to any government authority, and will insert personal details only offline before filing.
        </span>
      </label>

      <div className="pds-actions">
        <button type="button" className="pds-btn pds-btn--primary" disabled={!reviewConfirmed} onClick={handleCopy}>
          Copy Draft
        </button>
        <button
          type="button"
          className="pds-btn"
          disabled={!reviewConfirmed}
          onClick={() => downloadTextFile('pds-complaint-draft.txt', draft.text)}
        >
          Download TXT
        </button>
        <button
          type="button"
          className="pds-btn"
          disabled={!reviewConfirmed}
          onClick={() => typeof window !== 'undefined' && window.print()}
        >
          Print Draft
        </button>
      </div>

      {copyFeedback && (
        <p className="pds-banner pds-banner--success" role="status" aria-live="polite">
          {copyFeedback}
        </p>
      )}
    </section>
  );
}

export function FollowUpLogPanel({
  entries,
  onAddEntry,
  onDeleteEntry,
  defaultIssueType,
  defaultHomeStateId,
  defaultDestStateId,
  defaultCardCategory,
  referenceDate,
  emptyTitle,
  emptyBody,
}) {
  const [shortLabel, setShortLabel] = useState('');
  const [stage, setStage] = useState('draft_prepared');
  const [incidentDate, setIncidentDate] = useState(referenceDate);
  const [nextActionDate, setNextActionDate] = useState('');
  const [notes, setNotes] = useState('');
  const [offlineReceiptAvailable, setOfflineReceiptAvailable] = useState(false);
  const [stageFilter, setStageFilter] = useState('all');
  const [errors, setErrors] = useState({});
  const [savedNotice, setSavedNotice] = useState('');

  const filteredEntries = useMemo(
    () => (stageFilter === 'all' ? entries : entries.filter((e) => e.stage === stageFilter)),
    [entries, stageFilter]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    const candidate = {
      shortLabel,
      issueType: defaultIssueType,
      stage,
      incidentDate,
      nextActionDate,
    };
    const validation = validateFollowUpEntry(candidate, referenceDate);
    if (!validation.valid) {
      setErrors(validation.errors);
      setSavedNotice('');
      return;
    }
    const cleanEntry = sanitizeFollowUpForStorage({
      id: `local-${Date.now()}`,
      shortLabel,
      issueType: defaultIssueType,
      homeStateId: defaultHomeStateId,
      destinationStateId: defaultDestStateId,
      cardCategory: defaultCardCategory,
      stage,
      incidentDate,
      nextActionDate,
      notes,
      offlineReceiptAvailable,
      updatedAt: new Date().toISOString(),
    });
    onAddEntry(cleanEntry);
    setShortLabel('');
    setNextActionDate('');
    setNotes('');
    setOfflineReceiptAvailable(false);
    setErrors({});
    setSavedNotice('Follow-up entry saved locally on this device (redacted, unverified draft).');
  };

  const handleExport = (format) => {
    const exportsData = buildFollowUpExports(entries);
    if (format === 'json') {
      downloadTextFile('pds-followup-log.json', exportsData.json, 'application/json;charset=utf-8');
    } else {
      downloadTextFile('pds-followup-log.csv', exportsData.csv, 'text/csv;charset=utf-8');
    }
  };

  return (
    <section aria-labelledby="pds-followup-heading" className="pds-panel">
      <h2 id="pds-followup-heading" className="pds-section-title">
        Local Follow-Up Chronology (Browser-Only)
      </h2>
      <p className="pds-section-intro">
        Entries are automatically redacted and stay strictly on this device. Clear them on shared computers.
      </p>

      <form onSubmit={handleSubmit} noValidate className="pds-form-card">
        <div className="pds-grid">
          <div className="pds-field">
            <label htmlFor="pds-fu-label">Short non-personal label *</label>
            <input
              id="pds-fu-label"
              type="text"
              placeholder="e.g., Dec e-PoS portability refusal"
              value={shortLabel}
              onChange={(e) => setShortLabel(e.target.value)}
              aria-invalid={Boolean(errors.shortLabel)}
            />
            {errors.shortLabel && (
              <span className="pds-error-text" role="alert">
                {errors.shortLabel}
              </span>
            )}
          </div>

          <div className="pds-field">
            <label htmlFor="pds-fu-stage">Current stage</label>
            <select id="pds-fu-stage" value={stage} onChange={(e) => setStage(e.target.value)}>
              {ALLOWED_FOLLOWUP_STAGES.map((st) => (
                <option key={st} value={st}>
                  {FOLLOW_UP_STAGE_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          <div className="pds-field">
            <label htmlFor="pds-fu-date">Incident date *</label>
            <input
              id="pds-fu-date"
              type="date"
              value={incidentDate}
              onChange={(e) => setIncidentDate(e.target.value)}
              aria-invalid={Boolean(errors.incidentDate)}
            />
            {errors.incidentDate && (
              <span className="pds-error-text" role="alert">
                {errors.incidentDate}
              </span>
            )}
          </div>

          <div className="pds-field">
            <label htmlFor="pds-fu-next">Next check-in date (optional)</label>
            <input
              id="pds-fu-next"
              type="date"
              value={nextActionDate}
              onChange={(e) => setNextActionDate(e.target.value)}
              aria-invalid={Boolean(errors.nextActionDate)}
            />
            {errors.nextActionDate && (
              <span className="pds-error-text" role="alert">
                {errors.nextActionDate}
              </span>
            )}
          </div>

          <div className="pds-field pds-field--full">
            <label htmlFor="pds-fu-notes">Short note (auto-redacted)</label>
            <textarea
              id="pds-fu-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        <label className="pds-checkbox-row">
          <input
            type="checkbox"
            checked={offlineReceiptAvailable}
            onChange={(e) => setOfflineReceiptAvailable(e.target.checked)}
          />
          <span>I have a stamped offline acknowledgment or e-PoS slip stored separately</span>
        </label>

        <div className="pds-actions">
          <button type="submit" className="pds-btn pds-btn--primary">
            Add Local Entry
          </button>
          <button type="button" className="pds-btn" disabled={entries.length === 0} onClick={() => handleExport('json')}>
            Export JSON
          </button>
          <button type="button" className="pds-btn" disabled={entries.length === 0} onClick={() => handleExport('csv')}>
            Export CSV
          </button>
        </div>
      </form>

      {savedNotice && (
        <p className="pds-banner pds-banner--success" role="status" aria-live="polite">
          {savedNotice}
        </p>
      )}

      <div className="pds-filter-bar">
        <label htmlFor="pds-fu-filter">Filter by stage:</label>
        <select
          id="pds-fu-filter"
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
        >
          <option value="all">All stages ({entries.length})</option>
          {ALLOWED_FOLLOWUP_STAGES.map((st) => (
            <option key={st} value={st}>
              {FOLLOW_UP_STAGE_LABELS[st]}
            </option>
          ))}
        </select>
      </div>

      {filteredEntries.length === 0 ? (
        <EmptyState
          title={emptyTitle}
          message={emptyBody}
          actionLabel={stageFilter !== 'all' ? 'Reset stage filter' : ''}
          onAction={stageFilter !== 'all' ? () => setStageFilter('all') : null}
          compact
        />
      ) : (
        <ul className="pds-entry-list">
          {filteredEntries.map((entry) => (
            <li key={entry.id} className="pds-card">
              <div className="pds-card-head">
                <h4>{entry.shortLabel}</h4>
                <button
                  type="button"
                  className="pds-btn pds-btn--danger"
                  onClick={() => onDeleteEntry(entry.id)}
                  aria-label={`Remove ${entry.shortLabel}`}
                >
                  Remove
                </button>
              </div>
              <p className="pds-meta-line">
                <strong>Stage:</strong> {FOLLOW_UP_STAGE_LABELS[entry.stage] || entry.stage} ·{' '}
                <strong>Issue:</strong> {ISSUE_TYPE_META[entry.issueType]?.label || entry.issueType} ·{' '}
                <strong>Date:</strong> {entry.incidentDate}
              </p>
              {entry.nextActionDate && (
                <p className="pds-meta-line">
                  <strong>Next review:</strong> {entry.nextActionDate}
                </p>
              )}
              {entry.notes && <p className="pds-card-body">{entry.notes}</p>}
              <p className="pds-muted">
                Local unverified draft · Offline receipt: {entry.offlineReceiptAvailable ? 'Yes' : 'No'}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function EscalationPanel({ referenceDate }) {
  return (
    <section aria-labelledby="pds-escalation-heading" className="pds-panel">
      <h2 id="pds-escalation-heading" className="pds-section-title">
        Statutory Grievance Escalation Ladder
      </h2>
      <p className="pds-section-intro">
        Follow these tiers in sequence where practical, keeping stamped offline acknowledgments at each step. Timelines and fees are marked unverified where state notifications differ.
      </p>
      <div className="pds-stack">
        {ESCALATION_LADDER.map((tier) => {
          const src = getSourceById(tier.sourceId);
          const fresh = src ? evaluateSourceFreshness(src, referenceDate) : null;
          return (
            <article key={tier.tier} className="pds-card">
              <div className="pds-card-head">
                <h3>
                  Tier {tier.tier}: {tier.authority}
                </h3>
                {fresh && <StatusBadge status={fresh.effectiveStatus} />}
              </div>
              <p className="pds-meta-line">
                <strong>Level:</strong> {tier.level}
              </p>
              <p className="pds-card-body">{tier.whenToUse}</p>
              <p className="pds-meta-line">
                <strong>Timeline / SLA:</strong> {tier.timelineLabel}
              </p>
              <p className="pds-meta-line">
                <strong>Fees:</strong> {tier.feeLabel}
              </p>
              <p className="pds-meta-line">
                <strong>Offline channel:</strong> {tier.offlineChannel}
              </p>
              {src && (
                <p className="pds-meta-line">
                  <strong>Jurisdiction:</strong> {src.jurisdiction} ·{' '}
                  <strong>Last verified:</strong> {src.lastVerifiedDate || 'Not recorded'}
                </p>
              )}
              {fresh?.safeUrl && (
                <a className="pds-link" href={fresh.safeUrl} target="_blank" rel="noopener noreferrer">
                  {src.title} (leaves Civic Help Setu)
                </a>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function SourcesDirectoryPanel({ referenceDate }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const evaluated = useMemo(
    () =>
      OFFICIAL_SOURCES.map((src) => ({
        ...src,
        freshness: evaluateSourceFreshness(src, referenceDate),
      })),
    [referenceDate]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return evaluated.filter((item) => {
      if (statusFilter !== 'all' && item.freshness.effectiveStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.jurisdiction.toLowerCase().includes(q) ||
        item.issuingAuthority.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      );
    });
  }, [evaluated, query, statusFilter]);

  return (
    <section aria-labelledby="pds-sources-heading" className="pds-panel">
      <h2 id="pds-sources-heading" className="pds-section-title">
        Official Sources, Freshness &amp; Known Data Gaps
      </h2>
      <p className="pds-section-intro">
        Evaluated against reference date <strong>{referenceDate}</strong>. Missing, conflicting, expired, unavailable, and out-of-scope entries are intentionally kept visible.
      </p>

      <div className="pds-grid">
        <div className="pds-field">
          <label htmlFor="pds-src-search">Search sources</label>
          <input
            id="pds-src-search"
            type="search"
            placeholder="e.g., Delhi, ONORC, helpline, DGRO"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="pds-field">
          <label htmlFor="pds-src-status">Filter by status</label>
          <select
            id="pds-src-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses ({evaluated.length})</option>
            {Object.entries(STATUS_BADGE_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching sources"
          message="Try clearing your search or status filter."
          actionLabel="Reset filters"
          onAction={() => {
            setQuery('');
            setStatusFilter('all');
          }}
          compact
        />
      ) : (
        <div className="pds-stack">
          {filtered.map((source) => (
            <SourceLinkCard key={source.id} source={source} referenceDate={referenceDate} />
          ))}
        </div>
      )}
    </section>
  );
}

export function CorrectionReportPanel({ defaultStateId }) {
  const [reason, setReason] = useState('outdated_policy');
  const [stateId, setStateId] = useState(defaultStateId);
  const [sourceId, setSourceId] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState(null);

  const handleGenerate = (e) => {
    e.preventDefault();
    const built = buildCorrectionDraft({ reason, stateId, sourceId, officialUrl, summary });
    setResult(built);
  };

  return (
    <section aria-labelledby="pds-correction-heading" className="pds-panel">
      <h2 id="pds-correction-heading" className="pds-section-title">
        Report a Data Gap or Outdated Source (Zero-PII Draft)
      </h2>
      <p className="pds-section-intro">
        Generate a redacted description to share in a repository issue or maintainer review. Nothing is submitted automatically.
      </p>

      <form onSubmit={handleGenerate} noValidate className="pds-form-card">
        <div className="pds-grid">
          <div className="pds-field">
            <label htmlFor="pds-corr-reason">Reason</label>
            <select id="pds-corr-reason" value={reason} onChange={(e) => setReason(e.target.value)}>
              {ALLOWED_CORRECTION_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
          <div className="pds-field">
            <label htmlFor="pds-corr-state">Jurisdiction</label>
            <select id="pds-corr-state" value={stateId} onChange={(e) => setStateId(e.target.value)}>
              {STATE_PROFILES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="pds-field">
            <label htmlFor="pds-corr-src">Source ID (optional)</label>
            <input
              id="pds-corr-src"
              type="text"
              placeholder="e.g., src-state-up"
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)}
            />
          </div>
          <div className="pds-field">
            <label htmlFor="pds-corr-url">Official HTTPS URL (optional)</label>
            <input
              id="pds-corr-url"
              type="url"
              placeholder="https://nfsa.gov.in/"
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
            />
            {result?.errors?.officialUrl && (
              <span className="pds-error-text" role="alert">
                {result.errors.officialUrl}
              </span>
            )}
          </div>
          <div className="pds-field pds-field--full">
            <label htmlFor="pds-corr-summary">Describe the discrepancy (15–600 chars, no personal data) *</label>
            <textarea
              id="pds-corr-summary"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
            {result?.errors?.summary && (
              <span className="pds-error-text" role="alert">
                {result.errors.summary}
              </span>
            )}
          </div>
        </div>
        <button type="submit" className="pds-btn pds-btn--primary">
          Generate Redacted Issue Draft
        </button>
      </form>

      {result?.valid && (
        <div className="pds-result-box" role="status" aria-live="polite">
          {result.detectedSensitive.length > 0 && (
            <p className="pds-banner pds-banner--error">
              Masked possible sensitive values: {result.detectedSensitive.join(', ')}.
            </p>
          )}
          <textarea readOnly rows={9} className="pds-draft-preview" value={result.draftText} />
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section aria-labelledby="pds-glossary-heading" className="pds-panel">
      <h2 id="pds-glossary-heading" className="pds-section-title">
        Plain-Language PDS Glossary
      </h2>
      <dl className="pds-glossary">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="pds-card">
            <dt className="pds-card-title">{item.term}</dt>
            <dd className="pds-card-body">{item.plain}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
