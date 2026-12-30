/**
 * @file WorkflowPanels.jsx
 * @description Accessible, responsive UI panels for Issue #6890:
 * Disaster Relief Application and Multi-Agency Benefit Coordination.
 */

import {
  CLAIM_STAGES,
  CORRECTION_CATEGORIES,
  DECISION_OPTIONS,
  EMERGENCY_NOTICE,
  FRESHNESS_STATUSES,
  HAZARD_TYPES,
  HOUSEHOLD_FLAGS,
  LOCAL_BODY_TYPES,
  LOSS_CATEGORIES,
  OUT_OF_SCOPE_NOTICE,
  SCHEMA_VERSION,
  STATE_PROFILES,
  STATUS_EXPLANATIONS,
  STORAGE_KEY,
} from './schema.js';
import {
  buildCorrectionDraft,
  buildPrivatePreparationPacket,
  buildPublicCatalogCsv,
  calculateReadinessSummary,
  filterSources,
  filterStatuses,
} from './workflowEngine.js';
import { detectSensitiveKinds, maskReference, redactDisasterReliefText } from './privacy.js';
import { useState } from 'react';

function downloadLocalFile(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return true;
}

async function copyTextSafely(text) {
  if (typeof navigator === 'undefined' || !navigator.clipboard || !navigator.clipboard.writeText) {
    return false;
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function FreshnessBadge({ freshness }) {
  return (
    <span
      className={`drbc-badge drbc-badge--${freshness.status}`}
      title={freshness.reason}
    >
      {freshness.label}
    </span>
  );
}

function SourceCitationCard({ source, onReportSource, compact = false }) {
  const { freshness } = source;
  return (
    <article className={`drbc-source-card ${compact ? 'drbc-source-card--compact' : ''}`}>
      <div className="drbc-source-head">
        <h4 className="drbc-source-title">{source.title}</h4>
        <FreshnessBadge freshness={freshness} />
      </div>
      <dl className="drbc-meta-grid">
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
          <dd>{source.ruleOrNoticeVersion}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>
            {source.lastVerifiedDate ? source.lastVerifiedDate : 'Not recorded'}
            {freshness.ageDays !== null && freshness.ageDays >= 0
              ? ` (${freshness.ageDays}d ago)`
              : ''}
          </dd>
        </div>
      </dl>
      {source.conflictOrGapNote && (
        <p className="drbc-source-note">{source.conflictOrGapNote}</p>
      )}
      {!source.conflictOrGapNote && freshness.status !== 'verified' && (
        <p className="drbc-source-note">{freshness.reason}</p>
      )}
      <div className="drbc-source-actions">
        {freshness.safeUrl ? (
          <a
            className="drbc-link-btn"
            href={freshness.safeUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open official source
            <span className="drbc-sr-only"> (opens in new tab: {freshness.safeUrl})</span>
          </a>
        ) : (
          <span className="drbc-unavailable-pill" role="status">
            Direct URL unavailable — verify at official office
          </span>
        )}
        {onReportSource && (
          <button
            type="button"
            className="drbc-btn drbc-btn--ghost"
            onClick={() => onReportSource(source.id)}
          >
            Report incorrect info
          </button>
        )}
      </div>
    </article>
  );
}

export function EmergencyAndScopeBanner({ isOffline, referenceDate }) {
  return (
    <div className="drbc-banners">
      <div className="drbc-banner drbc-banner--scope" role="note">
        <strong>Independent Civic Aid (Not a Government Service)</strong>
        <p>{OUT_OF_SCOPE_NOTICE}</p>
        <span className="drbc-banner-meta">
          Catalog freshness evaluated against: <code>{referenceDate}</code>
        </span>
      </div>
      <div className="drbc-banner drbc-banner--emergency" role="region" aria-label="Emergency notice">
        <strong>Emergency Safety First</strong>
        <p>{EMERGENCY_NOTICE}</p>
        <div className="drbc-banner-links">
          <a href="https://112.gov.in/" target="_blank" rel="noopener noreferrer">
            Official 112 ERSS Portal
          </a>
          <a href="https://sachet.ndma.gov.in/" target="_blank" rel="noopener noreferrer">
            Sachet Live Disaster Alerts (NDMA)
          </a>
        </div>
      </div>
      {isOffline && (
        <div className="drbc-banner drbc-banner--offline" role="status" aria-live="polite">
          <strong>Offline mode active</strong>
          <p>
            You appear to be offline. This loaded workflow continues to calculate jurisdiction
            routing, checklists, and redacted drafts locally in your browser, but external official
            portal links cannot be checked until connectivity returns.
          </p>
        </div>
      )}
    </div>
  );
}

export function GuidedNavigatorPanel({
  guideInput,
  validationErrors,
  resolved,
  onUpdateField,
  onToggleArrayValue,
  onReportSource,
}) {
  return (
    <div className="drbc-stack">
      <section className="drbc-card" aria-labelledby="drbc-intake-heading">
        <div className="drbc-card-header">
          <h2 id="drbc-intake-heading">Guided Jurisdiction &amp; Relief Selector</h2>
          <p>
            All selections stay in your browser session unless you explicitly opt in to local
            storage under <strong>Privacy &amp; Storage</strong>.
          </p>
        </div>

        <div className="drbc-form-grid">
          <div className="drbc-field">
            <label htmlFor="drbc-state">State / Union Territory</label>
            <select
              id="drbc-state"
              value={guideInput.stateCode}
              aria-invalid={Boolean(validationErrors.stateCode)}
              aria-describedby={validationErrors.stateCode ? 'drbc-state-err' : undefined}
              onChange={(e) => onUpdateField('stateCode', e.target.value)}
            >
              {STATE_PROFILES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </select>
            {validationErrors.stateCode && (
              <p id="drbc-state-err" className="drbc-error-text" role="alert">
                {validationErrors.stateCode}
              </p>
            )}
          </div>

          <div className="drbc-field">
            <label htmlFor="drbc-local-body">Local-body jurisdiction type</label>
            <select
              id="drbc-local-body"
              value={guideInput.localBodyType}
              aria-invalid={Boolean(validationErrors.localBodyType)}
              onChange={(e) => onUpdateField('localBodyType', e.target.value)}
            >
              {LOCAL_BODY_TYPES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <div className="drbc-field">
            <label htmlFor="drbc-hazard">Hazard type</label>
            <select
              id="drbc-hazard"
              value={guideInput.hazardType}
              onChange={(e) => onUpdateField('hazardType', e.target.value)}
            >
              {HAZARD_TYPES.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.label}
                </option>
              ))}
            </select>
          </div>

          <div className="drbc-field">
            <label htmlFor="drbc-stage">Current process stage</label>
            <select
              id="drbc-stage"
              value={guideInput.claimStage}
              onChange={(e) => onUpdateField('claimStage', e.target.value)}
            >
              {CLAIM_STAGES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset
          className="drbc-fieldset"
          aria-describedby={validationErrors.lossCategories ? 'drbc-loss-err' : undefined}
        >
          <legend>Impacted areas / benefit tracks (select all that apply)</legend>
          <div className="drbc-check-grid">
            {LOSS_CATEGORIES.map((cat) => {
              const checked = guideInput.lossCategories.includes(cat.id);
              return (
                <label key={cat.id} className={`drbc-check-card ${checked ? 'is-checked' : ''}`}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleArrayValue('lossCategories', cat.id)}
                  />
                  <span>
                    <strong>{cat.label}</strong>
                    <small>{cat.description}</small>
                  </span>
                </label>
              );
            })}
          </div>
          {validationErrors.lossCategories && (
            <p id="drbc-loss-err" className="drbc-error-text" role="alert">
              {validationErrors.lossCategories}
            </p>
          )}
        </fieldset>

        <fieldset className="drbc-fieldset">
          <legend>Household situations (optional — tailors fallbacks &amp; overlap alerts)</legend>
          <div className="drbc-check-grid drbc-check-grid--compact">
            {HOUSEHOLD_FLAGS.map((flag) => {
              const checked = guideInput.householdFlags.includes(flag.id);
              return (
                <label key={flag.id} className={`drbc-check-card ${checked ? 'is-checked' : ''}`}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleArrayValue('householdFlags', flag.id)}
                  />
                  <span>{flag.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="drbc-form-grid drbc-form-grid--3">
          <div className="drbc-field">
            <label htmlFor="drbc-notified">Decision 1: Officially notified?</label>
            <select
              id="drbc-notified"
              value={guideInput.disasterNotified}
              onChange={(e) => onUpdateField('disasterNotified', e.target.value)}
            >
              {DECISION_OPTIONS.disasterNotified.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="drbc-field">
            <label htmlFor="drbc-survey">Decision 2: Field survey status?</label>
            <select
              id="drbc-survey"
              value={guideInput.surveyCompleted}
              onChange={(e) => onUpdateField('surveyCompleted', e.target.value)}
            >
              {DECISION_OPTIONS.surveyCompleted.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="drbc-field">
            <label htmlFor="drbc-dbt">Decision 3: Disbursement status?</label>
            <select
              id="drbc-dbt"
              value={guideInput.dbtIssue}
              onChange={(e) => onUpdateField('dbtIssue', e.target.value)}
            >
              {DECISION_OPTIONS.dbtIssue.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="drbc-card" aria-labelledby="drbc-decisions-heading">
        <h2 id="drbc-decisions-heading">Decision-Point Guidance</h2>
        <div className="drbc-alert-list">
          {resolved.decisionGuidance.map((card) => (
            <div key={card.id} className={`drbc-alert drbc-alert--${card.severity}`}>
              <h3>{card.title}</h3>
              <p>{card.guidance}</p>
            </div>
          ))}
        </div>
      </section>

      {resolved.transparencyAlerts.length > 0 && (
        <section className="drbc-card" aria-labelledby="drbc-transparency-heading">
          <div className="drbc-card-header">
            <h2 id="drbc-transparency-heading">
              Information Gaps, Conflicts &amp; Freshness Alerts ({resolved.transparencyAlerts.length})
            </h2>
            <p>
              Incomplete, conflicting, outdated, and unavailable signals are shown explicitly instead
              of hidden or guessed.
            </p>
          </div>
          <ul className="drbc-alert-list drbc-plain-list">
            {resolved.transparencyAlerts.map((alert) => (
              <li key={alert.id} className={`drbc-alert drbc-alert--${alert.kind}`}>
                <div className="drbc-alert-head">
                  <span className={`drbc-badge drbc-badge--${alert.kind === 'incomplete' ? 'partial' : alert.kind}`}>
                    {alert.kind}
                  </span>
                  <strong>{alert.title}</strong>
                </div>
                <p>{alert.detail}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="drbc-card" aria-labelledby="drbc-authorities-heading">
        <div className="drbc-card-header">
          <h2 id="drbc-authorities-heading">
            4-Tier Public Authority Map — {resolved.stateProfile.name}
          </h2>
          <p>
            Each tier shows issuing authority, applicable geography, rule/notice version,
            last-verified date, and official source links at point of use.
          </p>
        </div>
        <div className="drbc-tier-grid">
          {resolved.tierAuthorities.map((tier) => (
            <div key={tier.tier} className="drbc-tier-block">
              <div className="drbc-tier-label">{tier.title}</div>
              <h3>{tier.authority}</h3>
              <p>{tier.role}</p>
              <p className="drbc-muted">{tier.jurisdictionNote}</p>
              <div className="drbc-source-stack">
                {tier.sources.map((src) => (
                  <SourceCitationCard
                    key={src.id}
                    source={src}
                    onReportSource={onReportSource}
                    compact
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function BenefitCoordinationPanel({ resolved, onReportSource }) {
  return (
    <div className="drbc-stack">
      <section className="drbc-card" aria-labelledby="drbc-coord-heading">
        <div className="drbc-card-header">
          <h2 id="drbc-coord-heading">Multi-Agency Benefit Coordination Matrix</h2>
          <p>
            Disaster assistance is split across Revenue/SDMA, insurance, housing, food, health,
            labour, and banking agencies. Filing with one authority rarely notifies the others.
          </p>
        </div>

        <div className="drbc-stack">
          {resolved.coordinationMatrix.map((track) => (
            <article key={track.lossId} className="drbc-coord-card">
              <div className="drbc-coord-head">
                <h3>{track.label}</h3>
                {track.hasConflict && (
                  <span className="drbc-badge drbc-badge--conflicting">Overlap / Rule Caution</span>
                )}
              </div>
              <p className="drbc-lead-auth">
                <strong>Lead authority:</strong> {track.leadAuthority}
              </p>

              <div className="drbc-two-col">
                <div>
                  <h4>Parallel / Separate Programs</h4>
                  <ul>
                    {track.parallelPrograms.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4>Recommended Coordination Sequence</h4>
                  <ol>
                    {track.sequencingSteps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className={`drbc-alert ${track.hasConflict ? 'drbc-alert--conflicting' : 'drbc-alert--info'}`}>
                <strong>Non-duplication &amp; variation warning:</strong> {track.overlapConflictWarning}
              </div>

              <div className="drbc-source-grid">
                {track.sources.map((src) => (
                  <SourceCitationCard
                    key={`${track.lossId}-${src.id}`}
                    source={src}
                    onReportSource={onReportSource}
                    compact
                  />
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function StagesAndStatusPanel({ resolved, onReportSource }) {
  const [statusQuery, setStatusQuery] = useState('');
  const [stageFilter, setStageFilter] = useState('all');

  const filteredStatuses = filterStatuses(STATUS_EXPLANATIONS, {
    query: statusQuery,
    stage: stageFilter,
  });

  return (
    <div className="drbc-stack">
      <section className="drbc-card" aria-labelledby="drbc-stages-heading">
        <div className="drbc-card-header">
          <h2 id="drbc-stages-heading">Official Process Stages (7-Stage Journey)</h2>
          <p>
            Your selected stage is highlighted below. This guide explains official stages and does
            not connect to live government claim databases.
          </p>
        </div>
        <div className="drbc-stage-list">
          {resolved.stages.map((stage) => (
            <article
              key={stage.id}
              className={`drbc-stage-card ${stage.isCurrent ? 'is-current' : ''}`}
            >
              <div className="drbc-stage-head">
                <h3>{stage.label}</h3>
                {stage.isCurrent && <span className="drbc-badge drbc-badge--verified">Current step</span>}
              </div>
              <p>{stage.summary}</p>
              <div className="drbc-two-col">
                <div>
                  <h4>What to do</h4>
                  <ul>
                    {stage.actions.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4>Common gaps / blockers</h4>
                  <ul>
                    {stage.blockers.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="drbc-source-links-inline">
                <span className="drbc-inline-label">Point-of-use sources:</span>
                {stage.sources.map((src) => (
                  <span key={`${stage.id}-${src.id}`} className="drbc-inline-source">
                    {src.freshness.safeUrl ? (
                      <a href={src.freshness.safeUrl} target="_blank" rel="noopener noreferrer">
                        {src.title}
                      </a>
                    ) : (
                      <span>{src.title}</span>
                    )}{' '}
                    <FreshnessBadge freshness={src.freshness} />
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="drbc-card" aria-labelledby="drbc-status-heading">
        <div className="drbc-card-header">
          <h2 id="drbc-status-heading">Official Status Explanation Decoder</h2>
          <p>
            Search common portal or office status phrases to understand what they mean and what safe
            action to consider next.
          </p>
        </div>

        <div className="drbc-filter-bar">
          <div className="drbc-field">
            <label htmlFor="drbc-status-search">Search status text</label>
            <input
              id="drbc-status-search"
              type="search"
              placeholder="e.g., panchnama, PFMS, DBT, duplicate"
              value={statusQuery}
              onChange={(e) => setStatusQuery(e.target.value)}
            />
          </div>
          <div className="drbc-field">
            <label htmlFor="drbc-status-stage">Filter by stage</label>
            <select
              id="drbc-status-stage"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
            >
              <option value="all">All stages</option>
              {CLAIM_STAGES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredStatuses.length === 0 ? (
          <div className="drbc-empty" role="status">
            <p>No status explanations matched your current search or stage filter.</p>
            <button
              type="button"
              className="drbc-btn"
              onClick={() => {
                setStatusQuery('');
                setStageFilter('all');
              }}
            >
              Reset status filters
            </button>
          </div>
        ) : (
          <div className="drbc-status-grid">
            {filteredStatuses.map((item) => (
              <article key={item.id} className="drbc-status-card">
                <h3>{item.code}</h3>
                <p>
                  <strong>Meaning:</strong> {item.meaning}
                </p>
                <p>
                  <strong>Next safe action:</strong> {item.nextSafeAction}
                </p>
                <p className="drbc-muted">
                  <strong>Escalation note:</strong> {item.escalationHint}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="drbc-card" aria-labelledby="drbc-escalation-heading">
        <div className="drbc-card-header">
          <h2 id="drbc-escalation-heading">Safe Escalation Ladder</h2>
          <p>
            Follow channels in order and keep dated copies of acknowledgements and speaking orders.
            Escalating does not guarantee approval or payout.
          </p>
        </div>
        <ol className="drbc-escalation-list">
          {resolved.escalationLadder.map((step) => (
            <li key={step.step} className="drbc-escalation-card">
              <div className="drbc-escalation-head">
                <span className="drbc-step-num">Step {step.step}</span>
                <h3>{step.level}</h3>
              </div>
              <p>
                <strong>When to use:</strong> {step.whenToUse}
              </p>
              <p>
                <strong>What to bring:</strong> {step.whatToBring}
              </p>
              <p className="drbc-muted">
                <strong>Timeline caveat:</strong> {step.timelineNote}
              </p>
              <div className="drbc-source-grid">
                {step.sources.map((src) => (
                  <SourceCitationCard
                    key={`esc-${step.step}-${src.id}`}
                    source={src}
                    onReportSource={onReportSource}
                    compact
                  />
                ))}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export function DocumentsChecklistPanel({
  resolved,
  checkedDocIds,
  onToggleDoc,
  onResetChecklist,
}) {
  const [referenceInput, setReferenceInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [actionStatus, setActionStatus] = useState('');

  const readiness = calculateReadinessSummary(resolved.checklist, checkedDocIds);
  const sensitiveHits = detectSensitiveKinds(notesInput);
  const maskedPreview = maskReference(referenceInput);
  const redactedPreview = notesInput ? redactDisasterReliefText(notesInput, { maxLength: 1500 }) : null;

  const buildPacket = () =>
    buildPrivatePreparationPacket({
      resolved,
      checkedIds: checkedDocIds,
      referenceInput,
      notesInput,
    });

  const handleDownloadPacket = () => {
    const packet = buildPacket();
    const ok = downloadLocalFile(
      `disaster-relief-private-packet-${resolved.stateProfile.code.toLowerCase()}.json`,
      JSON.stringify(packet, null, 2),
      'application/json'
    );
    setActionStatus(
      ok
        ? 'Downloaded private preparation packet JSON (isPublicView: false, sensitive text redacted).'
        : 'File download is unavailable in this environment; use Copy redacted summary instead.'
    );
  };

  const handleCopyPacket = async () => {
    const packet = buildPacket();
    const ok = await copyTextSafely(JSON.stringify(packet, null, 2));
    setActionStatus(
      ok
        ? 'Copied private preparation packet JSON to clipboard (sensitive data redacted).'
        : 'Clipboard access unavailable in this browser context.'
    );
  };

  return (
    <div className="drbc-stack">
      <section className="drbc-card" aria-labelledby="drbc-docs-heading">
        <div className="drbc-card-header">
          <h2 id="drbc-docs-heading">Dynamic Document Preparation Checklist</h2>
          <p>{readiness.disclaimer}</p>
        </div>

        <div className="drbc-progress-wrap" role="status" aria-live="polite">
          <div className="drbc-progress-meta">
            <strong>
              {readiness.completed} of {readiness.total} items prepared ({readiness.percent}%)
            </strong>
            <button type="button" className="drbc-btn drbc-btn--ghost" onClick={onResetChecklist}>
              Clear checks
            </button>
          </div>
          <div
            className="drbc-progress-bar"
            role="progressbar"
            aria-valuenow={readiness.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Document preparation progress"
          >
            <div style={{ width: `${readiness.percent}%` }} />
          </div>
        </div>

        <ul className="drbc-doc-list">
          {resolved.checklist.map((item) => {
            const checked = checkedDocIds.includes(item.id);
            return (
              <li key={item.id} className={`drbc-doc-item ${checked ? 'is-checked' : ''}`}>
                <label className="drbc-doc-label">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleDoc(item.id)}
                  />
                  <span className="drbc-doc-body">
                    <span className="drbc-doc-title">
                      <strong>{item.title}</strong>
                      <span className="drbc-badge drbc-badge--neutral">{item.category}</span>
                    </span>
                    <small>
                      <strong>Why needed:</strong> {item.whyNeeded}
                    </small>
                    <small>
                      <strong>If document is lost/missing:</strong> {item.missingDocFallback}
                    </small>
                    <small className="drbc-privacy-hint">
                      <strong>Privacy:</strong> {item.privacyTip}
                    </small>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="drbc-card" aria-labelledby="drbc-private-notes-heading">
        <div className="drbc-card-header">
          <h2 id="drbc-private-notes-heading">Private Session Notes &amp; Export Packet</h2>
          <p>
            Free-text notes and reference hints stay strictly in memory (never saved to{' '}
            <code>localStorage</code> and never sent to any server). Exports carry{' '}
            <code>isPublicView: false</code>.
          </p>
        </div>

        <div className="drbc-form-grid">
          <div className="drbc-field">
            <label htmlFor="drbc-ref-input">Optional tracking reference (masked on export)</label>
            <input
              id="drbc-ref-input"
              type="text"
              autoComplete="off"
              placeholder="Do not enter Aadhaar, bank acct, or passwords"
              value={referenceInput}
              onChange={(e) => setReferenceInput(e.target.value)}
            />
            {maskedPreview && (
              <small className="drbc-muted">
                Exported mask preview: <code>{maskedPreview}</code>
              </small>
            )}
          </div>
          <div className="drbc-field">
            <label htmlFor="drbc-notes-input">Optional preparation notes (auto-redacted)</label>
            <textarea
              id="drbc-notes-input"
              rows={3}
              placeholder="Example: Ask Tahsil desk for panchnama receipt copy"
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
            />
          </div>
        </div>

        {sensitiveHits.length > 0 && (
          <div className="drbc-alert drbc-alert--conflicting" role="alert">
            <strong>Sensitive data detected — will be stripped on export:</strong>{' '}
            {sensitiveHits.join(', ')}. Please remove personal identifiers, bank details, OTPs,
            medical IDs, or exact GPS coordinates.
          </div>
        )}

        {redactedPreview && redactedPreview.wasRedacted && (
          <p className="drbc-muted">
            Redacted export preview: <code>{redactedPreview.text}</code>
          </p>
        )}

        <div className="drbc-button-row">
          <button type="button" className="drbc-btn drbc-btn--primary" onClick={handleDownloadPacket}>
            Download private JSON packet
          </button>
          <button type="button" className="drbc-btn" onClick={handleCopyPacket}>
            Copy redacted JSON summary
          </button>
        </div>

        {actionStatus && (
          <p className="drbc-status-line" role="status" aria-live="polite">
            {actionStatus}
          </p>
        )}
      </section>
    </div>
  );
}

export function SourcesAndCorrectionPanel({
  resolved,
  correctionSourceId,
  onChangeCorrectionSourceId,
}) {
  const [query, setQuery] = useState('');
  const [tierFilter, setTierFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [csvNotice, setCsvNotice] = useState('');

  const [category, setCategory] = useState(CORRECTION_CATEGORIES[0].id);
  const [observedDate, setObservedDate] = useState('');
  const [officialReferenceUrl, setOfficialReferenceUrl] = useState('');
  const [description, setDescription] = useState('');
  const [draftResult, setDraftResult] = useState(null);
  const [draftCopyStatus, setDraftCopyStatus] = useState('');

  const filtered = filterSources(resolved.allSources, {
    query,
    tier: tierFilter,
    status: statusFilter,
  });

  const handleExportCsv = () => {
    const csv = buildPublicCatalogCsv(filtered, resolved.referenceDate);
    const ok = downloadLocalFile('disaster-relief-public-sources-6890.csv', csv, 'text/csv;charset=utf-8');
    setCsvNotice(
      ok
        ? `Exported ${filtered.length} public catalog row(s) with CWE-1236 formula protection. Citizen notes and private data are excluded.`
        : 'Download unavailable in this environment.'
    );
  };

  const handleBuildDraft = (e) => {
    e.preventDefault();
    const res = buildCorrectionDraft(
      {
        sourceId: correctionSourceId,
        category,
        observedDate,
        officialReferenceUrl,
        description,
      },
      resolved.allSources
    );
    setDraftResult(res);
    setDraftCopyStatus('');
  };

  const handleCopyDraft = async () => {
    if (!draftResult || !draftResult.draft) return;
    const ok = await copyTextSafely(draftResult.draft.markdown);
    setDraftCopyStatus(
      ok
        ? 'Copied redacted correction draft to clipboard.'
        : 'Clipboard access unavailable; select and copy the preview below.'
    );
  };

  return (
    <div className="drbc-stack">
      <section className="drbc-card" aria-labelledby="drbc-sources-heading">
        <div className="drbc-card-header">
          <h2 id="drbc-sources-heading">
            Official Sources &amp; Freshness Registry ({filtered.length} of {resolved.allSources.length})
          </h2>
          <p>
            Public metadata only. Entries with missing HTTPS verification, conflicting overlaps, or
            superseded norm cycles remain visible with explicit status labels.
          </p>
        </div>

        <div className="drbc-filter-bar drbc-filter-bar--3">
          <div className="drbc-field">
            <label htmlFor="drbc-src-search">Search sources</label>
            <input
              id="drbc-src-search"
              type="search"
              placeholder="e.g., Odisha, PMFBY, PFMS, Delhi, 2025"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="drbc-field">
            <label htmlFor="drbc-src-tier">Tier</label>
            <select
              id="drbc-src-tier"
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
            >
              <option value="all">All tiers</option>
              <option value="central">Central / National</option>
              <option value="state">State / UT</option>
              <option value="district">District</option>
              <option value="local">Local Body</option>
            </select>
          </div>
          <div className="drbc-field">
            <label htmlFor="drbc-src-status">Freshness / status</label>
            <select
              id="drbc-src-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              {FRESHNESS_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="drbc-button-row">
          <button
            type="button"
            className="drbc-btn"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
          >
            Export public catalog CSV
          </button>
          <button
            type="button"
            className="drbc-btn drbc-btn--ghost"
            onClick={() => {
              setQuery('');
              setTierFilter('all');
              setStatusFilter('all');
            }}
          >
            Reset source filters
          </button>
        </div>

        {csvNotice && (
          <p className="drbc-status-line" role="status" aria-live="polite">
            {csvNotice}
          </p>
        )}

        {filtered.length === 0 ? (
          <div className="drbc-empty" role="status">
            <p>No official source records matched these filters.</p>
            <button
              type="button"
              className="drbc-btn"
              onClick={() => {
                setQuery('');
                setTierFilter('all');
                setStatusFilter('all');
              }}
            >
              Reset source filters
            </button>
          </div>
        ) : (
          <div className="drbc-source-grid">
            {filtered.map((src) => (
              <SourceCitationCard
                key={src.id}
                source={src}
                onReportSource={(id) => {
                  onChangeCorrectionSourceId(id);
                  const el = document.getElementById('drbc-correction-heading');
                  if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth' });
                }}
              />
            ))}
          </div>
        )}
      </section>

      <section className="drbc-card" aria-labelledby="drbc-correction-heading">
        <div className="drbc-card-header">
          <h2 id="drbc-correction-heading">Report Incorrect or Outdated Information</h2>
          <p>
            Builds a <strong>local, redacted draft</strong> (<code>isPublicView: false</code>) so
            you can review it carefully before submitting a public issue. Nothing is uploaded
            automatically.
          </p>
        </div>

        <form onSubmit={handleBuildDraft} noValidate className="drbc-stack">
          <div className="drbc-form-grid">
            <div className="drbc-field">
              <label htmlFor="drbc-corr-source">Catalog source</label>
              <select
                id="drbc-corr-source"
                value={correctionSourceId}
                aria-invalid={Boolean(draftResult?.errors?.sourceId)}
                onChange={(e) => onChangeCorrectionSourceId(e.target.value)}
              >
                {resolved.allSources.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.title}
                  </option>
                ))}
              </select>
              {draftResult?.errors?.sourceId && (
                <p className="drbc-error-text" role="alert">
                  {draftResult.errors.sourceId}
                </p>
              )}
            </div>

            <div className="drbc-field">
              <label htmlFor="drbc-corr-category">Issue category</label>
              <select
                id="drbc-corr-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CORRECTION_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="drbc-field">
              <label htmlFor="drbc-corr-date">Observed date (optional, YYYY-MM-DD)</label>
              <input
                id="drbc-corr-date"
                type="text"
                placeholder="2026-12-30"
                value={observedDate}
                aria-invalid={Boolean(draftResult?.errors?.observedDate)}
                onChange={(e) => setObservedDate(e.target.value)}
              />
              {draftResult?.errors?.observedDate && (
                <p className="drbc-error-text" role="alert">
                  {draftResult.errors.observedDate}
                </p>
              )}
            </div>

            <div className="drbc-field">
              <label htmlFor="drbc-corr-url">Official HTTPS URL (optional, allowlisted only)</label>
              <input
                id="drbc-corr-url"
                type="url"
                placeholder="https://ndmindia.mha.gov.in/"
                value={officialReferenceUrl}
                aria-invalid={Boolean(draftResult?.errors?.officialReferenceUrl)}
                onChange={(e) => setOfficialReferenceUrl(e.target.value)}
              />
              {draftResult?.errors?.officialReferenceUrl && (
                <p className="drbc-error-text" role="alert">
                  {draftResult.errors.officialReferenceUrl}
                </p>
              )}
            </div>
          </div>

          <div className="drbc-field">
            <label htmlFor="drbc-corr-desc">
              What changed or needs correction? (min 15 chars, zero personal data)
            </label>
            <textarea
              id="drbc-corr-desc"
              rows={4}
              value={description}
              aria-invalid={Boolean(draftResult?.errors?.description)}
              placeholder="Example: Portal redirects to a new official page or cites a newer order number."
              onChange={(e) => setDescription(e.target.value)}
            />
            {draftResult?.errors?.description && (
              <p className="drbc-error-text" role="alert">
                {draftResult.errors.description}
              </p>
            )}
          </div>

          <div className="drbc-button-row">
            <button type="submit" className="drbc-btn drbc-btn--primary">
              Generate redacted draft
            </button>
          </div>
        </form>

        {draftResult && draftResult.valid && draftResult.draft && (
          <div className="drbc-draft-output" role="status" aria-live="polite">
            <div className="drbc-draft-head">
              <h3>Local Redacted Draft Ready</h3>
              <span className="drbc-badge drbc-badge--neutral">isPublicView: false</span>
            </div>
            {draftResult.draft.wasRedacted && (
              <div className="drbc-alert drbc-alert--conflicting">
                <strong>Automatic redaction applied:</strong>{' '}
                {draftResult.draft.redactedKinds.length > 0
                  ? draftResult.draft.redactedKinds.join(', ')
                  : 'control characters / HTML / secret patterns stripped'}
                .
              </div>
            )}
            <pre className="drbc-pre">{draftResult.draft.markdown}</pre>
            <div className="drbc-button-row">
              <button type="button" className="drbc-btn" onClick={handleCopyDraft}>
                Copy redacted draft
              </button>
              {draftCopyStatus && <span className="drbc-muted">{draftCopyStatus}</span>}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export function PrivacyAndStoragePanel({
  consentToStoreLocally,
  storageAvailable,
  storageNotice,
  onToggleConsent,
  onClearAllData,
}) {
  return (
    <div className="drbc-stack">
      <section className="drbc-card" aria-labelledby="drbc-privacy-heading">
        <div className="drbc-card-header">
          <h2 id="drbc-privacy-heading">Privacy, Data Flow &amp; Local Storage Controls</h2>
          <p>
            This workflow performs zero backend submissions. Nothing you select, type, check off, or
            draft leaves your browser automatically.
          </p>
        </div>

        <div className="drbc-two-col">
          <div className="drbc-info-box">
            <h3>What stays strictly in memory</h3>
            <ul>
              <li>Free-text preparation notes and correction drafts</li>
              <li>Optional tracking references (masked to last 4 characters on export)</li>
              <li>Any pasted text containing IDs, phone numbers, or bank hints (auto-redacted)</li>
            </ul>
          </div>
          <div className="drbc-info-box">
            <h3>Public vs. private isolation</h3>
            <ul>
              <li>Public catalog CSV exports run through <code>toPublicSourceRecord()</code></li>
              <li>Private packets and correction drafts carry <code>isPublicView: false</code></li>
              <li>User-submitted notes or non-allowlisted URLs cannot appear in public registry views</li>
            </ul>
          </div>
        </div>

        <div className="drbc-storage-controls">
          <label className="drbc-toggle-row">
            <input
              type="checkbox"
              checked={consentToStoreLocally}
              disabled={!storageAvailable}
              onChange={(e) => onToggleConsent(e.target.checked)}
            />
            <span>
              <strong>Save non-sensitive selections on this device</strong>
              <small>
                Opt-in only (key: <code>{STORAGE_KEY}</code>, schema <code>{SCHEMA_VERSION}</code>).
                Stores only jurisdiction dropdowns, benefit track choices, and checklist toggles —
                never free-text notes or reference numbers.
              </small>
            </span>
          </label>

          <div className="drbc-button-row">
            <button type="button" className="drbc-btn drbc-btn--danger" onClick={onClearAllData}>
              Clear all local data
            </button>
          </div>
        </div>

        <p className="drbc-status-line" role="status" aria-live="polite">
          Storage mode:{' '}
          <strong>
            {consentToStoreLocally && storageAvailable
              ? 'Opt-in local persistence active (selections & checks only)'
              : 'Memory-only mode (clears when you leave or reload)'}
          </strong>
        </p>

        {storageNotice && (
          <div className="drbc-alert drbc-alert--info" role="status" aria-live="polite">
            {storageNotice}
          </div>
        )}
      </section>
    </div>
  );
}
