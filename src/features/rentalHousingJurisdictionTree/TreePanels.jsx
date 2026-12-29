/**
 * @file TreePanels.jsx
 * @description Accessible, responsive panels for the Rental Housing Public
 * Authority Jurisdiction & Remedy Decision Tree (#7487).
 *
 * Strictly separates official statutory references, illustrative edge cases,
 * derived guidance, and unverified user-submitted local reports.
 */

import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  ISSUE_CATEGORIES,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  STAGE_LABELS,
} from './catalog.js';
import {
  buildCorrectionDraftText,
  evaluateSourceFreshness,
  searchGlossary,
} from './engine.js';
import {
  detectSensitivePatterns,
  redactRentalNote,
  safeShareableHttpsUrl,
} from './privacy.js';
import {
  CONFLICT_RESOLUTION_STATUSES,
  REPORT_STAGES,
  validateLocalReportDraft,
} from './schema.js';
import { GLOSSARY_TERMS } from './translations.js';

const UNCERTAINTY_LABELS = {
  clear_statutory_guidance: { label: 'Clear Statutory Route (verify portal)', className: 'rh-badge--clear' },
  conditional_check_portal: { label: 'Conditional — Verify Official Portal', className: 'rh-badge--warn' },
  ambiguous_conflict_present: { label: 'Conflicting / Ambiguous Guidance', className: 'rh-badge--conflict' },
  emergency_safety_first: { label: 'Emergency Safety First (112)', className: 'rh-badge--urgent' },
};

const FRESHNESS_LABELS = {
  verified_current: { label: 'Verified Current', className: 'rh-badge--clear' },
  stale: { label: 'Stale (>180 days)', className: 'rh-badge--warn' },
  conflicting: { label: 'Conflicting Guidance', className: 'rh-badge--conflict' },
  unavailable: { label: 'Unavailable Link', className: 'rh-badge--urgent' },
  superseded: { label: 'Superseded', className: 'rh-badge--muted' },
  unverified: { label: 'Unverified', className: 'rh-badge--warn' },
};

const CONFLICT_STATUS_LABELS = {
  open_conflict: 'Open Conflict (Needs Review)',
  under_review: 'Under Citizen/Legal Review',
  resolved_prefer_newer_statute: 'Reviewed — Prefer Newer State Statute',
  resolved_check_local_notification: 'Reviewed — Check Local Notification',
  unresolved_needs_legal_aid: 'Unresolved — Consult DLSA / Legal Aid',
};

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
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

export function DecisionTreeTracePanel({ evaluation, copy, onCopyBrief, briefStatus }) {
  if (!evaluation || !evaluation.ok) {
    return (
      <EmptyState
        title="Decision tree needs valid inputs"
        message="Select a jurisdiction, tenancy type, agreement status, and issue category to generate an explainable authority routing path."
      />
    );
  }

  const uncertaintyMeta = UNCERTAINTY_LABELS[evaluation.uncertaintyState] || UNCERTAINTY_LABELS.conditional_check_portal;

  return (
    <div className="rh-panel-stack">
      <section className="rh-card rh-card--derived" aria-labelledby="rh-primary-heading">
        <div className="rh-card-header">
          <span className="rh-badge rh-badge--derived">{copy.derivedBadge}</span>
          <span className={`rh-badge ${uncertaintyMeta.className}`} role="status">
            {uncertaintyMeta.label}
          </span>
          <span className="rh-meta-text">
            Rule v{evaluation.ruleVersion} · Ref date: {evaluation.referenceDate}
          </span>
        </div>

        <h2 id="rh-primary-heading" className="rh-card-title">
          Primary Forum to Verify: {evaluation.primaryAuthority.name}
        </h2>
        <p className="rh-lead">
          {evaluation.jurisdiction.name} — <strong>{evaluation.jurisdiction.statuteName}</strong>
        </p>
        <p className="rh-muted">{evaluation.jurisdiction.depositCapSummary}</p>

        <div className="rh-two-col">
          <div className="rh-subbox">
            <h3>What this authority typically handles</h3>
            <ul>
              {evaluation.primaryAuthority.handles.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="rh-subbox">
            <h3>What it does NOT handle</h3>
            <ul>
              {evaluation.primaryAuthority.cannotHandle.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rh-callout">
          <strong>Channel & Fee Transparency:</strong> {evaluation.primaryAuthority.officialChannelHint}{' '}
          <span>({evaluation.primaryAuthority.feeAndTimeline})</span>
        </div>

        <div className="rh-actions-row">
          <button type="button" className="rh-btn rh-btn--primary" onClick={onCopyBrief}>
            {copy.copyBriefBtn}
          </button>
          {briefStatus && (
            <span className="rh-status-msg" role="status" aria-live="polite">
              {briefStatus}
            </span>
          )}
        </div>
      </section>

      {evaluation.uncertaintyFlags.length > 0 && (
        <section className="rh-card rh-card--warning" aria-labelledby="rh-uncertainty-heading">
          <h3 id="rh-uncertainty-heading">Uncertainty States & Caveats</h3>
          <ul className="rh-list">
            {evaluation.uncertaintyFlags.map((flag) => (
              <li key={flag}>{flag}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="rh-card" aria-labelledby="rh-trace-heading">
        <h3 id="rh-trace-heading">Explainable Decision Tree Trace ({evaluation.decisionPath.length} steps)</h3>
        <p className="rh-muted">
          Every rule evaluation step below is deterministic, inspectable, and tied to dated reference metadata.
        </p>
        <ol className="rh-trace-list">
          {evaluation.decisionPath.map((node) => {
            const nodeBadge = UNCERTAINTY_LABELS[node.uncertaintyState] || UNCERTAINTY_LABELS.conditional_check_portal;
            return (
              <li key={node.nodeId} className="rh-trace-step">
                <div className="rh-trace-step__head">
                  <span className="rh-step-num">Step {node.step}</span>
                  <code className="rh-code">{node.nodeId}</code>
                  <span className={`rh-badge ${nodeBadge.className}`}>{nodeBadge.label}</span>
                </div>
                <p className="rh-trace-q">{node.question}</p>
                <p className="rh-trace-a"><strong>Path taken:</strong> {node.answer}</p>
                <p className="rh-trace-e">{node.effect}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="rh-card rh-card--official" aria-labelledby="rh-evidence-split-heading">
        <div className="rh-card-header">
          <span className="rh-badge rh-badge--official">{copy.officialBadge}</span>
          <span className="rh-badge rh-badge--unverified">{copy.unverifiedBadge}</span>
        </div>
        <h3 id="rh-evidence-split-heading">Strict Separation: Official Records vs. Corroborating / Local Items</h3>
        <div className="rh-two-col">
          <div className="rh-subbox rh-subbox--official">
            <h4>Official or Executed Instruments</h4>
            <ul>
              {evaluation.requiredOfficialRecords.map((item) => (
                <li key={item.id}>{item.label}</li>
              ))}
            </ul>
          </div>
          <div className="rh-subbox rh-subbox--unverified">
            <h4>Corroborating / User-Observation Items (Unverified)</h4>
            <ul>
              {evaluation.corroboratingLocalItems.map((item) => (
                <li key={item.id}>{item.label}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

export function ProcessStagesAndRemediesPanel({ evaluation }) {
  if (!evaluation || !evaluation.ok) {
    return (
      <EmptyState
        title="No process stages available"
        message="Choose valid inputs in the Decision Tree tab to inspect process stages and escalation tiers."
      />
    );
  }

  return (
    <div className="rh-panel-stack">
      <section className="rh-card" aria-labelledby="rh-stages-heading">
        <h2 id="rh-stages-heading">Process Stages & Citizen Actions</h2>
        <p className="rh-muted">
          Follow these staged checks independently. Civic Help Setu does not file complaints, serve notices, or track live court dockets.
        </p>
        <ol className="rh-stages-list">
          {evaluation.processStages.map((stage) => (
            <li key={stage.id} className="rh-stage-item">
              <div className="rh-stage-head">
                <span className="rh-step-num">Stage {stage.stageOrder}</span>
                <h3>{stage.title}</h3>
              </div>
              <p><strong>Authority / Context:</strong> {stage.authorityLabel}</p>
              <p><strong>Action:</strong> {stage.userAction}</p>
              <p className="rh-muted"><strong>Timeline & Fee Note:</strong> {stage.timelineNote}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="rh-card" aria-labelledby="rh-escalation-heading">
        <h3 id="rh-escalation-heading">Escalation Ladder & Secondary Channels</h3>
        <div className="rh-ladder">
          {evaluation.escalationChain.map((tier) => (
            <div key={tier.authority.id} className="rh-ladder-tier">
              <span className="rh-badge rh-badge--official">Tier {tier.tier}</span>
              <h4>{tier.authority.name}</h4>
              <p>{tier.authority.officialChannelHint}</p>
              <p className="rh-muted">{tier.authority.feeAndTimeline}</p>
            </div>
          ))}
        </div>

        {evaluation.secondaryAuthorities.length > 0 && (
          <div className="rh-secondary-wrap">
            <h4>Parallel / Support Authorities</h4>
            <ul>
              {evaluation.secondaryAuthorities.map((auth) => (
                <li key={auth.id}>
                  <strong>{auth.name}:</strong> {auth.officialChannelHint}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}

export function ConflictReviewPanel({
  evaluation,
  conflictReviews,
  onSaveConflictReview,
  referenceDate,
}) {
  const conflicts = evaluation?.activeConflicts || [];
  const [selectedId, setSelectedId] = useState(conflicts[0]?.id || '');
  const [statusChoice, setStatusChoice] = useState('under_review');
  const [note, setNote] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const sensitiveHits = detectSensitivePatterns(note);

  const handleSubmit = (conflictId) => {
    const targetId = conflictId || selectedId;
    if (!targetId) {
      setErrorMsg('Select a conflict item to review.');
      return;
    }
    const result = onSaveConflictReview({
      conflictId: targetId,
      resolutionStatus: statusChoice,
      reviewerNote: note,
      reviewDate: referenceDate,
    });
    if (!result.ok) {
      setErrorMsg(result.errors.join(' '));
      return;
    }
    setErrorMsg('');
    setNote('');
  };

  if (conflicts.length === 0) {
    return (
      <EmptyState
        title="No active conflicting rules for this selection"
        message="This jurisdiction and issue combination currently has no flagged rule conflicts in our catalog. Always verify local State notifications before filing."
      />
    );
  }

  return (
    <div className="rh-panel-stack">
      <section className="rh-card rh-card--warning">
        <h2>Conflicting Information Review ({conflicts.length} active)</h2>
        <p className="rh-muted">
          When central model acts, State statutes, and local/intermediary guidance disagree, both positions remain visible with source dates. Recording a review here stores a local audit note only — it is never an official legal ruling.
        </p>
      </section>

      {conflicts.map((conflict) => {
        const savedReview = conflictReviews[conflict.id];
        const statusLabel = savedReview
          ? CONFLICT_STATUS_LABELS[savedReview.resolutionStatus] || savedReview.resolutionStatus
          : CONFLICT_STATUS_LABELS.open_conflict;

        return (
          <article key={conflict.id} className="rh-card rh-conflict-card">
            <div className="rh-card-header">
              <span className="rh-badge rh-badge--conflict">Severity: {conflict.severity}</span>
              <span className={`rh-badge ${conflict.dataKind === 'illustrative_edge_case' ? 'rh-badge--warn' : 'rh-badge--official'}`}>
                {conflict.dataKind === 'illustrative_edge_case' ? 'Illustrative Edge Case' : 'Official Reference Comparison'}
              </span>
              <span className="rh-badge rh-badge--muted">{statusLabel}</span>
            </div>

            <h3>{conflict.title}</h3>
            <div className="rh-two-col">
              <div className="rh-subbox">
                <h4>{conflict.positionA.label}</h4>
                <p className="rh-meta-text">Source date: {conflict.positionA.sourceDate}</p>
                <p>{conflict.positionA.claim}</p>
              </div>
              <div className="rh-subbox">
                <h4>{conflict.positionB.label}</h4>
                <p className="rh-meta-text">Source date: {conflict.positionB.sourceDate}</p>
                <p>{conflict.positionB.claim}</p>
              </div>
            </div>
            <p className="rh-callout"><strong>Guidance:</strong> {conflict.guidance}</p>

            {savedReview && (
              <div className="rh-saved-review">
                <strong>Latest Local Review ({savedReview.reviewDate}):</strong>{' '}
                {statusLabel}
                {savedReview.reviewerNote && <p>{savedReview.reviewerNote}</p>}
              </div>
            )}

            <div className="rh-review-form">
              <label htmlFor={`conflict-status-${conflict.id}`}>Review outcome</label>
              <select
                id={`conflict-status-${conflict.id}`}
                value={selectedId === conflict.id ? statusChoice : 'under_review'}
                onChange={(e) => {
                  setSelectedId(conflict.id);
                  setStatusChoice(e.target.value);
                }}
              >
                {CONFLICT_RESOLUTION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {CONFLICT_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>

              <label htmlFor={`conflict-note-${conflict.id}`}>
                Local review note (auto-redacted; do not enter personal IDs)
              </label>
              <textarea
                id={`conflict-note-${conflict.id}`}
                rows={2}
                placeholder="Note which primary State notification or DLSA check you plan to confirm..."
                value={selectedId === conflict.id ? note : ''}
                onFocus={() => setSelectedId(conflict.id)}
                onChange={(e) => {
                  setSelectedId(conflict.id);
                  setNote(e.target.value);
                }}
              />
              {selectedId === conflict.id && sensitiveHits.length > 0 && (
                <p className="rh-privacy-alert" role="status">
                  Privacy shield will redact before saving: {sensitiveHits.join(', ')}.
                </p>
              )}
              {selectedId === conflict.id && errorMsg && (
                <p className="rh-error-msg" role="alert">{errorMsg}</p>
              )}
              <button
                type="button"
                className="rh-btn rh-btn--secondary"
                onClick={() => handleSubmit(conflict.id)}
              >
                Record conflict review in audit log
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function RecordsAndReportsPanel({
  decisionInput,
  localReports,
  onAddReport,
  onUpdateStage,
  onDeleteReport,
  onExportJson,
  onExportCsv,
  copy,
}) {
  const [shortLabel, setShortLabel] = useState('');
  const [localityHint, setLocalityHint] = useState('');
  const [observedDate, setObservedDate] = useState('');
  const [nextCheckDate, setNextCheckDate] = useState('');
  const [evidenceSummary, setEvidenceSummary] = useState('');
  const [officialDocumentHeld, setOfficialDocumentHeld] = useState(false);
  const [hasWrittenNotice, setHasWrittenNotice] = useState(false);
  const [formErrors, setFormErrors] = useState([]);

  const combinedPreviewText = `${shortLabel} ${localityHint} ${evidenceSummary}`;
  const sensitiveHits = detectSensitivePatterns(combinedPreviewText);

  const handleCreate = (event) => {
    event.preventDefault();
    const draft = {
      shortLabel,
      localityHint,
      stateId: decisionInput.stateId,
      issueCategory: decisionInput.issueCategory,
      stage: 'fact_gathering',
      observedDate,
      nextCheckDate,
      evidenceSummary,
      officialDocumentHeld,
      hasWrittenNotice,
    };
    const validation = validateLocalReportDraft(draft);
    if (!validation.valid) {
      setFormErrors(validation.errors);
      return;
    }
    setFormErrors([]);
    onAddReport(draft, sensitiveHits.length > 0);
    setShortLabel('');
    setLocalityHint('');
    setObservedDate('');
    setNextCheckDate('');
    setEvidenceSummary('');
    setOfficialDocumentHeld(false);
    setHasWrittenNotice(false);
  };

  return (
    <div className="rh-panel-stack">
      <section className="rh-card rh-card--unverified" aria-labelledby="rh-add-report-heading">
        <div className="rh-card-header">
          <span className="rh-badge rh-badge--unverified">{copy.unverifiedBadge}</span>
          <span className="rh-meta-text">Never sent to any government server</span>
        </div>
        <h2 id="rh-add-report-heading">Log a Local Unverified Report / Reminder</h2>
        <p className="rh-muted">
          Keep personal data minimal. Phone numbers, emails, Aadhaar/PAN, UPI, bank accounts, flat/door numbers, and agreement/case reference IDs are automatically redacted before saving.
        </p>

        <form className="rh-form-grid" onSubmit={handleCreate}>
          <div>
            <label htmlFor="rh-report-label">Short label (required)</label>
            <input
              id="rh-report-label"
              type="text"
              value={shortLabel}
              onChange={(e) => setShortLabel(e.target.value)}
              placeholder="e.g., Deposit refund follow-up"
              maxLength={100}
            />
          </div>
          <div>
            <label htmlFor="rh-report-locality">Broad locality hint (no flat/door no.)</label>
            <input
              id="rh-report-locality"
              type="text"
              value={localityHint}
              onChange={(e) => setLocalityHint(e.target.value)}
              placeholder="e.g., South Bengaluru / Ward area"
              maxLength={100}
            />
          </div>
          <div>
            <label htmlFor="rh-report-observed">Observed date (YYYY-MM-DD)</label>
            <input
              id="rh-report-observed"
              type="date"
              value={observedDate}
              onChange={(e) => setObservedDate(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="rh-report-next">Next check date (YYYY-MM-DD)</label>
            <input
              id="rh-report-next"
              type="date"
              value={nextCheckDate}
              onChange={(e) => setNextCheckDate(e.target.value)}
            />
          </div>
          <div className="rh-span-2">
            <label htmlFor="rh-report-summary">Neutral summary of facts / evidence</label>
            <textarea
              id="rh-report-summary"
              rows={3}
              value={evidenceSummary}
              onChange={(e) => setEvidenceSummary(e.target.value)}
              placeholder="Describe key dates and documents held without personal names, phones, or flat numbers..."
              maxLength={600}
            />
          </div>
          <div className="rh-checkbox-row rh-span-2">
            <label>
              <input
                type="checkbox"
                checked={officialDocumentHeld}
                onChange={(e) => setOfficialDocumentHeld(e.target.checked)}
              />
              I hold a copy of an official/executed document (stored offline, not uploaded)
            </label>
            <label>
              <input
                type="checkbox"
                checked={hasWrittenNotice}
                onChange={(e) => setHasWrittenNotice(e.target.checked)}
              />
              Written notice sent externally
            </label>
          </div>

          {sensitiveHits.length > 0 && (
            <div className="rh-privacy-alert rh-span-2" role="status">
              <strong>Privacy Shield active:</strong> Sensitive pattern(s) detected and will be redacted before storage —{' '}
              {sensitiveHits.join(', ')}.
              <br />
              <small>Preview: {redactRentalNote(evidenceSummary || shortLabel, { max: 140, multiline: false })}</small>
            </div>
          )}

          {formErrors.length > 0 && (
            <ul className="rh-error-msg rh-span-2" role="alert">
              {formErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          )}

          <div className="rh-actions-row rh-span-2">
            <button type="submit" className="rh-btn rh-btn--primary">
              Save unverified local record
            </button>
            <button
              type="button"
              className="rh-btn rh-btn--secondary"
              onClick={() => {
                const json = onExportJson();
                triggerDownload('rental-housing-guidance-bundle.json', json, 'application/json');
              }}
            >
              Export JSON bundle
            </button>
            <button
              type="button"
              className="rh-btn rh-btn--secondary"
              onClick={() => {
                const csv = onExportCsv();
                triggerDownload('rental-local-reports-unverified.csv', csv, 'text/csv');
              }}
              disabled={localReports.length === 0}
            >
              Export CSV (unverified)
            </button>
          </div>
        </form>
      </section>

      <section className="rh-card">
        <h3>Saved Local Reports ({localReports.length})</h3>
        {localReports.length === 0 ? (
          <EmptyState
            title="No local user-submitted reports yet"
            message="Add a redacted reminder above to track offline documents and follow-up stages without mixing them into official statutory references."
            compact
          />
        ) : (
          <ul className="rh-report-list">
            {localReports.map((report) => {
              const stateObj = JURISDICTION_PROFILES.find((p) => p.id === report.stateId);
              const issueObj = ISSUE_CATEGORIES.find((i) => i.id === report.issueCategory);
              return (
                <li key={report.id} className="rh-report-item">
                  <div className="rh-card-header">
                    <span className="rh-badge rh-badge--unverified">Unverified Local</span>
                    <strong>{report.shortLabel}</strong>
                    <span className="rh-meta-text">
                      {stateObj?.name || report.stateId} · {issueObj?.label || report.issueCategory}
                    </span>
                  </div>
                  {report.localityHint && <p className="rh-meta-text">Area hint: {report.localityHint}</p>}
                  {report.evidenceSummary && <p>{report.evidenceSummary}</p>}
                  <p className="rh-meta-text">
                    Observed: {report.observedDate || 'Not set'} · Next check: {report.nextCheckDate || 'Not set'} · Official doc held:{' '}
                    {report.officialDocumentHeld ? 'Yes' : 'No'} · Notice sent: {report.hasWrittenNotice ? 'Yes' : 'No'}
                  </p>
                  <div className="rh-actions-row">
                    <label htmlFor={`stage-${report.id}`} className="sr-only">Stage</label>
                    <select
                      id={`stage-${report.id}`}
                      value={report.stage}
                      onChange={(e) => onUpdateStage(report.id, e.target.value)}
                    >
                      {REPORT_STAGES.map((st) => (
                        <option key={st} value={st}>
                          {STAGE_LABELS[st] || st}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="rh-btn rh-btn--danger"
                      onClick={() => onDeleteReport(report.id)}
                    >
                      Delete local record
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

export function AuditHistoryPanel({ auditHistory }) {
  const [actionFilter, setActionFilter] = useState('all');

  const uniqueActions = Array.from(new Set((auditHistory || []).map((e) => e.action)));
  const filtered = (auditHistory || []).filter((entry) =>
    actionFilter === 'all' ? true : entry.action === actionFilter
  );

  return (
    <section className="rh-card" aria-labelledby="rh-audit-heading">
      <div className="rh-card-header">
        <h2 id="rh-audit-heading">Local Audit History ({auditHistory.length} events)</h2>
        <div>
          <label htmlFor="rh-audit-filter" className="sr-only">Filter audit action</label>
          <select
            id="rh-audit-filter"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
          >
            <option value="all">All actions</option>
            {uniqueActions.map((act) => (
              <option key={act} value={act}>{act}</option>
            ))}
          </select>
        </div>
      </div>
      <p className="rh-muted">
        Append-only chronological record of evaluations, conflict reviews, report edits, exports, and privacy mode switches. All summaries are redacted.
      </p>

      {filtered.length === 0 ? (
        <EmptyState
          title="No audit events match this filter"
          message="Change inputs, review a conflict, or save a local record to generate audit history entries."
          compact
        />
      ) : (
        <ol className="rh-audit-list">
          {filtered.map((entry) => (
            <li key={entry.id} className="rh-audit-item">
              <div className="rh-card-header">
                <code className="rh-code">{entry.action}</code>
                <span className="rh-badge rh-badge--muted">{entry.actorRole}</span>
                <span className="rh-meta-text">
                  {entry.timestamp} · v{entry.ruleVersion}
                </span>
              </div>
              <p>{entry.summary}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function SourcesAndFreshnessPanel({ referenceDate, stateId }) {
  const [onlyRelevant, setOnlyRelevant] = useState(false);

  const sources = OFFICIAL_SOURCES.filter((src) =>
    onlyRelevant
      ? src.jurisdictionIds.includes('all') || src.jurisdictionIds.includes(stateId)
      : true
  );

  return (
    <div className="rh-panel-stack">
      <section className="rh-card">
        <div className="rh-card-header">
          <h2>Official Sources & Freshness Audit</h2>
          <label className="rh-inline-check">
            <input
              type="checkbox"
              checked={onlyRelevant}
              onChange={(e) => setOnlyRelevant(e.target.checked)}
            />
            Show selected jurisdiction + central sources only
          </label>
        </div>
        <p className="rh-muted">
          Reference date: <strong>{referenceDate}</strong>. Sources older than 180 days are flagged stale. Illustrative edge cases are explicitly separated from official references.
        </p>

        <div className="rh-source-grid">
          {sources.map((src) => {
            const freshness = evaluateSourceFreshness(src, referenceDate);
            const fMeta = FRESHNESS_LABELS[freshness.effectiveStatus] || FRESHNESS_LABELS.unverified;
            const shareUrl = safeShareableHttpsUrl(src.url);
            const isIllustrative = src.dataKind === 'illustrative_edge_case';

            return (
              <article
                key={src.id}
                className={`rh-source-card ${isIllustrative ? 'rh-card--warning' : 'rh-card--official'}`}
              >
                <div className="rh-card-header">
                  <span className={`rh-badge ${isIllustrative ? 'rh-badge--warn' : 'rh-badge--official'}`}>
                    {isIllustrative ? 'Illustrative Edge Case' : 'Official Reference'}
                  </span>
                  <span className={`rh-badge ${fMeta.className}`}>{fMeta.label}</span>
                </div>
                <h3>{src.title}</h3>
                <p className="rh-meta-text">{src.authority}</p>
                <p>{src.notes}</p>
                <p className="rh-meta-text">
                  Effective: {src.effectiveDate || 'Not listed'} · Last verified:{' '}
                  {src.lastVerifiedDate || 'Missing'}
                  {freshness.ageDays !== null ? ` (${freshness.ageDays}d ago)` : ''}
                </p>
                {freshness.warnings.length > 0 && (
                  <ul className="rh-warn-list">
                    {freshness.warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                )}
                {shareUrl ? (
                  <a
                    href={shareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rh-ext-link"
                  >
                    Open official source (external HTTPS) ↗
                  </a>
                ) : (
                  <span className="rh-meta-text">No verified HTTPS link available — verify offline / gazette.</span>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function CorrectionAndGlossaryPanel({ stateId, lang }) {
  const [gapType, setGapType] = useState('outdated_source');
  const [officialUrl, setOfficialUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [draftResult, setDraftResult] = useState(null);
  const [query, setQuery] = useState('');

  const filteredTerms = searchGlossary(GLOSSARY_TERMS, query);

  const handleGenerate = (event) => {
    event.preventDefault();
    const res = buildCorrectionDraftText({ stateId, gapType, officialUrl, summary });
    setDraftResult(res);
  };

  return (
    <div className="rh-panel-stack">
      <section className="rh-card">
        <h2>Report a Source Gap or Outdated Rule (Sanitized Draft)</h2>
        <p className="rh-muted">
          Generates a privacy-safe Markdown draft for maintainers. Do not paste personal names, addresses, or case numbers.
        </p>
        <form className="rh-form-grid" onSubmit={handleGenerate}>
          <div>
            <label htmlFor="rh-gap-type">Gap type</label>
            <select id="rh-gap-type" value={gapType} onChange={(e) => setGapType(e.target.value)}>
              <option value="outdated_source">Outdated / broken official URL</option>
              <option value="missing_state_rule">Missing State/UT tenancy rule</option>
              <option value="conflicting_notice">Conflicting municipal/state notice</option>
            </select>
          </div>
          <div>
            <label htmlFor="rh-gap-url">Official HTTPS URL (optional)</label>
            <input
              id="rh-gap-url"
              type="url"
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
              placeholder="https://example.gov.in/..."
            />
          </div>
          <div className="rh-span-2">
            <label htmlFor="rh-gap-summary">Summary (10–600 characters)</label>
            <textarea
              id="rh-gap-summary"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe the statutory update or broken portal link without personal details..."
            />
          </div>
          <div className="rh-span-2">
            <button type="submit" className="rh-btn rh-btn--secondary">
              Generate sanitized correction draft
            </button>
          </div>
        </form>

        {draftResult && !draftResult.ok && (
          <ul className="rh-error-msg" role="alert">
            {draftResult.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        )}
        {draftResult && draftResult.ok && (
          <pre className="rh-code-block" aria-label="Sanitized correction draft">
            {draftResult.markdown}
          </pre>
        )}
      </section>

      <section className="rh-card">
        <div className="rh-card-header">
          <h2>Rental Housing Glossary ({filteredTerms.length})</h2>
          <div>
            <label htmlFor="rh-glossary-search" className="sr-only">Search glossary</label>
            <input
              id="rh-glossary-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search terms (e.g., MTA, DLSA, deposit)..."
            />
          </div>
        </div>
        {filteredTerms.length === 0 ? (
          <EmptyState title="No matching glossary terms" message="Try another keyword such as Rent Authority, e-Jagriti, or deposit." compact />
        ) : (
          <dl className="rh-glossary-list">
            {filteredTerms.map((item) => (
              <div key={item.id} className="rh-glossary-item">
                <dt>
                  {lang === 'hi' ? item.hindi : item.term}{' '}
                  <span className="rh-meta-text">({lang === 'hi' ? item.term : item.hindi})</span>
                </dt>
                <dd>{item.definition}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </div>
  );
}
