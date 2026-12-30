/**
 * @file AssistantPanels.jsx
 * @description Accessible, mobile-responsive workflow panels for the Public Tap
 * Water Interruption Notice and Complaint Assistant (#7864).
 */

import {
  AREA_TYPE_OPTIONS,
  AUTHORITY_BY_ID,
  AUTHORITY_PROFILES,
  EDGE_CASE_SOURCE_IDS,
  EVIDENCE_PROMPTS,
  GUIDE_META,
  HOUSEHOLD_IMPACT_OPTIONS,
  INTERRUPTION_TYPE_OPTIONS,
  NOTICE_CHECK_OPTIONS,
  PLAIN_LANGUAGE_GLOSSARY,
  PLAIN_LANGUAGE_STEPS,
  SOURCE_BY_ID,
  STATE_OPTIONS,
} from './catalog.js';
import { evaluateSourceFreshness } from './schema.js';

function FreshnessBadge({ status, label }) {
  return (
    <span className={`twca-badge twca-badge-${status}`}>
      {label}
    </span>
  );
}

function OfficialSourceCard({ source, referenceDate }) {
  const freshness = source.freshness || evaluateSourceFreshness(source, referenceDate);
  const lastVerifiedLabel = source.lastVerifiedDate || 'Not recorded (missing date)';

  return (
    <article
      className={`twca-source-card ${
        source.isSyntheticExample ? 'twca-source-synthetic' : 'twca-source-official'
      }`}
    >
      <div className="twca-source-head">
        <div>
          <span className="twca-layer-label">
            {source.isSyntheticExample
              ? 'Synthetic QA Example (Not Live Data)'
              : 'Official Government Source'}
          </span>
          <h4>{source.title}</h4>
          <p className="twca-meta">
            {source.publisher} • Scope: {source.jurisdictionScope}
          </p>
        </div>
        <FreshnessBadge status={freshness.status} label={freshness.badge} />
      </div>

      <dl className="twca-source-dl">
        <div>
          <dt>Source URL</dt>
          <dd>
            {freshness.isClickable && freshness.safeUrl ? (
              <a
                href={freshness.safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="twca-link"
              >
                {freshness.safeUrl}
                <span className="twca-sr-only"> (opens official portal in a new tab)</span>
              </a>
            ) : (
              <span className="twca-disabled-link">
                Link disabled — unavailable or did not pass HTTPS .gov.in/.nic.in check
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{lastVerifiedLabel}</dd>
        </div>
      </dl>

      <p className="twca-note">{source.statusNote || freshness.explanation}</p>
      {freshness.status !== 'verified' && source.statusNote ? (
        <p className="twca-note twca-note-muted">{freshness.explanation}</p>
      ) : null}
    </article>
  );
}

export function ServiceAreaPanel({
  selection,
  routing,
  onChangeSelection,
  onApplySuggestedAuthority,
  onNext,
}) {
  const { mismatch, authority } = routing;

  return (
    <section aria-labelledby="twca-step1-heading" className="twca-panel">
      <div className="twca-panel-intro">
        <h2 id="twca-step1-heading">1. Select your service area &amp; check jurisdiction</h2>
        <p>
          Piped-water complaints only reach the right engineers when matched to the local body that
          actually owns your street’s pipes. No house or flat number is requested here.
        </p>
      </div>

      <div className="twca-grid-2">
        <div className="twca-field">
          <label htmlFor="twca-state">State / Union Territory</label>
          <select
            id="twca-state"
            value={selection.stateCode}
            onChange={(e) =>
              onChangeSelection({
                stateCode: e.target.value,
                boundaryOverrideConfirmed: false,
              })
            }
          >
            <option value="">Select State / UT…</option>
            {STATE_OPTIONS.map((state) => (
              <option key={state.code} value={state.code}>
                {state.name}
              </option>
            ))}
          </select>
        </div>

        <div className="twca-field">
          <label htmlFor="twca-area-type">Area type</label>
          <select
            id="twca-area-type"
            value={selection.areaType}
            onChange={(e) =>
              onChangeSelection({
                areaType: e.target.value,
                boundaryOverrideConfirmed: false,
              })
            }
          >
            <option value="">Select area type…</option>
            {AREA_TYPE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="twca-field">
        <label htmlFor="twca-authority">Local body / water supply authority</label>
        <select
          id="twca-authority"
          value={selection.authorityId}
          onChange={(e) =>
            onChangeSelection({
              authorityId: e.target.value,
              boundaryOverrideConfirmed: false,
            })
          }
        >
          <option value="">Select water authority or local body…</option>
          {AUTHORITY_PROFILES.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} — {item.stateName}
            </option>
          ))}
        </select>
      </div>

      <div className="twca-field">
        <label htmlFor="twca-corridor">
          Ward, zone, village, or public landmark (no house/flat number)
        </label>
        <input
          id="twca-corridor"
          type="text"
          value={selection.corridorHint}
          onChange={(e) =>
            onChangeSelection({
              corridorHint: e.target.value,
            })
          }
          placeholder="e.g., Ward 78, Karol Bagh near Metro Gate 2"
          autoComplete="off"
        />
        <span className="twca-field-help">
          Used locally to spot city, rural, or cantonment mismatches and label your draft. Sensitive
          patterns are automatically redacted.
        </span>
      </div>

      {mismatch.issues.length > 0 ? (
        <div
          className={`twca-alert twca-alert-${mismatch.severity}`}
          role={mismatch.severity === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          <strong>
            {mismatch.severity === 'error'
              ? 'Jurisdiction mismatch detected — review before routing'
              : mismatch.severity === 'warning'
                ? 'Boundary confirmation recommended'
                : 'Complete service-area selection'}
          </strong>
          <ul className="twca-alert-list">
            {mismatch.issues.map((issue) => {
              const suggested = issue.suggestedAuthorityId
                ? AUTHORITY_BY_ID[issue.suggestedAuthorityId]
                : null;
              return (
                <li key={`${issue.code}-${issue.title}`}>
                  <p>
                    <strong>{issue.title}:</strong> {issue.message}
                  </p>
                  {suggested && suggested.id !== selection.authorityId ? (
                    <button
                      type="button"
                      className="twca-btn twca-btn-secondary twca-btn-sm"
                      onClick={() => onApplySuggestedAuthority(suggested)}
                    >
                      Switch to {suggested.name}
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>

          {mismatch.severity === 'error' ? (
            <label className="twca-checkbox twca-mt-sm">
              <input
                type="checkbox"
                checked={Boolean(selection.boundaryOverrideConfirmed)}
                onChange={(e) =>
                  onChangeSelection({ boundaryOverrideConfirmed: e.target.checked })
                }
              />
              <span>
                I checked my water bill or notice board and want to keep this selection anyway.
              </span>
            </label>
          ) : null}
        </div>
      ) : (
        <div className="twca-alert twca-alert-ok" role="status">
          <strong>Jurisdiction check passed for preparation:</strong> {authority.jurisdictionLabel}
        </div>
      )}

      {selection.authorityId ? (
        <div className="twca-card twca-mt-md">
          <span className="twca-layer-label">Selected Authority Boundary Note</span>
          <h3>{authority.name}</h3>
          <p>{authority.jurisdictionLabel}</p>
          <p className="twca-note">{authority.boundaryWarning}</p>
        </div>
      ) : null}

      <div className="twca-step-actions">
        <button type="button" className="twca-btn twca-btn-primary" onClick={onNext}>
          Next: Document interruption &amp; evidence
        </button>
      </div>
    </section>
  );
}

export function EvidenceAndLogPanel({
  draft,
  evaluation,
  logEntries,
  newLogEntry,
  logEntryError,
  onChangeDraft,
  onToggleEvidence,
  onChangeNewLog,
  onAddLogEntry,
  onRemoveLogEntry,
  onBack,
  onNext,
}) {
  const { errors, privacyWarnings, evidenceProgress, isUrgentQuality } = evaluation;

  return (
    <section aria-labelledby="twca-step2-heading" className="twca-panel">
      <div className="twca-panel-intro">
        <h2 id="twca-step2-heading">2. Document interruption &amp; evidence prompts</h2>
        <p>
          Record clear dates, supply pattern, and public impact. This is a{' '}
          <strong>draft only</strong> — keep Aadhaar, PAN, OTPs, phone numbers, consumer IDs, and
          door numbers out of this form.
        </p>
      </div>

      {isUrgentQuality ? (
        <div className="twca-alert twca-alert-error" role="alert">
          <strong>{GUIDE_META.safetyAlertTitle}</strong>
          <p>{GUIDE_META.safetyAlertBody}</p>
        </div>
      ) : null}

      {privacyWarnings.length > 0 ? (
        <div className="twca-alert twca-alert-warning" role="status" aria-live="polite">
          <strong>Sensitive text automatically redacted from drafts &amp; exports</strong>
          <ul className="twca-alert-list">
            {privacyWarnings.map((msg) => (
              <li key={msg}>{msg}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="twca-grid-2">
        <div className="twca-field">
          <label htmlFor="twca-interruption-type">Interruption type</label>
          <select
            id="twca-interruption-type"
            value={draft.interruptionType}
            onChange={(e) => onChangeDraft({ interruptionType: e.target.value })}
            aria-invalid={Boolean(errors.interruptionType)}
            aria-describedby={errors.interruptionType ? 'twca-err-type' : undefined}
          >
            {INTERRUPTION_TYPE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          {errors.interruptionType ? (
            <span id="twca-err-type" className="twca-error-text">
              {errors.interruptionType}
            </span>
          ) : null}
        </div>

        <div className="twca-field">
          <label htmlFor="twca-impact-band">Estimated area affected</label>
          <select
            id="twca-impact-band"
            value={draft.impactBand}
            onChange={(e) => onChangeDraft({ impactBand: e.target.value })}
            aria-invalid={Boolean(errors.impactBand)}
          >
            {HOUSEHOLD_IMPACT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          {errors.impactBand ? <span className="twca-error-text">{errors.impactBand}</span> : null}
        </div>
      </div>

      <div className="twca-grid-3">
        <div className="twca-field">
          <label htmlFor="twca-start-date">Start date</label>
          <input
            id="twca-start-date"
            type="date"
            value={draft.startDate}
            onChange={(e) => onChangeDraft({ startDate: e.target.value })}
            aria-invalid={Boolean(errors.startDate)}
            aria-describedby={errors.startDate ? 'twca-err-start' : undefined}
          />
          {errors.startDate ? (
            <span id="twca-err-start" className="twca-error-text">
              {errors.startDate}
            </span>
          ) : null}
        </div>

        <div className="twca-field">
          <label htmlFor="twca-end-date">End date (leave blank if ongoing)</label>
          <input
            id="twca-end-date"
            type="date"
            value={draft.endDate}
            onChange={(e) => onChangeDraft({ endDate: e.target.value })}
            aria-invalid={Boolean(errors.endDate)}
            aria-describedby={errors.endDate ? 'twca-err-end' : undefined}
          />
          {errors.endDate ? (
            <span id="twca-err-end" className="twca-error-text">
              {errors.endDate}
            </span>
          ) : null}
        </div>

        <div className="twca-field">
          <label htmlFor="twca-expected-slot">Expected supply hours</label>
          <input
            id="twca-expected-slot"
            type="text"
            value={draft.expectedSlot}
            onChange={(e) => onChangeDraft({ expectedSlot: e.target.value })}
            placeholder="e.g., 6:00 AM–8:00 AM daily"
            autoComplete="off"
          />
        </div>
      </div>

      <div className="twca-grid-2">
        <div className="twca-field">
          <label htmlFor="twca-notice-status">Official notice checked?</label>
          <select
            id="twca-notice-status"
            value={draft.noticeStatus}
            onChange={(e) => onChangeDraft({ noticeStatus: e.target.value })}
          >
            {NOTICE_CHECK_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="twca-field">
          <label htmlFor="twca-prior-ref">
            Prior complaint docket ID (optional — masked in exports)
          </label>
          <input
            id="twca-prior-ref"
            type="text"
            value={draft.priorComplaintRef}
            onChange={(e) => onChangeDraft({ priorComplaintRef: e.target.value })}
            placeholder="Masked to last 4 characters"
            autoComplete="off"
          />
        </div>
      </div>

      <div className="twca-field">
        <label htmlFor="twca-notes">
          Plain-language interruption observations (do not include personal IDs or addresses)
        </label>
        <textarea
          id="twca-notes"
          rows={3}
          value={draft.notes}
          onChange={(e) => onChangeDraft({ notes: e.target.value })}
          placeholder="Example: Morning slot arrived for 10 minutes on Tuesday and skipped completely on Wednesday. Nearby public standpost also dry."
        />
        {errors.corridorHint ? (
          <span className="twca-error-text">
            Missing Step 1 location label: {errors.corridorHint}
          </span>
        ) : null}
      </div>

      <div className="twca-card twca-draft-card">
        <div className="twca-card-header-row">
          <div>
            <span className="twca-layer-label twca-layer-draft">Draft Checklist</span>
            <h3>Complaint evidence prompts</h3>
          </div>
          <span className="twca-badge twca-badge-info">
            {evidenceProgress.completedRequired}/{evidenceProgress.totalRequired} required checked
          </span>
        </div>
        <p className="twca-note">
          Photo/file uploads are disabled here to protect your EXIF location and identity data. Keep
          photos on your own device to attach directly on the official portal if asked.
        </p>
        <ul className="twca-checklist">
          {EVIDENCE_PROMPTS.map((prompt) => (
            <li key={prompt.id}>
              <label className="twca-checkbox">
                <input
                  type="checkbox"
                  checked={Boolean(draft.evidenceChecks[prompt.id])}
                  onChange={() => onToggleEvidence(prompt.id)}
                />
                <span>
                  <strong>
                    {prompt.label}
                    {prompt.required ? ' (required)' : ' (recommended)'}
                  </strong>
                  <span className="twca-check-detail">{prompt.detail}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </div>

      <div className="twca-card twca-draft-card twca-mt-md">
        <span className="twca-layer-label twca-layer-draft">Optional Multi-Day Evidence Log</span>
        <h3>Log missed or intermittent supply slots</h3>
        <div className="twca-grid-4">
          <div className="twca-field">
            <label htmlFor="twca-log-date">Slot date</label>
            <input
              id="twca-log-date"
              type="date"
              value={newLogEntry.date}
              onChange={(e) => onChangeNewLog({ date: e.target.value })}
            />
          </div>
          <div className="twca-field">
            <label htmlFor="twca-log-start">Start time</label>
            <input
              id="twca-log-start"
              type="time"
              value={newLogEntry.startTime}
              onChange={(e) => onChangeNewLog({ startTime: e.target.value })}
            />
          </div>
          <div className="twca-field">
            <label htmlFor="twca-log-end">End time</label>
            <input
              id="twca-log-end"
              type="time"
              value={newLogEntry.endTime}
              onChange={(e) => onChangeNewLog({ endTime: e.target.value })}
            />
          </div>
          <div className="twca-field">
            <label htmlFor="twca-log-obs">Short observation</label>
            <input
              id="twca-log-obs"
              type="text"
              value={newLogEntry.observation}
              onChange={(e) => onChangeNewLog({ observation: e.target.value })}
              placeholder="e.g., No flow / trickle only"
              autoComplete="off"
            />
          </div>
        </div>
        {logEntryError ? (
          <p className="twca-error-text" role="alert">
            {logEntryError}
          </p>
        ) : null}
        <button
          type="button"
          className="twca-btn twca-btn-secondary"
          onClick={onAddLogEntry}
        >
          Add slot to log
        </button>

        {logEntries.length === 0 ? (
          <p className="twca-note twca-mt-sm">
            No individual slot entries added yet. Add missed days above to show a pattern over time.
          </p>
        ) : (
          <div className="twca-table-wrap twca-mt-sm">
            <table className="twca-table">
              <caption className="twca-sr-only">Resident-entered water supply interruption log</caption>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Time window</th>
                  <th scope="col">Type</th>
                  <th scope="col">Observation (redacted)</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {logEntries.map((entry) => (
                  <tr key={entry.id}>
                    <td>{entry.date}</td>
                    <td>
                      {entry.startTime || '—'} to {entry.endTime || '—'}
                    </td>
                    <td>{entry.interruptionType}</td>
                    <td>{entry.observation || '—'}</td>
                    <td>
                      <button
                        type="button"
                        className="twca-btn twca-btn-link"
                        onClick={() => onRemoveLogEntry(entry.id)}
                        aria-label={`Remove slot entry from ${entry.date}`}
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
      </div>

      <div className="twca-step-actions">
        <button type="button" className="twca-btn twca-btn-secondary" onClick={onBack}>
          Back: Service area
        </button>
        <button type="button" className="twca-btn twca-btn-primary" onClick={onNext}>
          Next: Routing &amp; escalation
        </button>
      </div>
    </section>
  );
}

export function RoutingAndEscalationPanel({
  routing,
  referenceDate,
  onBack,
  onNext,
}) {
  const { authority, mismatch, evaluatedSources, escalationSteps } = routing;

  return (
    <section aria-labelledby="twca-step3-heading" className="twca-panel">
      <div className="twca-panel-intro">
        <h2 id="twca-step3-heading">3. Authority routing, escalation ladder &amp; official links</h2>
        <p>
          Every link below shows its verified HTTPS government URL and last-verified date. Outdated,
          unavailable, or jurisdiction-specific details are flagged openly without inventing data.
        </p>
      </div>

      {mismatch.blocking ? (
        <div className="twca-alert twca-alert-error" role="alert">
          <strong>Routing blocked by unresolved jurisdiction mismatch.</strong>
          <p>
            Return to Step 1 to switch to the matching local body or confirm your water bill
            boundary before relying on this routing path.
          </p>
        </div>
      ) : null}

      <article className="twca-card twca-official-card">
        <span className="twca-layer-label">Routed Local Body / Jurisdiction</span>
        <h3>{authority.name}</h3>
        <p>
          <strong>Jurisdiction label:</strong> {authority.jurisdictionLabel}
        </p>
        <p>
          <strong>Published helpline:</strong>{' '}
          {authority.helpline ? (
            <span>
              {authority.helpline}{' '}
              <span className="twca-meta">({authority.helplineNote})</span>
            </span>
          ) : (
            <span>Not pre-filled — {authority.helplineNote}</span>
          )}
        </p>
        <p className="twca-note">{authority.boundaryWarning}</p>
        <p className="twca-meta">
          No SLA, restoration deadline, fee waiver, or tanker allocation is promised here.
        </p>
      </article>

      <div className="twca-mt-md">
        <h3>Step-by-step escalation ladder</h3>
        <ol className="twca-ladder">
          {escalationSteps.map((step) => (
            <li key={step.level} className="twca-ladder-item">
              <div className="twca-ladder-head">
                <span className="twca-step-chip">{step.level}</span>
                <strong>{step.role}</strong>
              </div>
              <p>{step.action}</p>
              <p className="twca-meta">
                {step.freshness.isClickable && step.freshness.safeUrl ? (
                  <>
                    Official portal:{' '}
                    <a
                      href={step.freshness.safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="twca-link"
                    >
                      {step.freshness.safeUrl}
                    </a>{' '}
                    • Last verified: {step.source?.lastVerifiedDate || 'Missing date'}
                  </>
                ) : (
                  'Official link unavailable — verify directly on IGOD (https://igod.gov.in) or your local office.'
                )}
              </p>
            </li>
          ))}
        </ol>
      </div>

      <div className="twca-mt-md">
        <h3>Authoritative sources for this route</h3>
        <div className="twca-source-grid">
          {evaluatedSources.map((source) => (
            <OfficialSourceCard
              key={source.id}
              source={source}
              referenceDate={referenceDate}
            />
          ))}
        </div>
      </div>

      <div className="twca-step-actions">
        <button type="button" className="twca-btn twca-btn-secondary" onClick={onBack}>
          Back: Interruption &amp; evidence
        </button>
        <button type="button" className="twca-btn twca-btn-primary" onClick={onNext}>
          Next: Review &amp; export draft
        </button>
      </div>
    </section>
  );
}

export function SummaryAndSourcesPanel({
  routing,
  evaluation,
  summaryText,
  optInStorage,
  referenceDate,
  copyFeedback,
  onCopySummary,
  onDownloadTxt,
  onDownloadCsv,
  onDownloadJson,
  onPrint,
  onToggleOptInStorage,
  onResetAll,
  onBack,
}) {
  const edgeSources = EDGE_CASE_SOURCE_IDS.map((id) => SOURCE_BY_ID[id]).filter(Boolean);

  return (
    <section aria-labelledby="twca-step4-heading" className="twca-panel">
      <div className="twca-panel-intro">
        <h2 id="twca-step4-heading">4. Review redacted draft, export &amp; source safeguards</h2>
        <p>
          Copy or download your plain-language complaint packet to paste into the official
          government portal or read on a helpline call. Nothing is transmitted by this page.
        </p>
      </div>

      <div className="twca-alert twca-alert-warning" role="note">
        <strong>Draft only — NOT submitted:</strong>{' '}
        {routing.mismatch.blocking
          ? 'An unresolved jurisdiction mismatch is still flagged. Fix Step 1 before submitting externally.'
          : !evaluation.evidenceProgress.readyForOfficialFiling
            ? `Check remaining required fields/evidence (${evaluation.evidenceProgress.completedRequired}/${evaluation.evidenceProgress.totalRequired} required items checked).`
            : 'Preparation checklist complete. Submit directly on your verified official portal and save your government docket ID.'}
      </div>

      <div className="twca-card twca-draft-card">
        <div className="twca-card-header-row">
          <div>
            <span className="twca-layer-label twca-layer-draft">Redacted Preparation Packet</span>
            <h3>Copy-ready complaint summary</h3>
          </div>
          <div className="twca-action-bar">
            <button type="button" className="twca-btn twca-btn-primary" onClick={onCopySummary}>
              Copy summary
            </button>
            <button type="button" className="twca-btn twca-btn-secondary" onClick={onDownloadTxt}>
              Download .txt
            </button>
            <button type="button" className="twca-btn twca-btn-secondary" onClick={onDownloadCsv}>
              Download log .csv
            </button>
            <button type="button" className="twca-btn twca-btn-secondary" onClick={onDownloadJson}>
              Download .json
            </button>
            <button type="button" className="twca-btn twca-btn-secondary" onClick={onPrint}>
              Print summary
            </button>
          </div>
        </div>

        {copyFeedback ? (
          <p className="twca-status-text" role="status" aria-live="polite">
            {copyFeedback}
          </p>
        ) : null}

        <pre className="twca-summary-pre" tabIndex={0} aria-label="Redacted complaint preparation text">
          {summaryText}
        </pre>
      </div>

      <div className="twca-card twca-mt-md">
        <h3>Local browser saving (off by default)</h3>
        <label className="twca-checkbox">
          <input
            type="checkbox"
            checked={optInStorage}
            onChange={(e) => onToggleOptInStorage(e.target.checked)}
          />
          <span>
            Save my redacted draft on this device only (do not enable on shared/public computers).
          </span>
        </label>
        <div className="twca-mt-sm">
          <button type="button" className="twca-btn twca-btn-danger" onClick={onResetAll}>
            Clear draft &amp; delete saved data
          </button>
        </div>
      </div>

      <div className="twca-mt-md">
        <h3>Plain-language guide steps</h3>
        <ol className="twca-steps-list">
          {PLAIN_LANGUAGE_STEPS.map((item) => (
            <li key={item.step}>
              <strong>{item.title}:</strong> {item.detail}
            </li>
          ))}
        </ol>
      </div>

      <div className="twca-mt-md">
        <h3>How unavailable, outdated &amp; undated sources are handled</h3>
        <p className="twca-note">
          These labelled synthetic examples show how this assistant flags unreliable or incomplete
          records without inventing replacement links, dates, or contact numbers.
        </p>
        <div className="twca-source-grid">
          {edgeSources.map((source) => (
            <OfficialSourceCard
              key={source.id}
              source={source}
              referenceDate={referenceDate}
            />
          ))}
        </div>
      </div>

      <div className="twca-mt-md">
        <h3>Plain-language glossary</h3>
        <dl className="twca-glossary">
          {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
            <div key={item.term}>
              <dt>{item.term}</dt>
              <dd>{item.meaning}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="twca-step-actions">
        <button type="button" className="twca-btn twca-btn-secondary" onClick={onBack}>
          Back: Routing &amp; escalation
        </button>
      </div>
    </section>
  );
}
