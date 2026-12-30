/**
 * @file WorkspacePanels.jsx
 * @description Accessible, modular UI panels for the PDS Portability and
 * Ration Entitlement Dispute Assistant (#6894). Every official source card
 * surfaces issuing authority, HTTPS URL, last-verified date, applicable
 * geography, rule/notice version, and freshness badge at point of use.
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CORRECTION_ISSUE_META,
  JURISDICTION_TIER_META,
  OFFICIAL_PROCESS_STAGES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildSafeGrievanceDraft,
  buildSanitizedCorrectionDraft,
  exportFollowUpsToCsv,
  exportFollowUpsToJson,
  filterAndEvaluateSources,
  getStageById,
} from './engine.js';
import { detectSensitiveData, redactWithAudit } from './privacy.js';
import {
  CASE_STAGE_IDS,
  CORRECTION_ISSUE_TYPES,
  DATA_STATUSES,
  DEFAULT_REFERENCE_DATE,
  JURISDICTION_TIERS,
  MAX_LOCAL_RECORDS,
  validateFollowUpEntry,
} from './schema.js';
import { PDS_GLOSSARY } from './translations.js';

const STATUS_BADGE_META = {
  verified: { symbol: '✓', className: 'pds-badge--verified' },
  stale: { symbol: '!', className: 'pds-badge--stale' },
  conflicting: { symbol: '⇄', className: 'pds-badge--conflicting' },
  incomplete: { symbol: '?', className: 'pds-badge--incomplete' },
  unavailable: { symbol: '∅', className: 'pds-badge--unavailable' },
  superseded: { symbol: '↪', className: 'pds-badge--superseded' },
};

function triggerTextDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    // Gracefully skip download if blocked by restricted browser context.
  }
}

export function SourceMetadataCard({ evaluated, compact = false }) {
  if (!evaluated || !evaluated.source) return null;
  const { source, effectiveStatus, badgeLabel, ageDays, safeUrl, reasons } = evaluated;
  const badge = STATUS_BADGE_META[effectiveStatus] || STATUS_BADGE_META.incomplete;
  const tierMeta = JURISDICTION_TIER_META[source.jurisdictionTier];

  return (
    <article
      className={`pds-source-card ${compact ? 'pds-source-card--compact' : ''}`}
      data-status={effectiveStatus}
      data-testid={`source-card-${source.id}`}
    >
      <div className="pds-source-card__top">
        <div>
          <span className="pds-tier-chip">
            {tierMeta ? tierMeta.label : source.jurisdictionTier}
          </span>
          {source.dataKind === 'illustrative_edge_case' && (
            <span className="pds-kind-chip">Illustrative edge case</span>
          )}
          <h4 className="pds-source-card__title">{source.title}</h4>
        </div>
        <span className={`pds-badge ${badge.className}`} aria-label={`Status: ${badgeLabel}`}>
          <span aria-hidden="true">{badge.symbol}</span> {badgeLabel}
        </span>
      </div>

      {!compact && <p className="pds-source-card__summary">{source.summary}</p>}

      <dl className="pds-meta-grid">
        <div>
          <dt>Issuing authority</dt>
          <dd>{source.issuingAuthority}</dd>
        </div>
        <div>
          <dt>Applicable geography</dt>
          <dd>{source.applicableGeography}</dd>
        </div>
        <div>
          <dt>Rule / notice version</dt>
          <dd>{source.ruleVersion}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>
            {source.lastVerifiedDate
              ? `${source.lastVerifiedDate}${ageDays !== null ? ` (${ageDays}d ago · window ${source.freshnessWindowDays}d)` : ''}`
              : 'Not verified / unavailable'}
          </dd>
        </div>
        <div className="pds-meta-grid__wide">
          <dt>Official source URL</dt>
          <dd>
            {safeUrl ? (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pds-ext-link"
              >
                {safeUrl} <span aria-hidden="true">↗</span>
                <span className="pds-sr-only"> (opens official external website in new tab)</span>
              </a>
            ) : (
              <span className="pds-muted">No verified HTTPS link indexed — check official state directory.</span>
            )}
          </dd>
        </div>
      </dl>

      {reasons.length > 0 && (
        <ul className="pds-reason-list" aria-label="Verification notes">
          {reasons.map((reason, idx) => (
            <li key={`${source.id}-r-${idx}`}>{reason}</li>
          ))}
        </ul>
      )}
      {source.notes && !compact && (
        <p className="pds-source-card__note">{source.notes}</p>
      )}
    </article>
  );
}

export function JurisdictionGuidePanel({ plan, plainMode = false, lowBandwidth = false }) {
  if (!plan) {
    return (
      <EmptyState
        title="Complete the guided questions above"
        message="Choose your home state, portability mode, local area type, and issue scenario to view central, state, district, and local-body roles with point-of-use official sources."
      />
    );
  }

  return (
    <div className="pds-stack">
      {plan.warnings.length > 0 && (
        <section aria-label="Important caveats and data-freshness notices" className="pds-stack--sm">
          {plan.warnings.map((w, idx) => (
            <div
              key={`warn-${idx}`}
              className={`pds-callout pds-callout--${w.severity}`}
              role={w.severity === 'caution' ? 'alert' : 'status'}
            >
              <strong>{w.title}:</strong> {w.detail}
            </div>
          ))}
        </section>
      )}

      <section className="pds-card" aria-labelledby="pds-decision-heading">
        <h2 id="pds-decision-heading" className="pds-h2">
          {plainMode ? plan.scenario.plainTitle : plan.scenario.title}
        </h2>
        <p className="pds-body">{plan.scenario.summary}</p>

        <div className="pds-split-grid">
          <div>
            <h3 className="pds-h3">Key decision points</h3>
            <ol className="pds-list pds-list--ordered">
              {plan.scenario.decisionPoints.map((pt, idx) => (
                <li key={`dp-${idx}`}>{pt}</li>
              ))}
            </ol>
            <p className="pds-callout pds-callout--info">
              <strong>Official guidance reminder:</strong> {plan.scenario.officialAlternativeGuidance}
            </p>
          </div>
          <div>
            <h3 className="pds-h3">Safety checks (do not do)</h3>
            <ul className="pds-list">
              {plan.scenario.doNotList.map((item, idx) => (
                <li key={`dn-${idx}`}>{item}</li>
              ))}
            </ul>
            <p className="pds-muted">
              Recommended process stage: <strong>{plan.recommendedStage.title}</strong>
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="pds-tiers-heading" className="pds-stack">
        <h2 id="pds-tiers-heading" className="pds-h2">
          4-Tier Jurisdiction Breakdown ({plan.portabilityMeta.shortLabel})
        </h2>
        <p className="pds-muted">
          Showing central, state/UT, district, and local-body variation with official sources and
          freshness checks at point of use (reference date: {plan.generatedFromDate}).
        </p>

        {plan.tiers.map((tier) => (
          <section key={tier.id} className="pds-card pds-tier-section" aria-label={tier.label}>
            <div className="pds-tier-header">
              <span className="pds-tier-chip">{tier.label}</span>
              <h3 className="pds-h3">{tier.authoritySummary}</h3>
            </div>
            <p className="pds-body"><strong>Active role for your case:</strong> {tier.activeRole}</p>
            <div className="pds-split-grid pds-split-grid--compact">
              <p className="pds-body"><strong>What this tier handles:</strong> {tier.responsibility}</p>
              <p className="pds-body"><strong>What this tier cannot do:</strong> {tier.cannotDo}</p>
            </div>

            {tier.stateHighlights && (
              <div className="pds-state-highlights">
                {tier.stateHighlights.map(({ role, profile }) => (
                  <div key={`${role}-${profile.id}`} className="pds-subcard">
                    <span className="pds-eyebrow-sm">{role}</span>
                    <strong>{profile.name}</strong>
                    <p>{profile.portalNote}</p>
                    <p className="pds-muted"><strong>Local variation:</strong> {profile.localBodyHint}</p>
                    <p className="pds-callout pds-callout--warning">{profile.stateVariationFlag}</p>
                  </div>
                ))}
              </div>
            )}

            {tier.localBodyVariation && (
              <div className="pds-subcard">
                <span className="pds-eyebrow-sm">{tier.localBodyVariation.label}</span>
                <p><strong>First local office:</strong> {tier.localBodyVariation.firstOffice}</p>
                <p><strong>Local oversight:</strong> {tier.localBodyVariation.localOversight}</p>
                <ul className="pds-list">
                  {tier.localBodyVariation.practicalNotes.map((note, idx) => (
                    <li key={`lb-${idx}`}>{note}</li>
                  ))}
                </ul>
              </div>
            )}

            {tier.evaluatedSources.length > 0 && (
              <div className="pds-source-grid">
                {tier.evaluatedSources.map((ev) => (
                  <SourceMetadataCard
                    key={`${tier.id}-${ev.source.id}`}
                    evaluated={ev}
                    compact={lowBandwidth}
                  />
                ))}
              </div>
            )}
          </section>
        ))}
      </section>
    </div>
  );
}

export function DocumentPrepPanel({ plan, checkedDocIds, onToggleDoc }) {
  if (!plan) {
    return (
      <EmptyState
        title="No scenario selected"
        message="Choose a portability or entitlement issue above to generate your document preparation checklist."
      />
    );
  }

  const { required, optional } = plan.checklist;
  const requiredChecked = required.filter((d) => checkedDocIds.includes(d.id)).length;

  const renderItem = (item, isRequired) => {
    const checked = checkedDocIds.includes(item.id);
    return (
      <li key={item.id} className={`pds-check-item ${item.keepOfflineOnly ? 'pds-check-item--private' : ''}`}>
        <label className="pds-check-label">
          <input
            type="checkbox"
            checked={checked}
            onChange={() => onToggleDoc(item.id)}
          />
          <span>
            <strong>{item.label}</strong>{' '}
            <span className="pds-tag">{isRequired ? 'Required' : 'Optional'}</span>{' '}
            {item.keepOfflineOnly && (
              <span className="pds-tag pds-tag--private">Keep offline only</span>
            )}
            <span className="pds-check-detail">{item.detail}</span>
          </span>
        </label>
      </li>
    );
  };

  return (
    <section className="pds-card" aria-labelledby="pds-docs-heading">
      <div className="pds-panel-header">
        <div>
          <h2 id="pds-docs-heading" className="pds-h2">Document Preparation Checklist</h2>
          <p className="pds-muted">
            Scenario: {plan.scenario.title} · {requiredChecked}/{required.length} required items checked
          </p>
        </div>
        <div className="pds-progress-pill" role="status" aria-live="polite">
          {requiredChecked} of {required.length} ready
        </div>
      </div>

      <div className="pds-callout pds-callout--caution" role="note">
        <strong>Do NOT upload or paste identity documents here.</strong> Keep Aadhaar cards,
        original ration cards, OTP messages, and printed receipts strictly offline or inside
        verified official <code>.gov.in</code> / <code>.nic.in</code> portals.
      </div>

      <h3 className="pds-h3">Required preparation</h3>
      <ul className="pds-checklist">{required.map((item) => renderItem(item, true))}</ul>

      {optional.length > 0 && (
        <>
          <h3 className="pds-h3">Helpful optional items</h3>
          <ul className="pds-checklist">{optional.map((item) => renderItem(item, false))}</ul>
        </>
      )}
    </section>
  );
}

export function ProcessAndStatusPanel({
  followUps,
  onAddFollowUp,
  onDeleteFollowUp,
  referenceDate = DEFAULT_REFERENCE_DATE,
  recommendedStageId = 'prepared_locally',
}) {
  const [shortLabel, setShortLabel] = useState('');
  const [stage, setStage] = useState(recommendedStageId);
  const [jurisdictionTier, setJurisdictionTier] = useState('local_body');
  const [eventDate, setEventDate] = useState(referenceDate);
  const [nextCheckDate, setNextCheckDate] = useState('');
  const [note, setNote] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState('');

  const liveSensitiveFindings = useMemo(
    () => Array.from(new Set([...detectSensitiveData(shortLabel), ...detectSensitiveData(note)])),
    [shortLabel, note]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    const validation = validateFollowUpEntry(
      { shortLabel, stage, eventDate, nextCheckDate, note },
      { referenceDate }
    );
    if (!validation.valid) {
      setFormErrors(validation.fieldErrors);
      setStatusMessage('Please fix the highlighted validation errors.');
      return;
    }
    if (followUps.length >= MAX_LOCAL_RECORDS) {
      setFormErrors({ form: `Local log limit reached (${MAX_LOCAL_RECORDS} entries). Export or remove old entries first.` });
      return;
    }

    const labelAudit = redactWithAudit(shortLabel, { max: 100, multiline: false });
    const noteAudit = redactWithAudit(note, { max: 500, multiline: true });
    const record = {
      id: `fu-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      shortLabel: labelAudit.text,
      stage,
      eventDate,
      nextCheckDate: nextCheckDate || '',
      jurisdictionTier,
      note: noteAudit.text,
      hasRedactions: labelAudit.wasRedacted || noteAudit.wasRedacted,
      dataKind: 'local_draft_unverified',
      updatedAt: referenceDate,
    };

    onAddFollowUp(record);
    setShortLabel('');
    setNote('');
    setNextCheckDate('');
    setFormErrors({});
    setStatusMessage(
      record.hasRedactions
        ? 'Entry added locally with sensitive identifiers automatically redacted.'
        : 'Non-sensitive entry added to your local log.'
    );
  };

  const handlePrefillFirst = () => {
    setShortLabel('FPS visit - noted error wording');
    setStage(recommendedStageId);
    setEventDate(referenceDate);
    setNote('Recorded shop error category without card or phone numbers.');
    setFormErrors({});
    setStatusMessage('Prefilled sample non-sensitive entry. Review and click "Add log entry".');
  };

  return (
    <div className="pds-stack">
      <section className="pds-card" aria-labelledby="pds-stages-heading">
        <h2 id="pds-stages-heading" className="pds-h2">Official Process Stages & Status Explanations</h2>
        <p className="pds-muted">
          No live status is queried from any government server. Use this guide to understand what
          each stage means and verify timelines strictly on official state portals.
        </p>
        <ol className="pds-stage-list">
          {OFFICIAL_PROCESS_STAGES.map((st) => (
            <li
              key={st.id}
              className={`pds-stage-item ${st.id === recommendedStageId ? 'pds-stage-item--recommended' : ''}`}
            >
              <div className="pds-stage-item__top">
                <span className="pds-stage-num">{st.order}</span>
                <h3 className="pds-h3">{st.title}</h3>
                <span className="pds-tier-chip">
                  {JURISDICTION_TIER_META[st.tier]?.label || st.tier}
                </span>
                {st.id === recommendedStageId && (
                  <span className="pds-tag">Suggested starting point</span>
                )}
              </div>
              <p className="pds-body">{st.explanation}</p>
              <p className="pds-muted"><strong>Next step:</strong> {st.nextStep}</p>
              <p className="pds-muted"><strong>Timeline note:</strong> {st.slaNote}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="pds-card" aria-labelledby="pds-log-heading">
        <div className="pds-panel-header">
          <div>
            <h2 id="pds-log-heading" className="pds-h2">Local Follow-Up Chronology (Redacted)</h2>
            <p className="pds-muted">
              Stays on this device only (and saved across reloads only when opt-in storage is enabled).
            </p>
          </div>
          {followUps.length > 0 && (
            <div className="pds-btn-row">
              <button
                type="button"
                className="pds-btn pds-btn--secondary"
                onClick={() =>
                  triggerTextDownload(
                    'pds-follow-up-log.csv',
                    exportFollowUpsToCsv(followUps),
                    'text/csv;charset=utf-8'
                  )
                }
              >
                Export CSV
              </button>
              <button
                type="button"
                className="pds-btn pds-btn--secondary"
                onClick={() =>
                  triggerTextDownload(
                    'pds-follow-up-log.json',
                    exportFollowUpsToJson(followUps),
                    'application/json'
                  )
                }
              >
                Export JSON
              </button>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="pds-form" noValidate>
          {formErrors.form && (
            <div className="pds-callout pds-callout--caution" role="alert">{formErrors.form}</div>
          )}
          <div className="pds-form-grid">
            <div className="pds-field">
              <label htmlFor="pds-fu-label">Short label (no personal IDs)</label>
              <input
                id="pds-fu-label"
                type="text"
                value={shortLabel}
                onChange={(e) => setShortLabel(e.target.value)}
                placeholder="e.g., FPS visit - auth failed"
                aria-invalid={Boolean(formErrors.shortLabel)}
                aria-describedby={formErrors.shortLabel ? 'pds-fu-label-err' : undefined}
              />
              {formErrors.shortLabel && (
                <span id="pds-fu-label-err" className="pds-field-error" role="alert">
                  {formErrors.shortLabel}
                </span>
              )}
            </div>

            <div className="pds-field">
              <label htmlFor="pds-fu-stage">Process stage</label>
              <select
                id="pds-fu-stage"
                value={stage}
                onChange={(e) => setStage(e.target.value)}
              >
                {CASE_STAGE_IDS.map((id) => (
                  <option key={id} value={id}>{getStageById(id).title}</option>
                ))}
              </select>
            </div>

            <div className="pds-field">
              <label htmlFor="pds-fu-tier">Authority tier</label>
              <select
                id="pds-fu-tier"
                value={jurisdictionTier}
                onChange={(e) => setJurisdictionTier(e.target.value)}
              >
                {JURISDICTION_TIERS.map((tierId) => (
                  <option key={tierId} value={tierId}>{JURISDICTION_TIER_META[tierId].label}</option>
                ))}
              </select>
            </div>

            <div className="pds-field">
              <label htmlFor="pds-fu-date">Event date</label>
              <input
                id="pds-fu-date"
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                aria-invalid={Boolean(formErrors.eventDate)}
                aria-describedby={formErrors.eventDate ? 'pds-fu-date-err' : undefined}
              />
              {formErrors.eventDate && (
                <span id="pds-fu-date-err" className="pds-field-error" role="alert">
                  {formErrors.eventDate}
                </span>
              )}
            </div>

            <div className="pds-field">
              <label htmlFor="pds-fu-next">Next check date (optional)</label>
              <input
                id="pds-fu-next"
                type="date"
                value={nextCheckDate}
                onChange={(e) => setNextCheckDate(e.target.value)}
                aria-invalid={Boolean(formErrors.nextCheckDate)}
              />
              {formErrors.nextCheckDate && (
                <span className="pds-field-error" role="alert">{formErrors.nextCheckDate}</span>
              )}
            </div>
          </div>

          <div className="pds-field">
            <label htmlFor="pds-fu-note">Non-sensitive note (auto-redacted before storing)</label>
            <textarea
              id="pds-fu-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note error wording, stock board status, or office reply without Aadhaar/OTP/ration card/phone numbers."
              aria-invalid={Boolean(formErrors.note)}
            />
            {formErrors.note && (
              <span className="pds-field-error" role="alert">{formErrors.note}</span>
            )}
          </div>

          {liveSensitiveFindings.length > 0 && (
            <div className="pds-callout pds-callout--caution" role="alert">
              <strong>Privacy shield active:</strong> Detected {liveSensitiveFindings.join(', ')}.
              These will be automatically redacted before saving locally or exporting.
            </div>
          )}

          <div className="pds-btn-row">
            <button type="submit" className="pds-btn pds-btn--primary">
              Add log entry
            </button>
            <button type="button" className="pds-btn pds-btn--secondary" onClick={handlePrefillFirst}>
              Fill sample note
            </button>
          </div>
          {statusMessage && (
            <p className="pds-status-msg" role="status" aria-live="polite">{statusMessage}</p>
          )}
        </form>

        <div className="pds-log-list-wrap">
          {followUps.length === 0 ? (
            <EmptyState
              compact
              title="No local follow-up entries yet"
              message="Track your FPS visits, supply-office dates, and DGRO follow-ups privately in this browser without entering personal IDs."
              actionLabel="Prefill first sample note"
              onAction={handlePrefillFirst}
            />
          ) : (
            <ul className="pds-log-list" aria-label="Saved local follow-up entries">
              {followUps.map((entry) => (
                <li key={entry.id} className="pds-log-item">
                  <div className="pds-log-item__top">
                    <div>
                      <strong>{entry.shortLabel}</strong>
                      <div className="pds-log-item__meta">
                        <span>{entry.eventDate}</span>
                        <span>· {getStageById(entry.stage).title}</span>
                        <span>· {JURISDICTION_TIER_META[entry.jurisdictionTier]?.label || entry.jurisdictionTier}</span>
                        {entry.hasRedactions && (
                          <span className="pds-tag pds-tag--private">Auto-redacted</span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="pds-btn pds-btn--danger"
                      onClick={() => onDeleteFollowUp(entry.id)}
                      aria-label={`Remove entry ${entry.shortLabel}`}
                    >
                      Remove
                    </button>
                  </div>
                  {entry.note && <p className="pds-body">{entry.note}</p>}
                  {entry.nextCheckDate && (
                    <p className="pds-muted">Next check reminder: {entry.nextCheckDate}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

export function EscalationAndDraftPanel({
  plan,
  checkedDocIds,
  draftNote,
  onChangeDraftNote,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [copiedNotice, setCopiedNotice] = useState('');

  const liveFindings = useMemo(() => detectSensitiveData(draftNote), [draftNote]);
  const draft = useMemo(
    () =>
      buildSafeGrievanceDraft({
        plan,
        userSummary: draftNote,
        checkedDocIds,
        referenceDate,
      }),
    [plan, draftNote, checkedDocIds, referenceDate]
  );

  if (!plan) {
    return (
      <EmptyState
        title="Complete guided selection first"
        message="Choose your jurisdiction and issue scenario to view the safe escalation ladder and build a redacted preparation draft."
      />
    );
  }

  const handleCopy = async () => {
    if (!draft) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(draft.text);
        setCopiedNotice('Sanitized preparation draft copied to clipboard.');
      } else {
        setCopiedNotice('Clipboard unavailable — select and copy text from the preview box.');
      }
    } catch {
      setCopiedNotice('Could not access clipboard — select and copy text manually.');
    }
  };

  return (
    <div className="pds-stack">
      <section className="pds-card" aria-labelledby="pds-esc-heading">
        <h2 id="pds-esc-heading" className="pds-h2">Safe Escalation Ladder</h2>
        <p className="pds-muted">
          Follow official steps in order where possible. Civic Help Setu is not an emergency
          dispatch system and never submits grievances on your behalf.
        </p>
        <ol className="pds-esc-list">
          {plan.escalationPath.map((step) => (
            <li key={step.step} className="pds-esc-item">
              <div className="pds-stage-item__top">
                <span className="pds-stage-num">{step.step}</span>
                <h3 className="pds-h3">{step.authority}</h3>
                <span className="pds-tier-chip">
                  {JURISDICTION_TIER_META[step.tier]?.label || step.tier}
                </span>
              </div>
              <p className="pds-body"><strong>When to use:</strong> {step.whenToUse}</p>
              <p className="pds-muted"><strong>Official channel hint:</strong> {step.channelHint}</p>
              <p className="pds-muted"><strong>Privacy safeguard:</strong> {step.privacyReminder}</p>
              <SourceMetadataCard evaluated={step.evaluatedSource} compact />
            </li>
          ))}
        </ol>
      </section>

      <section className="pds-card" aria-labelledby="pds-draft-heading">
        <h2 id="pds-draft-heading" className="pds-h2">Privacy-Safe Preparation Draft Builder</h2>
        <p className="pds-muted">
          Generates a local text draft you can read or carry offline when contacting an official
          office. Sensitive identifiers are stripped automatically.
        </p>

        <div className="pds-field">
          <label htmlFor="pds-draft-note">Brief factual summary (optional — no IDs/OTPs/phone numbers)</label>
          <textarea
            id="pds-draft-note"
            rows={4}
            value={draftNote}
            onChange={(e) => onChangeDraftNote(e.target.value)}
            placeholder="Example: Visited nearby participating FPS after moving for work; ePoS showed biometric mismatch and no alternative option was explained."
          />
        </div>

        {liveFindings.length > 0 && (
          <div className="pds-callout pds-callout--caution" role="alert">
            <strong>Sensitive data detected & redacted:</strong> {liveFindings.join(', ')}. Keep
            personal numbers offline for verified official channels only.
          </div>
        )}

        <div className="pds-btn-row">
          <button type="button" className="pds-btn pds-btn--primary" onClick={handleCopy}>
            Copy redacted draft
          </button>
          <button
            type="button"
            className="pds-btn pds-btn--secondary"
            onClick={() =>
              triggerTextDownload('pds-preparation-draft.txt', draft.text, 'text/plain;charset=utf-8')
            }
          >
            Download .txt
          </button>
          <button
            type="button"
            className="pds-btn pds-btn--secondary"
            onClick={() => typeof window !== 'undefined' && window.print?.()}
          >
            Print summary
          </button>
        </div>
        {copiedNotice && (
          <p className="pds-status-msg" role="status" aria-live="polite">{copiedNotice}</p>
        )}

        <pre className="pds-draft-preview" aria-label="Sanitized preparation draft preview">
          {draft?.text}
        </pre>
      </section>
    </div>
  );
}

export function SourcesDirectoryPanel({ referenceDate = DEFAULT_REFERENCE_DATE }) {
  const [tierFilter, setTierFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  const results = useMemo(
    () =>
      filterAndEvaluateSources({
        tier: tierFilter,
        status: statusFilter,
        query,
        referenceDate,
      }),
    [tierFilter, statusFilter, query, referenceDate]
  );

  const resetFilters = () => {
    setTierFilter('all');
    setStatusFilter('all');
    setQuery('');
  };

  return (
    <section className="pds-card" aria-labelledby="pds-sources-heading">
      <h2 id="pds-sources-heading" className="pds-h2">Official Sources & Freshness Directory</h2>
      <p className="pds-muted">
        Displays issuing authority, source URL, last-verified date, applicable geography, rule/notice
        version, and transparent flags for stale, conflicting, incomplete, unavailable, and superseded
        entries (reference date: {referenceDate}).
      </p>

      <div className="pds-filter-bar">
        <div className="pds-field">
          <label htmlFor="pds-src-tier">Filter by jurisdiction tier</label>
          <select id="pds-src-tier" value={tierFilter} onChange={(e) => setTierFilter(e.target.value)}>
            <option value="all">All tiers</option>
            {JURISDICTION_TIERS.map((tierId) => (
              <option key={tierId} value={tierId}>{JURISDICTION_TIER_META[tierId].label}</option>
            ))}
          </select>
        </div>

        <div className="pds-field">
          <label htmlFor="pds-src-status">Filter by freshness status</label>
          <select id="pds-src-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            {DATA_STATUSES.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
        </div>

        <div className="pds-field">
          <label htmlFor="pds-src-query">Search authority, state, or version</label>
          <input
            id="pds-src-query"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., Odisha, helpline, e-KYC"
          />
        </div>
      </div>

      <p className="pds-muted" role="status" aria-live="polite">
        Showing {results.length} of {OFFICIAL_SOURCES.length} catalog records.
      </p>

      {results.length === 0 ? (
        <EmptyState
          compact
          title="No sources match your current filters"
          message="Try clearing the search term or choosing All tiers and All statuses to inspect every official reference and edge-case notice."
          actionLabel="Reset filters"
          onAction={resetFilters}
        />
      ) : (
        <div className="pds-source-grid">
          {results.map((ev) => (
            <SourceMetadataCard key={ev.source.id} evaluated={ev} />
          ))}
        </div>
      )}
    </section>
  );
}

export function CorrectionReportPanel() {
  const [issueType, setIssueType] = useState('outdated_link');
  const [sourceId, setSourceId] = useState('src-up-fcs');
  const [geography, setGeography] = useState('');
  const [observedDate, setObservedDate] = useState(DEFAULT_REFERENCE_DATE);
  const [suggestedUrl, setSuggestedUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState({});
  const [report, setReport] = useState(null);
  const [copiedMsg, setCopiedMsg] = useState('');

  const handleGenerate = (e) => {
    e.preventDefault();
    const res = buildSanitizedCorrectionDraft({
      issueType,
      sourceId,
      geography,
      observedDate,
      suggestedUrl,
      summary,
    });
    if (!res.valid) {
      setErrors(res.fieldErrors);
      setReport(null);
      return;
    }
    setErrors({});
    setReport(res.report);
    setCopiedMsg('');
  };

  const handleCopyReport = async () => {
    if (!report) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(report.markdown);
        setCopiedMsg('Sanitized correction report copied. Review before posting anywhere public.');
      } else {
        setCopiedMsg('Clipboard unavailable — copy manually from the preview below.');
      }
    } catch {
      setCopiedMsg('Clipboard unavailable — copy manually from the preview below.');
    }
  };

  return (
    <section className="pds-card" aria-labelledby="pds-corr-heading">
      <h2 id="pds-corr-heading" className="pds-h2">Report Outdated, Conflicting, or Missing Information</h2>
      <p className="pds-muted">
        Generates a sanitized, private markdown draft for maintainers. Nothing is posted publicly
        or transmitted to any server from this page. Never include Aadhaar numbers, ration card
        numbers, OTPs, phone numbers, or case receipts.
      </p>

      <form onSubmit={handleGenerate} className="pds-form" noValidate>
        <div className="pds-form-grid">
          <div className="pds-field">
            <label htmlFor="pds-corr-type">Issue type</label>
            <select id="pds-corr-type" value={issueType} onChange={(e) => setIssueType(e.target.value)}>
              {CORRECTION_ISSUE_TYPES.map((t) => (
                <option key={t} value={t}>{CORRECTION_ISSUE_META[t]}</option>
              ))}
            </select>
          </div>

          <div className="pds-field">
            <label htmlFor="pds-corr-src">Affected source record</label>
            <select id="pds-corr-src" value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
              <option value="general_guide">General guide / missing state</option>
              {OFFICIAL_SOURCES.map((s) => (
                <option key={s.id} value={s.id}>{s.title}</option>
              ))}
            </select>
          </div>

          <div className="pds-field">
            <label htmlFor="pds-corr-geo">Applicable geography (optional)</label>
            <input
              id="pds-corr-geo"
              type="text"
              value={geography}
              onChange={(e) => setGeography(e.target.value)}
              placeholder="e.g., State / District name only"
            />
          </div>

          <div className="pds-field">
            <label htmlFor="pds-corr-date">Observed date</label>
            <input
              id="pds-corr-date"
              type="date"
              value={observedDate}
              onChange={(e) => setObservedDate(e.target.value)}
              aria-invalid={Boolean(errors.observedDate)}
            />
            {errors.observedDate && (
              <span className="pds-field-error" role="alert">{errors.observedDate}</span>
            )}
          </div>
        </div>

        <div className="pds-field">
          <label htmlFor="pds-corr-url">Suggested official HTTPS URL (optional)</label>
          <input
            id="pds-corr-url"
            type="url"
            value={suggestedUrl}
            onChange={(e) => setSuggestedUrl(e.target.value)}
            placeholder="https://example.gov.in/"
            aria-invalid={Boolean(errors.suggestedUrl)}
          />
          {errors.suggestedUrl && (
            <span className="pds-field-error" role="alert">{errors.suggestedUrl}</span>
          )}
        </div>

        <div className="pds-field">
          <label htmlFor="pds-corr-summary">What changed or looks inaccurate? (min 15 chars, no personal data)</label>
          <textarea
            id="pds-corr-summary"
            rows={4}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe the public notice, link redirect, or conflicting wording without personal details."
            aria-invalid={Boolean(errors.summary)}
          />
          {errors.summary && (
            <span className="pds-field-error" role="alert">{errors.summary}</span>
          )}
        </div>

        <button type="submit" className="pds-btn pds-btn--primary">
          Generate sanitized correction preview
        </button>
      </form>

      {report && (
        <div className="pds-stack--sm" style={{ marginTop: '1rem' }}>
          {report.wasRedacted && (
            <div className="pds-callout pds-callout--caution" role="alert">
              <strong>Privacy check removed sensitive text:</strong> {report.redactionFindings.join(', ')}.
              Double-check the preview below before opening any public issue.
            </div>
          )}
          <div className="pds-btn-row">
            <button type="button" className="pds-btn pds-btn--secondary" onClick={handleCopyReport}>
              Copy markdown preview
            </button>
          </div>
          {copiedMsg && (
            <p className="pds-status-msg" role="status" aria-live="polite">{copiedMsg}</p>
          )}
          <pre className="pds-draft-preview" aria-label="Sanitized correction report preview">
            {report.markdown}
          </pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel({ lang = 'en' }) {
  return (
    <section className="pds-card" aria-labelledby="pds-glossary-heading">
      <h2 id="pds-glossary-heading" className="pds-h2">PDS & Portability Glossary</h2>
      <p className="pds-muted">
        Plain-language definitions of key Public Distribution System terms. Always verify current
        statutory definitions on official NFSA and state food department portals.
      </p>
      <dl className="pds-glossary-grid">
        {PDS_GLOSSARY.map((item) => (
          <div key={item.term} className="pds-subcard">
            <dt className="pds-glossary-term">
              {item.term}
              {lang === 'hi' && <span className="pds-muted"> · {item.hi}</span>}
            </dt>
            <dd>{item.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
