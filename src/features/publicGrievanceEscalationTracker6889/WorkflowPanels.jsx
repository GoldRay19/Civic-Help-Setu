/**
 * @file WorkflowPanels.jsx
 * @description Modular, accessible step panels and point-of-use source metadata cards
 * for Issue #6889 (Time-Bound Public Grievance Escalation and Appeal Tracker).
 */

import { useMemo, useState } from 'react';
import {
  AREA_TYPES,
  AUTHORITY_TIERS,
  CORRECTION_CATEGORIES,
  CURRENT_STAGES,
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

const VERIFICATION_LABEL = {
  verified: 'Verified',
  partial: 'Partial coverage',
  conflicting: 'Conflicting notice',
  outdated: 'Outdated / superseded',
  unavailable: 'Unavailable / gap',
  out_of_scope: 'Boundary / local only',
};

const FRESHNESS_LABEL = {
  fresh: 'Fresh',
  aging: 'Aging',
  outdated: 'Outdated',
  unknown: 'Unconfirmed',
};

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

  return (
    <article
      className={`pge-source-card pge-status-border-${vStatus}${compact ? ' pge-source-card-compact' : ''}`}
      data-source-id={source.id}
    >
      <div className="pge-source-head">
        <div>
          <Heading className="pge-source-title">{source.authorityName}</Heading>
          <p className="pge-source-subtitle">{source.title}</p>
        </div>
        <div className="pge-badges" aria-label="Verification and freshness status">
          <span className={`pge-badge pge-badge-verification-${vStatus}`}>
            {VERIFICATION_LABEL[vStatus] || vStatus}
          </span>
          <span className={`pge-badge pge-badge-freshness-${fLevel}`}>
            {source.freshness?.label || FRESHNESS_LABEL[fLevel]}
          </span>
        </div>
      </div>

      <dl className="pge-meta-grid">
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
          <dt>Publication date</dt>
          <dd>{source.publicationDate || 'Not pinned (verify primary circular)'}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{source.lastVerifiedDate || 'Unconfirmed'}</dd>
        </div>
        <div>
          <dt>Official URL</dt>
          <dd>
            {source.safeSourceUrl ? (
              <a
                href={source.safeSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pge-link"
              >
                {source.safeSourceUrl}
              </a>
            ) : (
              <span className="pge-unavailable-text">
                Unavailable — {source.urlWarning || 'confirm current HTTPS portal via india.gov.in'}
              </span>
            )}
          </dd>
        </div>
      </dl>

      {source.deadlineSummary && (
        <p className="pge-source-note">
          <strong>Timelines / scope:</strong> {source.deadlineSummary}
        </p>
      )}
      {source.helpline && (
        <p className="pge-source-note">
          <strong>Published helpline:</strong> {source.helpline} (verify current hours on the official portal)
        </p>
      )}
      {source.conflictOrGapNote && (
        <p className="pge-inline-alert" role="note">
          <strong>Transparency note:</strong> {source.conflictOrGapNote}
        </p>
      )}

      {onReportCorrection && (
        <div className="pge-source-actions">
          <button
            type="button"
            className="pge-btn pge-btn-ghost"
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
    <section className="pge-alerts-stack" aria-label="Jurisdiction and safety alerts">
      {alerts.map((alert) => (
        <div
          key={alert.id}
          className={`pge-alert pge-alert-${alert.severity}`}
          role={alert.severity === 'critical' ? 'alert' : 'note'}
        >
          <strong>{alert.title}:</strong> {alert.body}
        </div>
      ))}
    </section>
  );
}

export function TriageStepPanel({
  guideInput,
  validationErrors,
  onChange,
  onSubmitNext,
  alerts,
}) {
  const errorEntries = Object.entries(validationErrors || {});

  return (
    <section className="pge-panel" aria-labelledby="pge-step-triage-title">
      <h2 id="pge-step-triage-title">Step 1: Jurisdiction &amp; Issue Triage</h2>
      <p className="pge-muted">
        Choose the authority level, geography, and grievance type. All choices stay in your browser session unless you opt in to saving non-sensitive selections.
      </p>

      {errorEntries.length > 0 && (
        <div className="pge-alert pge-alert-critical" role="alert" tabIndex={-1} id="pge-triage-errors">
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
        <fieldset className="pge-fieldset">
          <legend>Which tier of authority owns your issue? *</legend>
          <div className="pge-radio-grid">
            {AUTHORITY_TIERS.map((tier) => (
              <label key={tier.id} className="pge-radio-card">
                <input
                  type="radio"
                  name="authorityTier"
                  value={tier.id}
                  checked={guideInput.authorityTier === tier.id}
                  aria-invalid={Boolean(validationErrors?.authorityTier)}
                  onChange={(e) => onChange('authorityTier', e.target.value)}
                />
                <span>{tier.label}</span>
              </label>
            ))}
          </div>
          {validationErrors?.authorityTier && (
            <p className="pge-field-error" id="pge-err-tier">{validationErrors.authorityTier}</p>
          )}
        </fieldset>

        <div className="pge-form-grid">
          <div className="pge-field">
            <label htmlFor="pge-state-select">State / Union Territory *</label>
            <select
              id="pge-state-select"
              value={guideInput.stateCode}
              aria-invalid={Boolean(validationErrors?.stateCode)}
              aria-describedby={validationErrors?.stateCode ? 'pge-err-state' : undefined}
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
              <p className="pge-field-error" id="pge-err-state">{validationErrors.stateCode}</p>
            )}
          </div>

          <div className="pge-field">
            <label htmlFor="pge-area-select">Local area type *</label>
            <select
              id="pge-area-select"
              value={guideInput.areaType}
              aria-invalid={Boolean(validationErrors?.areaType)}
              aria-describedby={validationErrors?.areaType ? 'pge-err-area' : undefined}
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
              <p className="pge-field-error" id="pge-err-area">{validationErrors.areaType}</p>
            )}
          </div>

          <div className="pge-field pge-field-wide">
            <label htmlFor="pge-category-select">Type of grievance or statutory track *</label>
            <select
              id="pge-category-select"
              value={guideInput.grievanceCategory}
              aria-invalid={Boolean(validationErrors?.grievanceCategory)}
              aria-describedby={validationErrors?.grievanceCategory ? 'pge-err-category' : 'pge-category-hint'}
              onChange={(e) => onChange('grievanceCategory', e.target.value)}
            >
              <option value="">Choose a grievance category</option>
              {GRIEVANCE_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
            <p className="pge-field-hint" id="pge-category-hint">
              {GRIEVANCE_CATEGORIES.find((c) => c.id === guideInput.grievanceCategory)?.description
                || 'Select the closest match to view the right statutory or administrative route.'}
            </p>
            {validationErrors?.grievanceCategory && (
              <p className="pge-field-error" id="pge-err-category">{validationErrors.grievanceCategory}</p>
            )}
          </div>

          <div className="pge-field pge-field-wide">
            <label htmlFor="pge-stage-select">Current stage *</label>
            <select
              id="pge-stage-select"
              value={guideInput.currentStage}
              aria-invalid={Boolean(validationErrors?.currentStage)}
              aria-describedby={validationErrors?.currentStage ? 'pge-err-stage' : undefined}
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
              <p className="pge-field-error" id="pge-err-stage">{validationErrors.currentStage}</p>
            )}
          </div>
        </div>

        <fieldset className="pge-fieldset">
          <legend>Decision checkpoints (optional)</legend>
          <div className="pge-checkbox-list">
            <label className="pge-check-row">
              <input
                type="checkbox"
                checked={guideInput.isUrgentOrSafetyRisk}
                onChange={(e) => onChange('isUrgentOrSafetyRisk', e.target.checked)}
              />
              <span>Immediate safety, medical, fire, or life-safety emergency risk</span>
            </label>
            <label className="pge-check-row">
              <input
                type="checkbox"
                checked={guideInput.hasAcknowledgement}
                onChange={(e) => onChange('hasAcknowledgement', e.target.checked)}
              />
              <span>I have (or plan to save) a dated acknowledgement slip or registration ID</span>
            </label>
            <label className="pge-check-row">
              <input
                type="checkbox"
                checked={guideInput.portalShowsConflictingInfo}
                onChange={(e) => onChange('portalShowsConflictingInfo', e.target.checked)}
              />
              <span>Portal, SMS, or office notice shows conflicting deadlines or status</span>
            </label>
            {guideInput.grievanceCategory === 'banking_financial' && (
              <label className="pge-check-row">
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

        <AlertsList alerts={alerts} />

        <div className="pge-actions">
          <button type="submit" className="pge-btn pge-btn-primary">
            View authority pathway &amp; sources
          </button>
        </div>
      </form>
    </section>
  );
}

export function AuthorityPathwayPanel({ workflow, onReportCorrection, onNext }) {
  return (
    <section className="pge-panel" aria-labelledby="pge-step-authority-title">
      <h2 id="pge-step-authority-title">Step 2: Authority Pathway &amp; Escalation Ladder</h2>
      <p className="pge-muted">
        Compare Central, State/UT, District, and Local-Body responsibilities. Source verification dates and conflict notices appear directly at the point of use.
      </p>

      <AlertsList alerts={workflow.alerts} />

      <div className="pge-matrix-grid">
        {workflow.authorityMatrix.map((entry) => (
          <div
            key={entry.tier}
            className={`pge-matrix-card${entry.isSelected ? ' pge-matrix-card-active' : ''}`}
          >
            <div className="pge-matrix-head">
              <h3>{entry.levelLabel}</h3>
              {entry.isSelected && <span className="pge-badge pge-badge-selected">Selected tier</span>}
            </div>
            <p className="pge-muted">{entry.escalationNote}</p>
            <SourceMetadataCard
              source={entry.source}
              onReportCorrection={onReportCorrection}
              headingLevel="h4"
              compact
            />
          </div>
        ))}
      </div>

      <section className="pge-subpanel" aria-labelledby="pge-ladder-title">
        <h3 id="pge-ladder-title">Safe escalation sequence</h3>
        <ol className="pge-ladder-list">
          {workflow.safeEscalationLadder.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>

      <div className="pge-actions">
        <button type="button" className="pge-btn pge-btn-primary" onClick={onNext}>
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

  return (
    <section className="pge-panel" aria-labelledby="pge-step-timeline-title">
      <h2 id="pge-step-timeline-title">Step 3: Process Stages &amp; Illustrative Deadline Calculator</h2>
      <p className="pge-muted">
        Follow the 7 official stages below. Use the local calculator to estimate calendar-day windows for your selected primary source (<strong>{workflow.primarySource?.authorityName}</strong>). Dates are illustrative only and never replace the official notice.
      </p>

      <ol className="pge-stage-list">
        {workflow.stages.map((stage) => (
          <li key={stage.id} className="pge-stage-card">
            <div className="pge-stage-num" aria-hidden="true">{stage.number}</div>
            <div className="pge-stage-body">
              <h3>{stage.title}</h3>
              <p><strong>Resident action:</strong> {stage.residentAction}</p>
              <p><strong>Expected authority action:</strong> {stage.officerAction}</p>
              <p><strong>Record to keep:</strong> {stage.keepRecord}</p>
              <p className="pge-stage-rule"><strong>Escalation check:</strong> {stage.escalationRule}</p>
            </div>
          </li>
        ))}
      </ol>

      <section className="pge-subpanel" aria-labelledby="pge-calc-title">
        <h3 id="pge-calc-title">Illustrative SLA &amp; appeal window estimator</h3>
        <p className="pge-muted">
          Based on <strong>{workflow.primarySource?.ruleOrNoticeVersion}</strong>. No dates are sent to any server.
        </p>

        {errEntries.length > 0 && (
          <div className="pge-alert pge-alert-critical" role="alert">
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
          <div className="pge-form-grid">
            <div className="pge-field">
              <label htmlFor="pge-filing-date">Filing date (YYYY-MM-DD)</label>
              <input
                id="pge-filing-date"
                type="date"
                value={timelineInput.filingDate}
                aria-invalid={Boolean(timelineResult?.errors?.filingDate)}
                onChange={(e) => onTimelineInputChange('filingDate', e.target.value)}
              />
            </div>
            <div className="pge-field">
              <label htmlFor="pge-closure-date">Closure / rejection date (optional)</label>
              <input
                id="pge-closure-date"
                type="date"
                value={timelineInput.closureDate}
                aria-invalid={Boolean(timelineResult?.errors?.closureDate)}
                onChange={(e) => onTimelineInputChange('closureDate', e.target.value)}
              />
            </div>
            <div className="pge-field">
              <label htmlFor="pge-holiday-buffer">Public holiday buffer (0–60 days)</label>
              <input
                id="pge-holiday-buffer"
                type="number"
                min="0"
                max="60"
                step="1"
                value={timelineInput.holidayBufferDays}
                aria-invalid={Boolean(timelineResult?.errors?.holidayBufferDays)}
                onChange={(e) => onTimelineInputChange('holidayBufferDays', e.target.value)}
              />
            </div>
            <div className="pge-field">
              <label htmlFor="pge-check-date">Check date (defaults to {referenceDate})</label>
              <input
                id="pge-check-date"
                type="date"
                value={timelineInput.referenceDate}
                aria-invalid={Boolean(timelineResult?.errors?.referenceDate)}
                onChange={(e) => onTimelineInputChange('referenceDate', e.target.value)}
              />
            </div>
          </div>

          <div className="pge-actions">
            <button type="submit" className="pge-btn pge-btn-primary">
              Calculate illustrative windows
            </button>
          </div>
        </form>

        {!timelineResult && (
          <p className="pge-empty-state" role="status">
            Enter a filing date or closure date above to compute an illustrative deadline estimate.
          </p>
        )}

        {timelineResult?.ok && (
          <div className="pge-calc-result" role="status" aria-live="polite">
            <div className="pge-calc-cards">
              {timelineResult.slaWindow && (
                <div className="pge-result-card">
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
                <div className="pge-result-card">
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
              <ul className="pge-warning-list">
                {timelineResult.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            )}
            <p className="pge-privacy-note">{timelineResult.disclaimer}</p>
          </div>
        )}
      </section>

      <div className="pge-actions">
        <button type="button" className="pge-btn pge-btn-primary" onClick={onNext}>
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
    const ok = triggerTextDownload('grievance-preparation-packet-private.txt', packet.text, 'text/plain;charset=utf-8');
    setStatusMessage(
      ok
        ? 'Downloaded private preparation packet locally.'
        : 'Download is unavailable in this browser context. Copy the text manually.'
    );
  };

  return (
    <section className="pge-panel" aria-labelledby="pge-step-docs-title">
      <h2 id="pge-step-docs-title">Step 4: Document Preparation &amp; Private Packet</h2>
      <p className="pge-muted">
        Prepare only what is needed before visiting an official portal or counter. Progress: <strong>{completedDocs} of {totalDocs}</strong> items checked.
      </p>

      <div className="pge-storage-box">
        <label className="pge-check-row">
          <input
            type="checkbox"
            checked={consentToStoreLocally}
            onChange={(e) => onToggleConsent(e.target.checked)}
          />
          <span>
            Optional: remember non-sensitive selections &amp; checklist ticks in this browser only (notes and reference IDs are <strong>never</strong> saved)
          </span>
        </label>
        <div className="pge-actions">
          <button
            type="button"
            className="pge-btn pge-btn-ghost"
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
        {storageNotice && <p className="pge-field-hint" role="status">{storageNotice}</p>}
      </div>

      {groupedChecklist.length === 0 ? (
        <p className="pge-empty-state">No checklist items available for this selection.</p>
      ) : (
        groupedChecklist.map(([groupName, items]) => (
          <fieldset key={groupName} className="pge-fieldset">
            <legend>{groupName}</legend>
            <div className="pge-checkbox-list">
              {items.map((item) => (
                <label key={item.id} className="pge-check-card">
                  <input
                    type="checkbox"
                    checked={checkedSet.has(item.id)}
                    onChange={() => onToggleDoc(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>
                    {item.required ? ' (recommended)' : ' (optional)'}
                    <small className="pge-check-detail">{item.detail}</small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ))
      )}

      <section className="pge-subpanel" aria-labelledby="pge-packet-title">
        <h3 id="pge-packet-title">Build a redacted local preparation packet</h3>
        <p className="pge-muted">
          Do not enter passwords, OTPs, Aadhaar, PAN, bank account numbers, UPI IDs, or private medical records. Sensitive patterns are automatically redacted in the generated preview and marked private (`isPublicView: false`).
        </p>
        <form onSubmit={handleGeneratePacket}>
          <div className="pge-form-grid">
            <div className="pge-field">
              <label htmlFor="pge-ref-hint">Non-sensitive reference label (optional)</label>
              <input
                id="pge-ref-hint"
                type="text"
                maxLength={120}
                value={referenceHint}
                onChange={(e) => setReferenceHint(e.target.value)}
                placeholder="e.g., Local water desk slip (do not paste real IDs)"
              />
            </div>
            <div className="pge-field pge-field-wide">
              <label htmlFor="pge-case-note">Short factual summary (optional, session-only)</label>
              <textarea
                id="pge-case-note"
                rows={4}
                maxLength={1200}
                value={caseNote}
                onChange={(e) => setCaseNote(e.target.value)}
                placeholder="Outline dates, office visited, and unresolved issue without sensitive personal identifiers."
              />
            </div>
          </div>
          <div className="pge-actions">
            <button type="submit" className="pge-btn pge-btn-primary">
              Generate redacted preparation packet
            </button>
          </div>
        </form>

        {statusMessage && <p className="pge-status-line" role="status" aria-live="polite">{statusMessage}</p>}

        {packet && (
          <div className="pge-output-box">
            <div className="pge-output-head">
              <h4>Local preparation packet preview (private — not submitted)</h4>
              <span className="pge-badge pge-badge-verification-out_of_scope">isPublicView: false</span>
            </div>
            {packet.warnings.length > 0 && (
              <div className="pge-alert pge-alert-warning" role="note">
                <strong>Automatic redactions applied:</strong>
                <ul>
                  {packet.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
            <pre className="pge-pre">{packet.text}</pre>
            <div className="pge-actions">
              <button type="button" className="pge-btn pge-btn-secondary" onClick={handleCopyPacket}>
                Copy packet
              </button>
              <button type="button" className="pge-btn pge-btn-secondary" onClick={handleDownloadPacket}>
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
    <section className="pge-panel" aria-labelledby="pge-step-status-title">
      <h2 id="pge-step-status-title">Step 5: Official Status Explanations &amp; Safe Next Steps</h2>
      <p className="pge-muted">
        Look up common grievance portal remarks to decide whether to wait, keep monitoring, or prepare an appeal. This does not look up live government records.
      </p>

      <div className="pge-filter-bar">
        <div className="pge-field">
          <label htmlFor="pge-status-search">Search status remarks</label>
          <input
            id="pge-status-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='e.g., "does not pertain", "interim", "poor", "conflicting"'
          />
        </div>
        {query && (
          <button type="button" className="pge-btn pge-btn-ghost" onClick={() => setQuery('')}>
            Clear search
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="pge-empty-state" role="status">
          <p>No status explanations matched "{query}".</p>
          <button type="button" className="pge-btn pge-btn-secondary" onClick={() => setQuery('')}>
            Reset status filter
          </button>
        </div>
      ) : (
        <ul className="pge-status-list">
          {filtered.map((item) => (
            <li key={item.id} className="pge-status-card">
              <div className="pge-source-head">
                <h3>{item.label}</h3>
                <span className={`pge-badge ${item.escalateNow ? 'pge-badge-verification-conflicting' : 'pge-badge-verification-verified'}`}>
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

  const effectiveSourceId = prefillSourceId || draftSourceId;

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
    const ok = triggerTextDownload('grievance-official-sources-public.csv', csv, 'text/csv;charset=utf-8');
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
    <section className="pge-panel" aria-labelledby="pge-step-sources-title">
      <h2 id="pge-step-sources-title">Step 6: Official Sources, Freshness &amp; Correction Reporting</h2>
      <p className="pge-muted">
        Browse every source entry with its issuing authority, URL status, last-verified date, rule version, and honest gap/conflict note. Reference date: <strong>{referenceDate}</strong>.
      </p>

      <div className="pge-filter-bar pge-filter-bar-multi">
        <div className="pge-field">
          <label htmlFor="pge-source-search">Search state, authority, or circular</label>
          <input
            id="pge-source-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., Maharashtra, CPGRAMS, Haryana, RTI"
          />
        </div>
        <div className="pge-field">
          <label htmlFor="pge-source-tier">Tier</label>
          <select id="pge-source-tier" value={tierFilter} onChange={(e) => setTierFilter(e.target.value)}>
            <option value="all">All tiers</option>
            <option value="central">Central</option>
            <option value="state">State / UT</option>
            <option value="district">District</option>
            <option value="local">Local Body</option>
          </select>
        </div>
        <div className="pge-field">
          <label htmlFor="pge-source-status">Verification / freshness</label>
          <select id="pge-source-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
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

      <div className="pge-actions">
        <button type="button" className="pge-btn pge-btn-secondary" onClick={handleExportCsv}>
          Export public source catalog (CSV)
        </button>
        <button type="button" className="pge-btn pge-btn-ghost" onClick={handleResetFilters}>
          Reset filters
        </button>
      </div>
      {exportNotice && <p className="pge-status-line" role="status">{exportNotice}</p>}

      {filteredSources.length === 0 ? (
        <div className="pge-empty-state" role="status">
          <p>No official source entries match the current filters.</p>
          <button type="button" className="pge-btn pge-btn-secondary" onClick={handleResetFilters}>
            Show all sources
          </button>
        </div>
      ) : (
        <div className="pge-sources-list">
          {filteredSources.map((source) => (
            <SourceMetadataCard
              key={source.id}
              source={source}
              headingLevel="h3"
              onReportCorrection={(id) => {
                setDraftSourceId(id);
                onSelectCorrectionSource?.(id);
              }}
            />
          ))}
        </div>
      )}

      <section className="pge-subpanel" id="pge-correction-form" aria-labelledby="pge-correction-title">
        <h3 id="pge-correction-title">Report incorrect, conflicting, or outdated information</h3>
        <p className="pge-muted">
          Generates a local redacted draft aligned with the repository’s Incorrect Information issue template. Only allowlisted official HTTPS URLs are accepted; sensitive text is stripped automatically.
        </p>

        <form noValidate onSubmit={handleGenerateCorrectionDraft}>
          <div className="pge-form-grid">
            <div className="pge-field">
              <label htmlFor="pge-corr-source">Source record ID *</label>
              <select
                id="pge-corr-source"
                value={effectiveSourceId}
                aria-invalid={Boolean(draftResult?.errors?.sourceId)}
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
                <p className="pge-field-error">{draftResult.errors.sourceId}</p>
              )}
            </div>

            <div className="pge-field">
              <label htmlFor="pge-corr-category">Issue type *</label>
              <select
                id="pge-corr-category"
                value={draftCategory}
                aria-invalid={Boolean(draftResult?.errors?.category)}
                onChange={(e) => setDraftCategory(e.target.value)}
              >
                {CORRECTION_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>

            <div className="pge-field">
              <label htmlFor="pge-corr-date">Observed date (YYYY-MM-DD)</label>
              <input
                id="pge-corr-date"
                type="date"
                value={draftObservedDate}
                aria-invalid={Boolean(draftResult?.errors?.observedDate)}
                onChange={(e) => setDraftObservedDate(e.target.value)}
              />
              {draftResult?.errors?.observedDate && (
                <p className="pge-field-error">{draftResult.errors.observedDate}</p>
              )}
            </div>

            <div className="pge-field">
              <label htmlFor="pge-corr-url">Official HTTPS URL (optional, allowlisted)</label>
              <input
                id="pge-corr-url"
                type="url"
                value={draftUrl}
                aria-invalid={Boolean(draftResult?.errors?.proposedUrl)}
                onChange={(e) => setDraftUrl(e.target.value)}
                placeholder="https://pgportal.gov.in/"
              />
              {draftResult?.errors?.proposedUrl && (
                <p className="pge-field-error" role="alert">{draftResult.errors.proposedUrl}</p>
              )}
            </div>

            <div className="pge-field pge-field-wide">
              <label htmlFor="pge-corr-desc">Describe what changed (non-sensitive only) *</label>
              <textarea
                id="pge-corr-desc"
                rows={4}
                maxLength={1200}
                value={draftDescription}
                aria-invalid={Boolean(draftResult?.errors?.description)}
                onChange={(e) => setDraftDescription(e.target.value)}
                placeholder="Mention which circular, timeline, or portal link changed — do not include Aadhaar, phone numbers, or grievance IDs."
              />
              {draftResult?.errors?.description && (
                <p className="pge-field-error" role="alert">{draftResult.errors.description}</p>
              )}
            </div>
          </div>

          <div className="pge-actions">
            <button type="submit" className="pge-btn pge-btn-primary">
              Generate redacted draft
            </button>
          </div>
        </form>

        {draftStatusMsg && (
          <p className="pge-status-line" role={draftResult?.ok ? 'status' : 'alert'} aria-live="polite">
            {draftStatusMsg}
          </p>
        )}

        {draftResult?.ok && draftResult.draft && (
          <div className="pge-output-box">
            <div className="pge-output-head">
              <h4>Redacted correction report draft</h4>
              <span className="pge-badge pge-badge-verification-out_of_scope">isPublicView: false</span>
            </div>
            {draftResult.draft.warnings.length > 0 && (
              <div className="pge-alert pge-alert-warning" role="note">
                <strong>Redacted before preview:</strong>
                <ul>
                  {draftResult.draft.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
            <pre className="pge-pre">{draftResult.draft.markdown}</pre>
            <div className="pge-actions">
              <button type="button" className="pge-btn pge-btn-secondary" onClick={handleCopyDraft}>
                Copy markdown draft
              </button>
            </div>
          </div>
        )}
      </section>
    </section>
  );
}
