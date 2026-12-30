/**
 * @file WorkflowPanels.jsx
 * @description Modular, accessible step panels, escalation decision checkpoint, and
 * point-of-use source metadata cards for Issue #6909 (Time-Bound Public Grievance Escalation and Appeal Tracker).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AREA_TYPES,
  AUTHORITY_TIERS,
  CORRECTION_CATEGORIES,
  CURRENT_STAGES,
  DAY_COUNT_BASIS,
  DEFAULT_REFERENCE_DATE,
  GRIEVANCE_CATEGORIES,
  STATE_OPTIONS,
} from './schema.js';
import { buildPublicCatalogCsv } from './privacy.js';
import { OFFICIAL_SOURCES } from './sources.js';
import {
  buildCorrectionReportDraft,
  buildPrivatePreparationPacket,
  filterSources,
  filterStatusExplanations,
} from './workflowEngine.js';

const VERIFICATION_LABEL_MAP = new Map([
  ['verified', 'Verified'],
  ['partial', 'Partial coverage'],
  ['conflicting', 'Conflicting notice'],
  ['outdated', 'Outdated / superseded'],
  ['unavailable', 'Unavailable / gap'],
  ['out_of_scope', 'Boundary / local only'],
]);

const FRESHNESS_LABEL_MAP = new Map([
  ['fresh', 'Fresh'],
  ['aging', 'Aging'],
  ['outdated', 'Outdated'],
  ['unknown', 'Unconfirmed'],
]);

const DAY_BASIS_LABEL_MAP = new Map([
  [DAY_COUNT_BASIS.CALENDAR_DAYS, 'Calendar days'],
  [DAY_COUNT_BASIS.WORKING_DAYS, 'Working days (holidays excluded)'],
  [DAY_COUNT_BASIS.UNSPECIFIED, 'Check receipt / local notice'],
]);

function triggerTextDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
  return true;
}

export function SourceMetadataCard({ source, onReportCorrection, headingLevel = 'h4', compact = false }) {
  if (!source) return null;
  const Heading = headingLevel;
  const vStatus = source.verificationStatus || 'unavailable';
  const fLevel = source.freshness?.level || 'unknown';
  const dayBasisLabel = DAY_BASIS_LABEL_MAP.get(source.dayCountBasis) || 'Check receipt / local notice';

  return (
    <article
      className={`pgt-source-card pgt-status-border-${vStatus}${compact ? ' pgt-source-card-compact' : ''}`}
      data-source-id={source.id}
    >
      <div className="pgt-source-head">
        <div>
          <Heading className="pgt-source-title">{source.authorityName}</Heading>
          <p className="pgt-source-subtitle">{source.title}</p>
        </div>
        <div className="pgt-badges" aria-label="Verification and freshness status">
          <span className={`pgt-badge pgt-badge-verification-${vStatus}`}>
            {VERIFICATION_LABEL_MAP.get(vStatus) || vStatus}
          </span>
          <span className={`pgt-badge pgt-badge-freshness-${fLevel}`}>
            {source.freshness?.label || FRESHNESS_LABEL_MAP.get(fLevel) || 'Unconfirmed'}
          </span>
        </div>
      </div>

      <dl className="pgt-meta-grid">
        <div>
          <dt>Issuing authority</dt>
          <dd>{source.issuingAuthority}</dd>
        </div>
        <div>
          <dt>Applicable geography</dt>
          <dd>{source.geography}</dd>
        </div>
        <div>
          <dt>Rule / notice version</dt>
          <dd>{source.ruleOrNoticeVersion}</dd>
        </div>
        <div>
          <dt>Day count basis</dt>
          <dd>{dayBasisLabel}</dd>
        </div>
        <div>
          <dt>Publication date</dt>
          <dd>{source.publicationDate || 'Not pinned (verify primary circular)'}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{source.lastVerifiedDate || 'Unconfirmed'}</dd>
        </div>
        <div className="pgt-meta-wide">
          <dt>Official URL</dt>
          <dd>
            {source.safeSourceUrl ? (
              <a
                href={source.safeSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pgt-link"
              >
                {source.safeSourceUrl}
              </a>
            ) : (
              <span className="pgt-unavailable-text">
                Unavailable — {source.urlWarning || 'confirm current HTTPS portal via india.gov.in'}
              </span>
            )}
          </dd>
        </div>
      </dl>

      {source.deadlineSummary && (
        <p className="pgt-source-note">
          <strong>Timelines / scope:</strong> {source.deadlineSummary}
        </p>
      )}
      {source.helpline && (
        <p className="pgt-source-note">
          <strong>Published helpline:</strong> {source.helpline} (verify current hours on the official portal)
        </p>
      )}
      {source.conflictOrGapNote && (
        <p className="pgt-inline-alert" role="note">
          <strong>Transparency note:</strong> {source.conflictOrGapNote}
        </p>
      )}

      {onReportCorrection && (
        <div className="pgt-source-actions">
          <button
            type="button"
            className="pgt-btn pgt-btn-ghost"
            onClick={() => onReportCorrection(source.id)}
          >
            Report incorrect info
          </button>
        </div>
      )}
    </article>
  );
}

export function AlertsList({ alerts }) {
  if (!alerts?.length) return null;
  return (
    <section className="pgt-alerts-stack" aria-label="Jurisdiction and safety alerts">
      {alerts.map((alert) => (
        <div
          key={alert.id}
          className={`pgt-alert pgt-alert-${alert.severity}`}
          role={alert.severity === 'critical' ? 'alert' : 'note'}
        >
          <strong>{alert.title}:</strong> {alert.body}
        </div>
      ))}
    </section>
  );
}

export function DecisionPointBanner({ decision }) {
  if (!decision) return null;
  return (
    <aside
      className={`pgt-decision-card pgt-alert-${decision.severity}`}
      aria-label="Escalation decision checkpoint"
      role={decision.severity === 'critical' ? 'alert' : 'note'}
    >
      <p className="pgt-decision-kicker">Decision checkpoint</p>
      <h3>{decision.headline}</h3>
      <p>{decision.rationale}</p>
      <p>
        <strong>Recommended next action:</strong> {decision.nextStepLabel}
      </p>
    </aside>
  );
}

export function TriageStepPanel({
  guideInput,
  validationErrors,
  onChange,
  onSubmitNext,
  alerts,
  decision,
}) {
  const errorSummaryRef = useRef(null);
  const errorEntries = Object.entries(validationErrors || {});

  useEffect(() => {
    if (errorEntries.length > 0) {
      errorSummaryRef.current?.focus();
    }
  }, [errorEntries.length]);

  return (
    <section className="pgt-panel" aria-labelledby="pgt-step-triage-title">
      <h2 id="pgt-step-triage-title">Step 1: Jurisdiction &amp; Issue Triage</h2>
      <p className="pgt-muted">
        Choose the authority level, geography, and grievance type. All choices stay in your browser session unless you opt in to saving non-sensitive selections.
      </p>

      {errorEntries.length > 0 && (
        <div
          ref={errorSummaryRef}
          className="pgt-alert pgt-alert-critical"
          role="alert"
          tabIndex={-1}
          id="pgt-triage-errors"
        >
          <strong>Check the required selections:</strong>
          <ul>
            {errorEntries.map(([field, message]) => (
              <li key={field}>{message}</li>
            ))}
          </ul>
        </div>
      )}

      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          onSubmitNext();
        }}
      >
        <fieldset className="pgt-fieldset">
          <legend>Which tier of authority owns your issue? *</legend>
          <div className="pgt-radio-grid">
            {AUTHORITY_TIERS.map((tier) => (
              <label key={tier.id} className="pgt-radio-card">
                <input
                  type="radio"
                  name="authorityTier"
                  value={tier.id}
                  checked={guideInput.authorityTier === tier.id}
                  aria-invalid={Boolean(validationErrors?.authorityTier)}
                  aria-describedby={validationErrors?.authorityTier ? 'pgt-err-tier' : undefined}
                  onChange={(e) => onChange('authorityTier', e.target.value)}
                />
                <span>{tier.label}</span>
              </label>
            ))}
          </div>
          {validationErrors?.authorityTier && (
            <p className="pgt-field-error" id="pgt-err-tier">{validationErrors.authorityTier}</p>
          )}
        </fieldset>

        <div className="pgt-form-grid">
          <div className="pgt-field">
            <label htmlFor="pgt-state-select">State / Union Territory *</label>
            <select
              id="pgt-state-select"
              value={guideInput.stateCode}
              aria-invalid={Boolean(validationErrors?.stateCode)}
              aria-describedby={validationErrors?.stateCode ? 'pgt-err-state' : undefined}
              onChange={(e) => onChange('stateCode', e.target.value)}
            >
              <option value="">Choose a State / UT</option>
              {STATE_OPTIONS.map((state) => (
                <option key={state.code} value={state.code}>
                  {state.name}
                </option>
              ))}
            </select>
            {validationErrors?.stateCode && (
              <p className="pgt-field-error" id="pgt-err-state">{validationErrors.stateCode}</p>
            )}
          </div>

          <div className="pgt-field">
            <label htmlFor="pgt-area-select">Local area type *</label>
            <select
              id="pgt-area-select"
              value={guideInput.areaType}
              aria-invalid={Boolean(validationErrors?.areaType)}
              aria-describedby={validationErrors?.areaType ? 'pgt-err-area' : undefined}
              onChange={(e) => onChange('areaType', e.target.value)}
            >
              <option value="">Choose an area type</option>
              {AREA_TYPES.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.label}
                </option>
              ))}
            </select>
            {validationErrors?.areaType && (
              <p className="pgt-field-error" id="pgt-err-area">{validationErrors.areaType}</p>
            )}
          </div>

          <div className="pgt-field pgt-field-wide">
            <label htmlFor="pgt-category-select">Type of grievance or statutory track *</label>
            <select
              id="pgt-category-select"
              value={guideInput.grievanceCategory}
              aria-invalid={Boolean(validationErrors?.grievanceCategory)}
              aria-describedby={validationErrors?.grievanceCategory ? 'pgt-err-category' : 'pgt-category-hint'}
              onChange={(e) => onChange('grievanceCategory', e.target.value)}
            >
              <option value="">Choose a grievance category</option>
              {GRIEVANCE_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
            <p className="pgt-field-hint" id="pgt-category-hint">
              {GRIEVANCE_CATEGORIES.find((c) => c.id === guideInput.grievanceCategory)?.description ||
                'Select the closest match to view the right statutory or administrative route.'}
            </p>
            {validationErrors?.grievanceCategory && (
              <p className="pgt-field-error" id="pgt-err-category">{validationErrors.grievanceCategory}</p>
            )}
          </div>

          <div className="pgt-field pgt-field-wide">
            <label htmlFor="pgt-stage-select">Current stage *</label>
            <select
              id="pgt-stage-select"
              value={guideInput.currentStage}
              aria-invalid={Boolean(validationErrors?.currentStage)}
              aria-describedby={validationErrors?.currentStage ? 'pgt-err-stage' : undefined}
              onChange={(e) => onChange('currentStage', e.target.value)}
            >
              <option value="">Choose current stage</option>
              {CURRENT_STAGES.map((stage) => (
                <option key={stage.id} value={stage.id}>
                  {stage.label}
                </option>
              ))}
            </select>
            {validationErrors?.currentStage && (
              <p className="pgt-field-error" id="pgt-err-stage">{validationErrors.currentStage}</p>
            )}
          </div>
        </div>

        <fieldset className="pgt-fieldset">
          <legend>Decision checkpoints (optional)</legend>
          <div className="pgt-checkbox-list">
            <label className="pgt-check-row">
              <input
                type="checkbox"
                checked={guideInput.isUrgentOrSafetyRisk}
                onChange={(e) => onChange('isUrgentOrSafetyRisk', e.target.checked)}
              />
              <span>Immediate safety, medical, fire, or life-safety emergency risk</span>
            </label>
            <label className="pgt-check-row">
              <input
                type="checkbox"
                checked={guideInput.hasAcknowledgement}
                onChange={(e) => onChange('hasAcknowledgement', e.target.checked)}
              />
              <span>I have (or plan to save) a dated acknowledgement slip or registration ID</span>
            </label>
            <label className="pgt-check-row">
              <input
                type="checkbox"
                checked={guideInput.portalShowsConflictingInfo}
                onChange={(e) => onChange('portalShowsConflictingInfo', e.target.checked)}
              />
              <span>Portal, SMS, or office notice shows conflicting deadlines or status</span>
            </label>
            {guideInput.grievanceCategory === 'banking_financial' && (
              <label className="pgt-check-row">
                <input
                  type="checkbox"
                  checked={guideInput.priorEntityComplaintDone}
                  onChange={(e) => onChange('priorEntityComplaintDone', e.target.checked)}
                />
                <span>I already complained to the bank/NBFC/payment app and waited 30 days (or got a rejection)</span>
              </label>
            )}
          </div>
        </fieldset>

        <DecisionPointBanner decision={decision} />
        <AlertsList alerts={alerts} />

        <div className="pgt-actions">
          <button type="submit" className="pgt-btn pgt-btn-primary">
            View authority pathway &amp; sources
          </button>
        </div>
      </form>
    </section>
  );
}

export function AuthorityPathwayPanel({ workflow, onReportCorrection, onNext }) {
  return (
    <section className="pgt-panel" aria-labelledby="pgt-step-authority-title">
      <h2 id="pgt-step-authority-title">Step 2: Authority Pathway &amp; Escalation Ladder</h2>
      <p className="pgt-muted">
        Compare Central, State/UT, District, and Local-Body responsibilities. Source verification dates and conflict notices appear directly at the point of use.
      </p>

      <DecisionPointBanner decision={workflow.decision} />
      <AlertsList alerts={workflow.alerts} />

      <div className="pgt-matrix-grid">
        {workflow.authorityMatrix.map((entry) => (
          <div
            key={entry.tier}
            className={`pgt-matrix-card${entry.isSelected ? ' pgt-matrix-card-active' : ''}`}
          >
            <div className="pgt-matrix-head">
              <h3>{entry.levelLabel}</h3>
              {entry.isSelected && <span className="pgt-badge pgt-badge-selected">Selected tier</span>}
            </div>
            <p className="pgt-muted">{entry.escalationNote}</p>
            <SourceMetadataCard
              source={entry.source}
              onReportCorrection={onReportCorrection}
              headingLevel="h4"
              compact
            />
          </div>
        ))}
      </div>

      <section className="pgt-subpanel" aria-labelledby="pgt-ladder-title">
        <h3 id="pgt-ladder-title">Safe escalation sequence</h3>
        <ol className="pgt-ladder-list">
          {workflow.safeEscalationLadder.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>

      <div className="pgt-actions">
        <button type="button" className="pgt-btn pgt-btn-primary" onClick={onNext}>
          Continue to process stages &amp; deadline estimator
        </button>
      </div>
    </section>
  );
}

export function ProcessTimelinePanel({
  workflow,
  referenceDate,
  timelineInput,
  onTimelineInputChange,
  timelineResult,
  onCalculate,
  onNext,
}) {
  const errEntries = Object.entries(timelineResult?.errors || {});
  const basisLabel =
    DAY_BASIS_LABEL_MAP.get(workflow.primarySource?.dayCountBasis) || 'Check receipt / local notice';

  return (
    <section className="pgt-panel" aria-labelledby="pgt-step-timeline-title">
      <h2 id="pgt-step-timeline-title">Step 3: Process Stages &amp; Illustrative Deadline Calculator</h2>
      <p className="pgt-muted">
        Follow the 7 official stages below. Use the local calculator to estimate windows for your selected primary source (<strong>{workflow.primarySource?.authorityName}</strong> · basis: <strong>{basisLabel}</strong>). Dates are illustrative only and never replace the official notice.
      </p>

      <ol className="pgt-stage-list">
        {workflow.stages.map((stage) => (
          <li key={stage.id} className="pgt-stage-card">
            <div className="pgt-stage-num" aria-hidden="true">{stage.number}</div>
            <div className="pgt-stage-body">
              <h3>{stage.title}</h3>
              <p><strong>Resident action:</strong> {stage.residentAction}</p>
              <p><strong>Expected authority action:</strong> {stage.officerAction}</p>
              <p><strong>Record to keep:</strong> {stage.keepRecord}</p>
              <p className="pgt-stage-rule"><strong>Escalation check:</strong> {stage.escalationRule}</p>
            </div>
          </li>
        ))}
      </ol>

      <section className="pgt-subpanel" aria-labelledby="pgt-calc-title">
        <h3 id="pgt-calc-title">Illustrative SLA &amp; appeal window estimator</h3>
        <p className="pgt-muted">
          Based on <strong>{workflow.primarySource?.ruleOrNoticeVersion}</strong>. No dates are sent to any server.
        </p>

        {errEntries.length > 0 && (
          <div className="pgt-alert pgt-alert-critical" role="alert">
            <strong>Fix date inputs:</strong>
            <ul>
              {errEntries.map(([field, msg]) => (
                <li key={field}>{msg}</li>
              ))}
            </ul>
          </div>
        )}

        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            onCalculate();
          }}
        >
          <div className="pgt-form-grid">
            <div className="pgt-field">
              <label htmlFor="pgt-filing-date">Filing date (YYYY-MM-DD)</label>
              <input
                id="pgt-filing-date"
                type="date"
                value={timelineInput.filingDate}
                aria-invalid={Boolean(timelineResult?.errors?.filingDate)}
                aria-describedby={timelineResult?.errors?.filingDate ? 'pgt-err-filing-date' : undefined}
                onChange={(e) => onTimelineInputChange('filingDate', e.target.value)}
              />
              {timelineResult?.errors?.filingDate && (
                <p className="pgt-field-error" id="pgt-err-filing-date">{timelineResult.errors.filingDate}</p>
              )}
            </div>
            <div className="pgt-field">
              <label htmlFor="pgt-closure-date">Closure / rejection date (optional)</label>
              <input
                id="pgt-closure-date"
                type="date"
                value={timelineInput.closureDate}
                aria-invalid={Boolean(timelineResult?.errors?.closureDate)}
                aria-describedby={timelineResult?.errors?.closureDate ? 'pgt-err-closure-date' : undefined}
                onChange={(e) => onTimelineInputChange('closureDate', e.target.value)}
              />
              {timelineResult?.errors?.closureDate && (
                <p className="pgt-field-error" id="pgt-err-closure-date">{timelineResult.errors.closureDate}</p>
              )}
            </div>
            <div className="pgt-field">
              <label htmlFor="pgt-holiday-buffer">Public holiday buffer (0–60 days)</label>
              <input
                id="pgt-holiday-buffer"
                type="number"
                min="0"
                max="60"
                step="1"
                value={timelineInput.holidayBufferDays}
                aria-invalid={Boolean(timelineResult?.errors?.holidayBufferDays)}
                aria-describedby={timelineResult?.errors?.holidayBufferDays ? 'pgt-err-holiday' : undefined}
                onChange={(e) => onTimelineInputChange('holidayBufferDays', e.target.value)}
              />
              {timelineResult?.errors?.holidayBufferDays && (
                <p className="pgt-field-error" id="pgt-err-holiday">{timelineResult.errors.holidayBufferDays}</p>
              )}
            </div>
            <div className="pgt-field">
              <label htmlFor="pgt-check-date">Check date (defaults to {referenceDate})</label>
              <input
                id="pgt-check-date"
                type="date"
                value={timelineInput.referenceDate}
                aria-invalid={Boolean(timelineResult?.errors?.referenceDate)}
                aria-describedby={timelineResult?.errors?.referenceDate ? 'pgt-err-check-date' : undefined}
                onChange={(e) => onTimelineInputChange('referenceDate', e.target.value)}
              />
              {timelineResult?.errors?.referenceDate && (
                <p className="pgt-field-error" id="pgt-err-check-date">{timelineResult.errors.referenceDate}</p>
              )}
            </div>
          </div>

          <div className="pgt-actions">
            <button type="submit" className="pgt-btn pgt-btn-primary">
              Calculate illustrative windows
            </button>
          </div>
        </form>

        {!timelineResult && (
          <p className="pgt-empty-state" role="status">
            Enter a filing date or closure date above to compute an illustrative deadline estimate.
          </p>
        )}

        {timelineResult?.ok && (
          <div className="pgt-calc-result" role="status" aria-live="polite">
            <div className="pgt-calc-cards">
              {timelineResult.slaWindow && (
                <div className="pgt-result-card">
                  <h4>Primary SLA window</h4>
                  <p><strong>Status:</strong> {timelineResult.slaWindow.status.replaceAll('_', ' ')}</p>
                  <p><strong>Elapsed days:</strong> {timelineResult.slaWindow.elapsedDays}</p>
                  <p><strong>Estimated due date:</strong> {timelineResult.slaWindow.dueDate || 'Rule unavailable — verify notice'}</p>
                  {timelineResult.slaWindow.remainingDays !== null && (
                    <p><strong>Days remaining / overdue:</strong> {timelineResult.slaWindow.remainingDays}</p>
                  )}
                </div>
              )}
              {timelineResult.appealWindow && (
                <div className="pgt-result-card">
                  <h4>Appeal filing window</h4>
                  <p><strong>Status:</strong> {timelineResult.appealWindow.status.replaceAll('_', ' ')}</p>
                  <p><strong>Days since closure:</strong> {timelineResult.appealWindow.elapsedSinceClosure}</p>
                  <p><strong>Estimated appeal deadline:</strong> {timelineResult.appealWindow.deadlineDate || 'Rule unavailable — verify notice'}</p>
                  {timelineResult.appealWindow.remainingDays !== null && (
                    <p><strong>Days remaining:</strong> {timelineResult.appealWindow.remainingDays}</p>
                  )}
                </div>
              )}
            </div>
            {timelineResult.warnings.length > 0 && (
              <ul className="pgt-warning-list">
                {timelineResult.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            )}
            <p className="pgt-privacy-note">{timelineResult.disclaimer}</p>
          </div>
        )}
      </section>

      <div className="pgt-actions">
        <button type="button" className="pgt-btn pgt-btn-primary" onClick={onNext}>
          Continue to document checklist &amp; private packet
        </button>
      </div>
    </section>
  );
}

export function DocumentsPacketPanel({
  workflow,
  checkedDocIds,
  onToggleDoc,
  timelineResult,
  consentToStoreLocally,
  onToggleConsent,
  onClearAllData,
  storageNotice,
}) {
  const [referenceHint, setReferenceHint] = useState('');
  const [caseNote, setCaseNote] = useState('');
  const [packet, setPacket] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');

  const checkedSet = useMemo(() => new Set(checkedDocIds), [checkedDocIds]);
  const totalDocs = workflow.checklist.length;
  const completedDocs = workflow.checklist.filter((item) => checkedSet.has(item.id)).length;

  const groupedChecklist = useMemo(() => {
    const groups = new Map();
    for (const item of workflow.checklist) {
      if (!groups.has(item.group)) groups.set(item.group, []);
      groups.get(item.group).push(item);
    }
    return [...groups.entries()];
  }, [workflow.checklist]);

  const handleGeneratePacket = (event) => {
    event.preventDefault();
    const built = buildPrivatePreparationPacket({
      workflow,
      checkedDocIds,
      timelineResult,
      referenceHint,
      caseNote,
    });
    setPacket(built);
    setStatusMessage(
      built.hadRedactions
        ? 'Private preparation packet created with automatic redactions applied. Review carefully before sharing anywhere.'
        : 'Private preparation packet created locally. It is never uploaded or submitted to any authority.'
    );
  };

  const handleCopyPacket = async () => {
    if (!packet?.text) return;
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      setStatusMessage('Clipboard unavailable. Select and copy the packet text manually.');
      return;
    }
    try {
      await navigator.clipboard.writeText(packet.text);
      setStatusMessage('Redacted preparation packet copied to clipboard.');
    } catch {
      setStatusMessage('Clipboard denied. Select and copy the packet text manually.');
    }
  };

  const handleDownloadPacket = () => {
    if (!packet?.text) return;
    const ok = triggerTextDownload('grievance-preparation-packet-6909-private.txt', packet.text, 'text/plain;charset=utf-8');
    setStatusMessage(
      ok
        ? 'Downloaded private preparation packet locally.'
        : 'Download is unavailable in this browser context. Copy the text manually.'
    );
  };

  return (
    <section className="pgt-panel" aria-labelledby="pgt-step-docs-title">
      <h2 id="pgt-step-docs-title">Step 4: Document Preparation &amp; Private Packet</h2>
      <p className="pgt-muted">
        Prepare only what is needed before visiting an official portal or counter. Progress: <strong>{completedDocs} of {totalDocs}</strong> items checked.
      </p>

      <div className="pgt-storage-box">
        <label className="pgt-check-row">
          <input
            type="checkbox"
            checked={consentToStoreLocally}
            onChange={(e) => onToggleConsent(e.target.checked)}
          />
          <span>
            Optional: remember non-sensitive selections &amp; checklist ticks in this browser only (notes and reference IDs are <strong>never</strong> saved)
          </span>
        </label>
        <div className="pgt-actions">
          <button
            type="button"
            className="pgt-btn pgt-btn-ghost"
            onClick={() => {
              setReferenceHint('');
              setCaseNote('');
              setPacket(null);
              setStatusMessage('');
              onClearAllData();
            }}
          >
            Clear all local data
          </button>
        </div>
        {storageNotice && <p className="pgt-field-hint" role="status">{storageNotice}</p>}
      </div>

      {groupedChecklist.length === 0 ? (
        <p className="pgt-empty-state">No checklist items available for this selection.</p>
      ) : (
        groupedChecklist.map(([groupName, items]) => (
          <fieldset key={groupName} className="pgt-fieldset">
            <legend>{groupName}</legend>
            <div className="pgt-checkbox-list">
              {items.map((item) => (
                <label key={item.id} className="pgt-check-card">
                  <input
                    type="checkbox"
                    checked={checkedSet.has(item.id)}
                    onChange={() => onToggleDoc(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>
                    {item.required ? ' (recommended)' : ' (optional)'}
                    <small className="pgt-check-detail">{item.detail}</small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ))
      )}

      <section className="pgt-subpanel" aria-labelledby="pgt-packet-title">
        <h3 id="pgt-packet-title">Build a redacted local preparation packet</h3>
        <p className="pgt-muted">
          Do not enter passwords, OTPs, Aadhaar, PAN, bank account numbers, UPI IDs, or private medical records. Sensitive patterns are automatically redacted in the generated preview and marked private (<code>isPublicView: false</code>).
        </p>
        <form onSubmit={handleGeneratePacket}>
          <div className="pgt-form-grid">
            <div className="pgt-field">
              <label htmlFor="pgt-ref-hint">Non-sensitive reference label (optional)</label>
              <input
                id="pgt-ref-hint"
                type="text"
                maxLength={120}
                value={referenceHint}
                onChange={(e) => setReferenceHint(e.target.value)}
                placeholder="e.g., Local water desk slip (do not paste real IDs)"
              />
            </div>
            <div className="pgt-field pgt-field-wide">
              <label htmlFor="pgt-case-note">Short factual summary (optional, session-only)</label>
              <textarea
                id="pgt-case-note"
                rows={4}
                maxLength={1200}
                value={caseNote}
                onChange={(e) => setCaseNote(e.target.value)}
                placeholder="Outline dates, office visited, and unresolved issue without sensitive personal identifiers."
              />
            </div>
          </div>
          <div className="pgt-actions">
            <button type="submit" className="pgt-btn pgt-btn-primary">
              Generate redacted preparation packet
            </button>
          </div>
        </form>

        {statusMessage && <p className="pgt-status-line" role="status" aria-live="polite">{statusMessage}</p>}

        {packet && (
          <div className="pgt-output-box">
            <div className="pgt-output-head">
              <h4>Local preparation packet preview (private — not submitted)</h4>
              <span className="pgt-badge pgt-badge-verification-out_of_scope">isPublicView: false</span>
            </div>
            {packet.warnings.length > 0 && (
              <div className="pgt-alert pgt-alert-warning" role="note">
                <strong>Automatic redactions applied:</strong>
                <ul>
                  {packet.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
            <pre className="pgt-pre">{packet.text}</pre>
            <div className="pgt-actions">
              <button type="button" className="pgt-btn pgt-btn-secondary" onClick={handleCopyPacket}>
                Copy packet
              </button>
              <button type="button" className="pgt-btn pgt-btn-secondary" onClick={handleDownloadPacket}>
                Download .txt
              </button>
            </div>
          </div>
        )}
      </section>
    </section>
  );
}

export function StatusDecoderPanel() {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => filterStatusExplanations(query), [query]);

  return (
    <section className="pgt-panel" aria-labelledby="pgt-step-status-title">
      <h2 id="pgt-step-status-title">Step 5: Official Status Explanations &amp; Safe Next Steps</h2>
      <p className="pgt-muted">
        Look up common grievance portal remarks to decide whether to wait, keep monitoring, or prepare an appeal. This does not look up live government records.
      </p>

      <div className="pgt-filter-bar">
        <div className="pgt-field">
          <label htmlFor="pgt-status-search">Search status remarks</label>
          <input
            id="pgt-status-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='e.g., "does not pertain", "interim", "poor", "conflicting"'
          />
        </div>
        {query && (
          <button type="button" className="pgt-btn pgt-btn-ghost" onClick={() => setQuery('')}>
            Clear search
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="pgt-empty-state" role="status">
          <p>No status explanations matched &ldquo;{query}&rdquo;.</p>
          <button type="button" className="pgt-btn pgt-btn-secondary" onClick={() => setQuery('')}>
            Reset status filter
          </button>
        </div>
      ) : (
        <ul className="pgt-status-list">
          {filtered.map((item) => (
            <li key={item.id} className="pgt-status-card">
              <div className="pgt-source-head">
                <h3>{item.label}</h3>
                <span className={`pgt-badge ${item.escalateNow ? 'pgt-badge-verification-conflicting' : 'pgt-badge-verification-verified'}`}>
                  {item.escalateNow ? 'Review / consider escalation' : 'Monitor / prepare'}
                </span>
              </div>
              <p><strong>What it means:</strong> {item.meaning}</p>
              <p><strong>Safe next step:</strong> {item.nextStep}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function SourcesAndCorrectionsPanel({
  referenceDate = DEFAULT_REFERENCE_DATE,
  prefillSourceId = '',
  focusCorrectionToken = 0,
  onSelectCorrectionSource,
}) {
  const [query, setQuery] = useState('');
  const [tierFilter, setTierFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [exportNotice, setExportNotice] = useState('');

  const [draftSourceId, setDraftSourceId] = useState(prefillSourceId || 'central-cpgrams-2024');
  const [draftCategory, setDraftCategory] = useState('outdated_timeline');
  const [draftObservedDate, setDraftObservedDate] = useState(referenceDate);
  const [draftUrl, setDraftUrl] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftResult, setDraftResult] = useState(null);
  const [draftStatusMsg, setDraftStatusMsg] = useState('');

  const corrSourceSelectRef = useRef(null);
  const effectiveSourceId = prefillSourceId || draftSourceId;

  useEffect(() => {
    if (focusCorrectionToken > 0) {
      corrSourceSelectRef.current?.focus();
    }
  }, [focusCorrectionToken]);

  const filteredSources = useMemo(
    () => filterSources(OFFICIAL_SOURCES, { query, tier: tierFilter, status: statusFilter, referenceDate }),
    [query, tierFilter, statusFilter, referenceDate]
  );

  const handleResetFilters = () => {
    setQuery('');
    setTierFilter('all');
    setStatusFilter('all');
  };

  const handleExportCsv = () => {
    const csv = buildPublicCatalogCsv(filteredSources);
    const ok = triggerTextDownload('grievance-official-sources-6909-public.csv', csv, 'text/csv;charset=utf-8');
    setExportNotice(
      ok
        ? `Exported ${filteredSources.length} public source catalog record(s) (formula-neutralized CSV, zero personal data).`
        : 'Download unavailable in this browser environment.'
    );
  };

  const handleGenerateCorrectionDraft = (event) => {
    event.preventDefault();
    const res = buildCorrectionReportDraft({
      sourceId: effectiveSourceId,
      category: draftCategory,
      observedDate: draftObservedDate,
      proposedUrl: draftUrl,
      description: draftDescription,
    });
    setDraftResult(res);
    if (res.ok) {
      setDraftStatusMsg(
        res.draft.hadRedactions
          ? 'Redacted correction draft generated locally (sensitive patterns stripped). Review before pasting into GitHub.'
          : 'Correction draft generated locally. Copy and submit using the repository Incorrect Information issue template.'
      );
    } else {
      setDraftStatusMsg('Fix the highlighted fields before generating the correction draft.');
    }
  };

  const handleCopyDraft = async () => {
    if (!draftResult?.draft?.markdown) return;
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      setDraftStatusMsg('Clipboard unavailable. Select and copy the draft markdown manually.');
      return;
    }
    try {
      await navigator.clipboard.writeText(draftResult.draft.markdown);
      setDraftStatusMsg('Correction draft copied to clipboard.');
    } catch {
      setDraftStatusMsg('Clipboard denied. Select and copy the draft markdown manually.');
    }
  };

  return (
    <section className="pgt-panel" aria-labelledby="pgt-step-sources-title">
      <h2 id="pgt-step-sources-title">Step 6: Official Sources, Freshness &amp; Correction Reporting</h2>
      <p className="pgt-muted">
        Browse every source entry with its issuing authority, URL status, day-count basis, last-verified date, rule version, and honest gap/conflict note. Reference date: <strong>{referenceDate}</strong>.
      </p>

      <div className="pgt-filter-bar pgt-filter-bar-multi">
        <div className="pgt-field">
          <label htmlFor="pgt-source-search">Search state, authority, or circular</label>
          <input
            id="pgt-source-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., Maharashtra, CPGRAMS, Haryana, RTI"
          />
        </div>
        <div className="pgt-field">
          <label htmlFor="pgt-source-tier">Tier</label>
          <select id="pgt-source-tier" value={tierFilter} onChange={(e) => setTierFilter(e.target.value)}>
            <option value="all">All tiers</option>
            <option value="central">Central</option>
            <option value="state">State / UT</option>
            <option value="district">District</option>
            <option value="local">Local Body</option>
          </select>
        </div>
        <div className="pgt-field">
          <label htmlFor="pgt-source-status">Verification / freshness</label>
          <select id="pgt-source-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="partial">Partial</option>
            <option value="conflicting">Conflicting</option>
            <option value="outdated">Outdated / superseded</option>
            <option value="unavailable">Unavailable / gap</option>
            <option value="out_of_scope">Boundary / local only</option>
            <option value="aging">Freshness: aging</option>
          </select>
        </div>
      </div>

      <div className="pgt-actions">
        <button type="button" className="pgt-btn pgt-btn-secondary" onClick={handleExportCsv}>
          Export public source catalog (CSV)
        </button>
        <button type="button" className="pgt-btn pgt-btn-ghost" onClick={handleResetFilters}>
          Reset filters
        </button>
      </div>
      {exportNotice && <p className="pgt-status-line" role="status">{exportNotice}</p>}

      {filteredSources.length === 0 ? (
        <div className="pgt-empty-state" role="status">
          <p>No official source entries match the current filters.</p>
          <button type="button" className="pgt-btn pgt-btn-secondary" onClick={handleResetFilters}>
            Show all sources
          </button>
        </div>
      ) : (
        <div className="pgt-sources-list">
          {filteredSources.map((source) => (
            <SourceMetadataCard
              key={source.id}
              source={source}
              headingLevel="h3"
              onReportCorrection={(id) => {
                setDraftSourceId(id);
                onSelectCorrectionSource?.(id);
                corrSourceSelectRef.current?.focus();
              }}
            />
          ))}
        </div>
      )}

      <section className="pgt-subpanel" id="pgt-correction-form" aria-labelledby="pgt-correction-title">
        <h3 id="pgt-correction-title">Report incorrect, conflicting, or outdated information</h3>
        <p className="pgt-muted">
          Generates a local redacted draft aligned with the repository’s Incorrect Information issue template. Only allowlisted official HTTPS URLs are accepted; sensitive text is stripped automatically.
        </p>

        <form noValidate onSubmit={handleGenerateCorrectionDraft}>
          <div className="pgt-form-grid">
            <div className="pgt-field">
              <label htmlFor="pgt-corr-source">Source record ID *</label>
              <select
                ref={corrSourceSelectRef}
                id="pgt-corr-source"
                value={effectiveSourceId}
                aria-invalid={Boolean(draftResult?.errors?.sourceId)}
                aria-describedby={draftResult?.errors?.sourceId ? 'pgt-err-corr-source' : undefined}
                onChange={(e) => {
                  setDraftSourceId(e.target.value);
                  onSelectCorrectionSource?.(e.target.value);
                }}
              >
                {OFFICIAL_SOURCES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} — {s.authorityName}
                  </option>
                ))}
              </select>
              {draftResult?.errors?.sourceId && (
                <p className="pgt-field-error" id="pgt-err-corr-source">{draftResult.errors.sourceId}</p>
              )}
            </div>

            <div className="pgt-field">
              <label htmlFor="pgt-corr-category">Issue type *</label>
              <select
                id="pgt-corr-category"
                value={draftCategory}
                aria-invalid={Boolean(draftResult?.errors?.category)}
                aria-describedby={draftResult?.errors?.category ? 'pgt-err-corr-cat' : undefined}
                onChange={(e) => setDraftCategory(e.target.value)}
              >
                {CORRECTION_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
              {draftResult?.errors?.category && (
                <p className="pgt-field-error" id="pgt-err-corr-cat">{draftResult.errors.category}</p>
              )}
            </div>

            <div className="pgt-field">
              <label htmlFor="pgt-corr-date">Observed date (YYYY-MM-DD)</label>
              <input
                id="pgt-corr-date"
                type="date"
                value={draftObservedDate}
                aria-invalid={Boolean(draftResult?.errors?.observedDate)}
                aria-describedby={draftResult?.errors?.observedDate ? 'pgt-err-corr-date' : undefined}
                onChange={(e) => setDraftObservedDate(e.target.value)}
              />
              {draftResult?.errors?.observedDate && (
                <p className="pgt-field-error" id="pgt-err-corr-date">{draftResult.errors.observedDate}</p>
              )}
            </div>

            <div className="pgt-field">
              <label htmlFor="pgt-corr-url">Official HTTPS URL (optional, allowlisted)</label>
              <input
                id="pgt-corr-url"
                type="url"
                value={draftUrl}
                aria-invalid={Boolean(draftResult?.errors?.proposedUrl)}
                aria-describedby={draftResult?.errors?.proposedUrl ? 'pgt-err-corr-url' : undefined}
                onChange={(e) => setDraftUrl(e.target.value)}
                placeholder="https://pgportal.gov.in/"
              />
              {draftResult?.errors?.proposedUrl && (
                <p className="pgt-field-error" id="pgt-err-corr-url" role="alert">{draftResult.errors.proposedUrl}</p>
              )}
            </div>

            <div className="pgt-field pgt-field-wide">
              <label htmlFor="pgt-corr-desc">Describe what changed (non-sensitive only) *</label>
              <textarea
                id="pgt-corr-desc"
                rows={4}
                maxLength={1200}
                value={draftDescription}
                aria-invalid={Boolean(draftResult?.errors?.description)}
                aria-describedby={draftResult?.errors?.description ? 'pgt-err-corr-desc' : undefined}
                onChange={(e) => setDraftDescription(e.target.value)}
                placeholder="Mention which circular, timeline, or portal link changed — do not include Aadhaar, phone numbers, or grievance IDs."
              />
              {draftResult?.errors?.description && (
                <p className="pgt-field-error" id="pgt-err-corr-desc" role="alert">{draftResult.errors.description}</p>
              )}
            </div>
          </div>

          <div className="pgt-actions">
            <button type="submit" className="pgt-btn pgt-btn-primary">
              Generate redacted draft
            </button>
          </div>
        </form>

        {draftStatusMsg && (
          <p className="pgt-status-line" role={draftResult?.ok ? 'status' : 'alert'} aria-live="polite">
            {draftStatusMsg}
          </p>
        )}

        {draftResult?.ok && draftResult.draft && (
          <div className="pgt-output-box">
            <div className="pgt-output-head">
              <h4>Redacted correction report draft</h4>
              <span className="pgt-badge pgt-badge-verification-out_of_scope">isPublicView: false</span>
            </div>
            {draftResult.draft.warnings.length > 0 && (
              <div className="pgt-alert pgt-alert-warning" role="note">
                <strong>Redacted before preview:</strong>
                <ul>
                  {draftResult.draft.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
            <pre className="pgt-pre">{draftResult.draft.markdown}</pre>
            <div className="pgt-actions">
              <button type="button" className="pgt-btn pgt-btn-secondary" onClick={handleCopyDraft}>
                Copy markdown draft
              </button>
            </div>
          </div>
        )}
      </section>
    </section>
  );
}
