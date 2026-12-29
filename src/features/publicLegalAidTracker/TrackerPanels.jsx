/**
 * @file TrackerPanels.jsx
 * @description Modular accessible tab panels for the Public Legal Aid
 * Eligibility, Lawyer Assignment and Follow-Up Tracker (#6946).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CORRECTION_ISSUE_TYPES,
  ESCALATION_LADDER,
  GLOSSARY_TERMS,
  GUIDE_META,
  PROCESS_STAGES,
  TIER_OPTIONS,
  TRACKER_MILESTONES,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildTrackerSummary,
  filterSources,
} from './engine.js';
import { safeHttpUrl } from './privacy.js';
import { ALLOWED_FRESHNESS_STATES } from './schema.js';

export function Badge({ state = 'incomplete', label = '' }) {
  return (
    <span className={`pla-badge pla-badge--${state}`}>
      {label || `[${state.toUpperCase()}]`}
    </span>
  );
}

export function ProvenanceBox({ route }) {
  const src = route?.primarySource;
  if (!src) return null;
  const href = safeHttpUrl(src.sourceUrl);

  return (
    <section
      className="pla-card pla-provenance"
      aria-label="Point-of-use provenance"
    >
      <div className="pla-provenance__head">
        <h3>Point-of-Use Provenance</h3>
        <Badge state={src.effectiveState} label={src.badge} />
      </div>
      <dl className="pla-meta-grid">
        <div>
          <dt>Authority</dt>
          <dd>{src.authority}</dd>
        </div>
        <div>
          <dt>Geography</dt>
          <dd>{src.geography}</dd>
        </div>
        <div>
          <dt>Last Verified</dt>
          <dd>
            {src.lastVerifiedAt}
            {src.staleAutoFlagged ? ' (auto-flagged >180 days)' : ''}
          </dd>
        </div>
        <div>
          <dt>Rule Version</dt>
          <dd>{src.ruleVersion}</dd>
        </div>
        <div>
          <dt>Data Kind</dt>
          <dd>{src.dataKindLabel}</dd>
        </div>
        <div>
          <dt>Official Source URL</dt>
          <dd>
            {href ? (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {href}
              </a>
            ) : (
              <span>Unavailable</span>
            )}
          </dd>
        </div>
      </dl>
      {src.note && <p className="pla-muted">{src.note}</p>}
    </section>
  );
}

export function DocumentPrepPanel({
  docs = [],
  checkedDocIds = [],
  onToggleDoc,
  notes = '',
  onChangeNotes,
  privacyFlag = null,
}) {
  const checkedSet = useMemo(() => new Set(checkedDocIds), [checkedDocIds]);
  const mandatoryCount = docs.filter((d) => d.mandatory).length;
  const mandatoryDone = docs.filter((d) => d.mandatory && checkedSet.has(d.id)).length;
  const totalDone = docs.filter((d) => checkedSet.has(d.id)).length;
  const pct = docs.length ? Math.round((totalDone / docs.length) * 100) : 0;

  return (
    <div className="pla-stack">
      <div className="pla-card">
        <h3>Tailored Document Preparation Checklist</h3>
        <p className="pla-muted">
          Based on your selected Section 12 basis and matter type. Do <strong>not</strong> upload
          files or enter Aadhaar, PAN, UDID, phone, email, or live case numbers in this tool.
        </p>
        <div className="pla-progress-wrap" aria-live="polite">
          <div className="pla-progress-label">
            <span>
              Prepared: {totalDone} / {docs.length} items ({mandatoryDone} / {mandatoryCount} mandatory)
            </span>
            <span>{pct}%</span>
          </div>
          <div
            className="pla-progress-bar"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Document checklist progress"
          >
            <span style={{ width: `${pct}%` }} />
          </div>
        </div>
        <ul className="pla-checklist">
          {docs.map((doc) => {
            const checked = checkedSet.has(doc.id);
            return (
              <li key={doc.id} className="pla-check-item">
                <label className="pla-check-label">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleDoc(doc.id)}
                  />
                  <span>
                    <strong>{doc.label}</strong>{' '}
                    <span className={`pla-pill ${doc.mandatory ? 'pla-pill--req' : ''}`}>
                      {doc.mandatory ? 'Mandatory' : 'Optional'}
                    </span>
                    {doc.note && <span className="pla-check-note">{doc.note}</span>}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="pla-card">
        <label htmlFor="pla-notes" className="pla-field-label">
          Personal preparation notes (non-sensitive only — no file uploads)
        </label>
        <textarea
          id="pla-notes"
          className="pla-textarea"
          rows={3}
          value={notes}
          onChange={(e) => onChangeNotes(e.target.value)}
          placeholder="Example: Bring two photocopy sets to the DLSA Front Office on Monday morning."
        />
        {privacyFlag?.hasSensitive && privacyFlag.flaggedFields.includes('notes') && (
          <p className="pla-alert pla-alert--warning" role="alert">
            Possible sensitive information detected ({privacyFlag.categories.join(', ')}). Values
            are never echoed and will be automatically redacted before saving or exporting.
          </p>
        )}
      </div>
    </div>
  );
}

export function AssignmentTrackerPanel({
  checkedMilestoneIds = [],
  onToggleMilestone,
  submissionDate = '',
  onChangeSubmissionDate,
  followUpNote = '',
  onChangeFollowUpNote,
  privacyFlag = null,
}) {
  const checkedSet = useMemo(() => new Set(checkedMilestoneIds), [checkedMilestoneIds]);
  const summary = useMemo(
    () => buildTrackerSummary({ checkedMilestoneIds, submissionDate }),
    [checkedMilestoneIds, submissionDate]
  );

  return (
    <div className="pla-stack">
      <div className="pla-card">
        <h3>Local Lawyer Assignment &amp; Follow-Up Tracker</h3>
        <p className="pla-muted">
          Strictly local to your browser — <strong>not connected to LSAMS or any court system</strong>.
          Do not enter live CNR numbers, FIR numbers, party names, or advocate phone numbers.
        </p>

        <div className="pla-tracker-meta">
          <div>
            <label htmlFor="pla-submission-date" className="pla-field-label">
              Optional non-sensitive submission date (YYYY-MM-DD)
            </label>
            <input
              id="pla-submission-date"
              type="date"
              className="pla-input"
              value={submissionDate}
              onChange={(e) => onChangeSubmissionDate(e.target.value)}
            />
          </div>
          <div className="pla-summary-stat" aria-live="polite">
            <span className="pla-muted">Milestones logged</span>
            <strong>
              {summary.completedCount} / {summary.totalCount} ({summary.progressPercent}%)
            </strong>
            {summary.daysSinceSubmission !== null && (
              <span className="pla-muted">
                {summary.daysSinceSubmission} day(s) since entered date
              </span>
            )}
          </div>
        </div>

        <p className="pla-muted pla-small">{summary.slaDisclaimer}</p>

        <div className="pla-progress-bar" role="progressbar" aria-valuenow={summary.progressPercent} aria-valuemin={0} aria-valuemax={100} aria-label="Assignment milestone progress">
          <span style={{ width: `${summary.progressPercent}%` }} />
        </div>

        <ul className="pla-checklist">
          {TRACKER_MILESTONES.map((ms) => (
            <li key={ms.id} className="pla-check-item">
              <label className="pla-check-label">
                <input
                  type="checkbox"
                  checked={checkedSet.has(ms.id)}
                  onChange={() => onToggleMilestone(ms.id)}
                />
                <span>
                  <strong>{ms.label}</strong>
                  <span className="pla-check-note">
                    <strong>Controlled by:</strong> {ms.authority}
                  </span>
                  <span className="pla-check-note">{ms.meaning}</span>
                  <span className="pla-check-note">
                    <strong>If delayed:</strong> {ms.ifDelayed}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>

        {summary.nextMilestone && (
          <div className="pla-callout" role="status" aria-live="polite">
            <strong>Next unlogged step:</strong> {summary.nextMilestone.label}
          </div>
        )}
      </div>

      <div className="pla-card">
        <h3>Requesting a Follow-Up or Panel Lawyer Change</h3>
        <p className="pla-muted">
          If an assigned lawyer does not respond, misses hearings without explanation, or has a
          conflict of interest, you may submit a concise factual written request directly to the{' '}
          <strong>Member Secretary of the DLSA / SLSA</strong> asking for status confirmation or
          re-allotment. Keep a stamped copy of your written request.
        </p>
        <label htmlFor="pla-followup-note" className="pla-field-label">
          Local follow-up reminder (non-sensitive only)
        </label>
        <textarea
          id="pla-followup-note"
          className="pla-textarea"
          rows={3}
          value={followUpNote}
          onChange={(e) => onChangeFollowUpNote(e.target.value)}
          placeholder="Example: Follow up at Front Office window if no acknowledgement update after visiting."
        />
        {privacyFlag?.hasSensitive && privacyFlag.flaggedFields.includes('followUpNote') && (
          <p className="pla-alert pla-alert--warning" role="alert">
            Possible sensitive information detected ({privacyFlag.categories.join(', ')}). Values
            are never echoed and will be automatically redacted before saving or exporting.
          </p>
        )}
      </div>
    </div>
  );
}

export function StagesPanel() {
  return (
    <div className="pla-card">
      <h3>Process Stages &amp; Official Status Explanations</h3>
      <p className="pla-muted">
        End-to-end overview of how public legal aid applications typically move across authorities.
        Civic Help Setu never approves applications, assigns counsel, or reads live case statuses.
      </p>
      <ol className="pla-stage-list">
        {PROCESS_STAGES.map((stage) => (
          <li key={stage.step} className="pla-stage-item">
            <div className="pla-stage-num" aria-hidden="true">
              {stage.step}
            </div>
            <div>
              <h4>{stage.title}</h4>
              <p>{stage.description}</p>
              <p className="pla-small pla-muted">
                <strong>Authority / Owner:</strong> {stage.owner} &middot;{' '}
                <strong>Typical status terms:</strong> {stage.statusTerms}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function EscalationPanel() {
  return (
    <div className="pla-stack">
      <div className="pla-alert pla-alert--danger" role="note">
        <strong>Non-Emergency Notice:</strong> {GUIDE_META.helplineNote}
      </div>
      <div className="pla-card">
        <h3>Safe Official Escalation Ladder</h3>
        <p className="pla-muted">
          Use factual, concise written representations and keep copies of official receipts. Never
          share sensitive originals by post unless formally requested by the competent authority.
        </p>
        <div className="pla-escalation-grid">
          {ESCALATION_LADDER.map((step) => {
            const href = safeHttpUrl(step.officialUrl);
            return (
              <article key={step.level} className="pla-escalation-item">
                <h4>{step.level}</h4>
                <p>
                  <strong>{step.authority}</strong>
                </p>
                <p>{step.whenToUse}</p>
                <p className="pla-muted pla-small">{step.note}</p>
                {href && (
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    Open official reference
                  </a>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function SourcesPanel() {
  const [tierFilter, setTierFilter] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');

  const records = useMemo(
    () => filterSources({ tier: tierFilter, freshness: freshnessFilter }),
    [tierFilter, freshnessFilter]
  );

  const resetFilters = () => {
    setTierFilter('all');
    setFreshnessFilter('all');
  };

  return (
    <div className="pla-card">
      <h3>Official Sources &amp; Freshness Registry</h3>
      <p className="pla-muted">
        Every source is checked against reference date <strong>{GUIDE_META.referenceDate}</strong>.
        Records older than <strong>{GUIDE_META.staleThresholdDays} days</strong> are automatically
        flagged <code>[OUTDATED]</code>.
      </p>

      <div className="pla-filter-row">
        <div>
          <label htmlFor="pla-source-tier" className="pla-field-label">
            Filter by Tier
          </label>
          <select
            id="pla-source-tier"
            className="pla-select"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
          >
            <option value="all">All tiers</option>
            {TIER_OPTIONS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.shortLabel}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="pla-source-freshness" className="pla-field-label">
            Filter by Freshness
          </label>
          <select
            id="pla-source-freshness"
            className="pla-select"
            value={freshnessFilter}
            onChange={(e) => setFreshnessFilter(e.target.value)}
          >
            <option value="all">All states</option>
            {ALLOWED_FRESHNESS_STATES.map((state) => (
              <option key={state} value={state}>
                {state}
              </option>
            ))}
          </select>
        </div>
      </div>

      {records.length === 0 ? (
        <EmptyState
          title="No matching source records"
          message="No official sources matched the current tier and freshness filters."
          actionLabel="Reset filters"
          onAction={resetFilters}
          compact
        />
      ) : (
        <div className="pla-source-list">
          {records.map((src) => {
            const href = safeHttpUrl(src.sourceUrl);
            return (
              <article key={src.id} className="pla-source-item">
                <div className="pla-source-item__head">
                  <h4>{src.title}</h4>
                  <Badge state={src.effectiveState} label={src.badge} />
                </div>
                <p className="pla-small">
                  <strong>Authority:</strong> {src.authority} &middot;{' '}
                  <strong>Geography:</strong> {src.geography} &middot;{' '}
                  <strong>Rule Version:</strong> {src.ruleVersion} &middot;{' '}
                  <strong>Verified:</strong> {src.lastVerifiedAt} &middot;{' '}
                  <strong>Kind:</strong> {src.dataKindLabel}
                </p>
                <p className="pla-muted pla-small">{src.note}</p>
                {href && (
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    {href}
                  </a>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function CorrectionReportPanel({ onDownload }) {
  const [issueType, setIssueType] = useState(CORRECTION_ISSUE_TYPES[0].id);
  const [geography, setGeography] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = (event) => {
    event.preventDefault();
    const built = buildCorrectionReportDraft({
      issueType,
      geography,
      sourceUrl,
      summary,
    });
    setResult(built);
  };

  return (
    <div className="pla-card">
      <h3>Report a Source Correction (Local Draft Only)</h3>
      <p className="pla-muted">
        Generates a <strong>local, unsent JSON draft</strong> for updating{' '}
        <code>src/features/publicLegalAidTracker/catalog.js</code> via a GitHub issue or pull
        request. Sensitive identifiers are blocked and never echoed back.
      </p>

      <form className="pla-form" onSubmit={handleSubmit} noValidate>
        <div className="pla-form-grid">
          <div>
            <label htmlFor="pla-corr-type" className="pla-field-label">
              Issue Type
            </label>
            <select
              id="pla-corr-type"
              className="pla-select"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              {CORRECTION_ISSUE_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="pla-corr-geo" className="pla-field-label">
              Affected State / UT / District / Local Body
            </label>
            <input
              id="pla-corr-geo"
              type="text"
              className="pla-input"
              value={geography}
              onChange={(e) => setGeography(e.target.value)}
              placeholder="e.g., Maharashtra — District DLSA"
            />
          </div>
        </div>

        <div>
          <label htmlFor="pla-corr-url" className="pla-field-label">
            Official Reference URL (optional, HTTPS .gov.in / .nic.in only)
          </label>
          <input
            id="pla-corr-url"
            type="url"
            className="pla-input"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://nalsa.gov.in/directory/"
          />
        </div>

        <div>
          <label htmlFor="pla-corr-summary" className="pla-field-label">
            Summary of correction needed (at least 15 characters, no personal data)
          </label>
          <textarea
            id="pla-corr-summary"
            className="pla-textarea"
            rows={4}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe which authority link, rule version, or procedure description needs verification."
          />
        </div>

        <button type="submit" className="pla-btn pla-btn--primary">
          Generate Local Draft
        </button>
      </form>

      {result && !result.ok && (
        <div className="pla-alert pla-alert--warning" role="alert">
          <strong>Please fix these issues:</strong>
          <ul>
            {result.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {result && result.ok && (
        <div className="pla-callout" role="status" aria-live="polite">
          <p>
            <strong>Local correction draft ready (not transmitted).</strong>
          </p>
          <pre className="pla-pre">{JSON.stringify(result.draft, null, 2)}</pre>
          <button
            type="button"
            className="pla-btn"
            onClick={() =>
              onDownload(
                'legal-aid-source-correction.json',
                JSON.stringify(result.draft, null, 2),
                'application/json'
              )
            }
          >
            Download Correction Draft (.json)
          </button>
        </div>
      )}
    </div>
  );
}

export function GlossaryPanel() {
  return (
    <div className="pla-card">
      <h3>Plain-Language Legal Aid Glossary</h3>
      <dl className="pla-glossary">
        {GLOSSARY_TERMS.map((entry) => (
          <div key={entry.term} className="pla-glossary-item">
            <dt>{entry.term}</dt>
            <dd>{entry.definition}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
