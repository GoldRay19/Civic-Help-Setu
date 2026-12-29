/**
 * @file CitizenPanels.jsx
 * @description Accessible citizen-facing panels for the University Examination Result
 * Revaluation and Grievance Workflow (#7301).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import { GLOSSARY_TERMS, JURISDICTIONS } from './catalog.js';
import { buildJsonExport, buildRedactedDraft, filterSources } from './engine.js';
import { redactExamText } from './privacy.js';
import {
  DATA_STATUSES,
  FOLLOW_UP_OUTCOMES,
  GAP_REPORT_CATEGORIES,
  validateFollowUpEntry,
} from './schema.js';
import { STATUS_DISPLAY } from './translations.js';

export function StatusBadge({ status }) {
  const info = STATUS_DISPLAY[status] || STATUS_DISPLAY.missing;
  return (
    <span className={`ueg-badge ueg-badge--${status}`}>
      <span aria-hidden="true">{info.symbol}</span>
      <span>{info.label}</span>
    </span>
  );
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function WorkflowChecklistPanel({ plan, checkedDocs, onToggleDoc }) {
  const requiredCount = plan.checklist.filter((item) => item.required).length;
  const completedCount = plan.checklist.filter((item) => Boolean(checkedDocs[item.id])).length;

  return (
    <div>
      <section className="ueg-card" aria-labelledby="ueg-plan-heading">
        <div className="ueg-source-head">
          <h2 id="ueg-plan-heading">{plan.track.label}</h2>
          <span className="ueg-badge ueg-badge--unavailable">
            Rule v{plan.ruleVersion} · Ref {plan.referenceDate}
          </span>
        </div>
        <p className="ueg-muted">{plan.track.summary}</p>
        <div className="ueg-alert ueg-alert--warning" role="note">
          <strong>Key caveat:</strong> {plan.track.typicalRuleWarning}
        </div>
        <div className="ueg-meta-row">
          <span>
            <strong>Jurisdiction:</strong> {plan.jurisdiction.label} ({plan.jurisdiction.level})
          </span>
          <span>
            <strong>Competent authority:</strong> {plan.jurisdiction.competentAuthority}
          </span>
        </div>
      </section>

      <section className="ueg-card" aria-labelledby="ueg-cal-heading">
        <h3 id="ueg-cal-heading">Institution calendar, fee source &amp; script access rules</h3>
        <dl className="ueg-list">
          <div>
            <dt>
              <strong>Calendar / Deadline policy</strong>
            </dt>
            <dd className="ueg-muted">{plan.calendarSummary.calendarNote}</dd>
          </div>
          <div>
            <dt>
              <strong>Fee source disclosure</strong>
            </dt>
            <dd className="ueg-muted">{plan.calendarSummary.feeSourceNote}</dd>
          </div>
          <div>
            <dt>
              <strong>Answer-script access policy</strong>
            </dt>
            <dd className="ueg-muted">{plan.calendarSummary.scriptAccessPolicy}</dd>
          </div>
          <div>
            <dt>
              <strong>Affiliation boundary</strong>
            </dt>
            <dd className="ueg-muted">{plan.calendarSummary.affiliatedNote}</dd>
          </div>
        </dl>
      </section>

      {plan.warnings.length > 0 && (
        <section className="ueg-card" aria-labelledby="ueg-warnings-heading">
          <h3 id="ueg-warnings-heading">Routing alerts &amp; transparency disclosures</h3>
          {plan.warnings.map((warning, idx) => (
            <div
              key={`${warning.code}-${idx}`}
              className={`ueg-alert ueg-alert--${warning.severity}`}
              role="note"
            >
              <strong>{warning.title}:</strong> {warning.detail}
            </div>
          ))}
        </section>
      )}

      <section className="ueg-card" aria-labelledby="ueg-checklist-heading">
        <div className="ueg-source-head">
          <h3 id="ueg-checklist-heading">Document &amp; evidence checklist</h3>
          <span className="ueg-muted" aria-live="polite">
            {completedCount} / {plan.checklist.length} checked ({requiredCount} required)
          </span>
        </div>
        <ul className="ueg-checklist">
          {plan.checklist.map((item) => {
            const id = `doc-check-${item.id}`;
            return (
              <li key={item.id} className="ueg-checklist-item">
                <input
                  id={id}
                  type="checkbox"
                  checked={Boolean(checkedDocs[item.id])}
                  onChange={() => onToggleDoc(item.id)}
                />
                <label htmlFor={id}>
                  <span>{item.label}</span>{' '}
                  <small className="ueg-muted">
                    ({item.required ? 'Required' : 'If applicable'})
                  </small>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="ueg-card" aria-labelledby="ueg-steps-heading">
        <h3 id="ueg-steps-heading">Recommended follow-up steps</h3>
        <ol className="ueg-steps">
          {plan.orderedSteps.map((step, index) => (
            <li key={`${index}-${step.slice(0, 18)}`}>{step}</li>
          ))}
        </ol>
      </section>

      <section className="ueg-card" aria-labelledby="ueg-linked-sources">
        <h3 id="ueg-linked-sources">Linked official sources &amp; provenance</h3>
        <div className="ueg-source-list">
          {plan.linkedSources.map((src) => (
            <article key={src.id} className="ueg-source-item">
              <div className="ueg-source-head">
                <strong>{src.title}</strong>
                <StatusBadge status={src.effectiveStatus} />
              </div>
              <div className="ueg-meta-row">
                <span>Jurisdiction: {src.jurisdiction}</span>
                <span>Authority: {src.authority}</span>
                <span>Last verified: {src.lastVerifiedDate || 'Not recorded'}</span>
                {src.expiresOn && <span>Expires: {src.expiresOn}</span>}
              </div>
              <p className="ueg-muted">{src.transparencyNote}</p>
              {src.safeUrl ? (
                <a
                  href={src.safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ueg-btn"
                >
                  Open official HTTPS portal ↗
                </a>
              ) : (
                <p className="ueg-muted">
                  <em>No verified HTTPS link stored for this record.</em>
                </p>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function DraftAndLogPanel({
  plan,
  state,
  onAddFollowUp,
  onRemoveFollowUp,
  onNotify,
}) {
  const [notes, setNotes] = useState('');
  const [entryDate, setEntryDate] = useState('2026-12-29');
  const [channel, setChannel] = useState('');
  const [outcome, setOutcome] = useState('planned');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState({});

  const draftText = useMemo(
    () => buildRedactedDraft(plan, notes, state.followUpLog),
    [plan, notes, state.followUpLog],
  );

  function handleAddEntry(event) {
    event.preventDefault();
    const candidate = { date: entryDate, channel, outcome, summary };
    const result = validateFollowUpEntry(candidate);
    if (!result.valid) {
      setErrors(result.errors);
      onNotify('Please fix the highlighted follow-up log fields.');
      return;
    }
    setErrors({});
    onAddFollowUp({
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: entryDate.trim(),
      channel: redactExamText(channel, { max: 80, multiline: false }),
      outcome,
      summary: redactExamText(summary, { max: 500, multiline: true }),
      createdAt: new Date().toISOString(),
    });
    setChannel('');
    setSummary('');
    onNotify('Redacted follow-up entry saved locally.');
  }

  return (
    <div>
      <section className="ueg-card" aria-labelledby="ueg-draft-heading">
        <h2 id="ueg-draft-heading">Redacted preparation draft &amp; exports</h2>
        <p className="ueg-muted">
          Write non-sensitive notes below (sensitive IDs, OTPs, roll/seat/PRN numbers, bank details,
          and UTRs are redacted automatically before preview or export).
        </p>
        <div className="ueg-field">
          <label htmlFor="ueg-notes">Personal preparation notes (optional)</label>
          <textarea
            id="ueg-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Example: Applied for scanned copy after semester result declaration; awaiting college forwarding stamp."
          />
        </div>
        <div className="ueg-actions ueg-no-print">
          <button
            type="button"
            className="ueg-btn ueg-btn--primary"
            onClick={() => {
              triggerDownload(
                'university-revaluation-draft.txt',
                draftText,
                'text/plain;charset=utf-8',
              );
              onNotify('Redacted text draft downloaded.');
            }}
          >
            Download redacted draft (.txt)
          </button>
          <button
            type="button"
            className="ueg-btn"
            onClick={() => {
              triggerDownload(
                'university-revaluation-snapshot.json',
                buildJsonExport(plan, state),
                'application/json;charset=utf-8',
              );
              onNotify('Redacted JSON snapshot downloaded.');
            }}
          >
            Export JSON snapshot
          </button>
          <button
            type="button"
            className="ueg-btn"
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
          >
            Print checklist
          </button>
        </div>
        <h3>Redacted preview</h3>
        <pre className="ueg-pre" aria-label="Redacted preparation summary preview">
          {draftText}
        </pre>
      </section>

      <section className="ueg-card" aria-labelledby="ueg-log-heading">
        <h3 id="ueg-log-heading">Local follow-up timeline log</h3>
        <form onSubmit={handleAddEntry} noValidate>
          <div className="ueg-form-grid">
            <div className="ueg-field">
              <label htmlFor="ueg-log-date">Date (YYYY-MM-DD)</label>
              <input
                id="ueg-log-date"
                type="text"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                aria-invalid={Boolean(errors.date)}
                aria-describedby={errors.date ? 'ueg-log-date-err' : undefined}
              />
              {errors.date && (
                <p id="ueg-log-date-err" className="ueg-field-error" role="alert">
                  {errors.date}
                </p>
              )}
            </div>
            <div className="ueg-field">
              <label htmlFor="ueg-log-channel">Office / portal name</label>
              <input
                id="ueg-log-channel"
                type="text"
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                placeholder="e.g., College Exam Cell / COE Portal"
                aria-invalid={Boolean(errors.channel)}
                aria-describedby={errors.channel ? 'ueg-log-channel-err' : undefined}
              />
              {errors.channel && (
                <p id="ueg-log-channel-err" className="ueg-field-error" role="alert">
                  {errors.channel}
                </p>
              )}
            </div>
            <div className="ueg-field">
              <label htmlFor="ueg-log-outcome">Stage</label>
              <select
                id="ueg-log-outcome"
                value={outcome}
                onChange={(e) => setOutcome(e.target.value)}
              >
                {FOLLOW_UP_OUTCOMES.map((item) => (
                  <option key={item} value={item}>
                    {item.replaceAll('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div className="ueg-field">
              <label htmlFor="ueg-log-summary">Non-personal status note</label>
              <input
                id="ueg-log-summary"
                type="text"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Brief factual update without IDs or passwords"
                aria-invalid={Boolean(errors.summary)}
                aria-describedby={errors.summary ? 'ueg-log-summary-err' : undefined}
              />
              {errors.summary && (
                <p id="ueg-log-summary-err" className="ueg-field-error" role="alert">
                  {errors.summary}
                </p>
              )}
            </div>
          </div>
          <div className="ueg-actions">
            <button type="submit" className="ueg-btn ueg-btn--primary">
              Add follow-up entry
            </button>
          </div>
        </form>

        <div style={{ marginTop: '1rem' }}>
          {state.followUpLog.length === 0 ? (
            <EmptyState
              compact
              title="No follow-up entries yet"
              message="Track dates of notices, submissions, and reminders locally on this device."
            />
          ) : (
            <ul className="ueg-list">
              {state.followUpLog.map((item) => (
                <li key={item.id} className="ueg-source-item">
                  <div className="ueg-source-head">
                    <strong>
                      {item.date} — {item.channel}
                    </strong>
                    <span className="ueg-badge ueg-badge--unavailable">
                      {item.outcome.replaceAll('_', ' ')}
                    </span>
                  </div>
                  <p className="ueg-muted">{item.summary}</p>
                  <button
                    type="button"
                    className="ueg-btn ueg-btn--danger"
                    onClick={() => onRemoveFollowUp(item.id)}
                  >
                    Remove entry
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

export function EscalationLadderPanel({ escalation }) {
  return (
    <section className="ueg-card" aria-labelledby="ueg-esc-heading">
      <h2 id="ueg-esc-heading">University grievance escalation ladder</h2>
      <p className="ueg-muted">
        Always follow institutional channels in sequence where required, and keep dated receipts at
        every stage. No outcome or timeline guarantee is implied.
      </p>
      <ol className="ueg-list">
        {escalation.map((step) => (
          <li key={step.level} className="ueg-source-item">
            <div className="ueg-source-head">
              <strong>
                Level {step.level}: {step.authority}
              </strong>
              {step.linkedSource && <StatusBadge status={step.linkedSource.effectiveStatus} />}
            </div>
            <p className="ueg-muted">{step.whenToApproach}</p>
            <p className="ueg-muted">
              <strong>Preparation:</strong> {step.prepNote}
            </p>
            {step.linkedSource?.safeUrl && (
              <a
                href={step.linkedSource.safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ueg-btn"
              >
                Open {step.linkedSource.title} ↗
              </a>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function SourceDirectoryPanel({ sources }) {
  const [query, setQuery] = useState('');
  const [jurisdiction, setJurisdiction] = useState('ALL');
  const [status, setStatus] = useState('ALL');

  const filtered = useMemo(
    () => filterSources(sources, { query, jurisdiction, status }),
    [sources, query, jurisdiction, status],
  );

  return (
    <section className="ueg-card" aria-labelledby="ueg-dir-heading">
      <h2 id="ueg-dir-heading">Institution calendars, fee sources &amp; verification directory</h2>
      <p className="ueg-muted">
        Every record lists jurisdiction, authority, cycle scope, last-verified date, and transparent
        freshness status. Stale (&gt;180 days), missing, conflicting, expired, and unavailable items
        are never hidden.
      </p>
      <div className="ueg-form-grid ueg-form-grid--three" style={{ marginBottom: '1rem' }}>
        <div className="ueg-field">
          <label htmlFor="ueg-src-search">Search portals or rules</label>
          <input
            id="ueg-src-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., DU, photocopy, IGNOU, expired"
          />
        </div>
        <div className="ueg-field">
          <label htmlFor="ueg-src-jur">Filter by jurisdiction</label>
          <select
            id="ueg-src-jur"
            value={jurisdiction}
            onChange={(e) => setJurisdiction(e.target.value)}
          >
            <option value="ALL">All universities / jurisdictions</option>
            {JURISDICTIONS.map((j) => (
              <option key={j.id} value={j.id}>
                {j.label}
              </option>
            ))}
          </select>
        </div>
        <div className="ueg-field">
          <label htmlFor="ueg-src-status">Filter by status</label>
          <select
            id="ueg-src-status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="ALL">All statuses</option>
            {DATA_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_DISPLAY[s]?.label || s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          compact
          title="No matching source records"
          message="Try clearing your search or changing the jurisdiction or status filter."
          actionLabel="Reset filters"
          onAction={() => {
            setQuery('');
            setJurisdiction('ALL');
            setStatus('ALL');
          }}
        />
      ) : (
        <div className="ueg-source-list">
          {filtered.map((src) => (
            <article key={src.id} className="ueg-source-item">
              <div className="ueg-source-head">
                <strong>{src.title}</strong>
                <StatusBadge status={src.effectiveStatus} />
              </div>
              <div className="ueg-meta-row">
                <span>Jurisdiction: {src.jurisdiction}</span>
                <span>Authority: {src.authority}</span>
                <span>Cycle: {src.cycleLabel}</span>
                <span>Last verified: {src.lastVerifiedDate || 'Not recorded'}</span>
                {src.expiresOn && <span>Expires: {src.expiresOn}</span>}
                {src.overriddenLocally && <span>Local admin override active</span>}
              </div>
              <p className="ueg-muted">
                <strong>Fees:</strong> {src.feePolicyNote}
              </p>
              <p className="ueg-muted">
                <strong>Calendar / Deadlines:</strong> {src.deadlineNote}
              </p>
              <p className="ueg-muted">{src.transparencyNote}</p>
              {src.safeUrl ? (
                <a
                  href={src.safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ueg-btn"
                >
                  Open official HTTPS link ↗
                </a>
              ) : (
                <span className="ueg-muted">
                  <em>No verified HTTPS URL available</em>
                </span>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function GapReportPanel({ onSubmitReport }) {
  const [jurisdiction, setJurisdiction] = useState('OTHER');
  const [category, setCategory] = useState('calendar_update');
  const [note, setNote] = useState('');
  const [suggestedUrl, setSuggestedUrl] = useState('');
  const [errors, setErrors] = useState({});
  const [submittedMsg, setSubmittedMsg] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    const res = onSubmitReport({ jurisdiction, category, note, suggestedUrl });
    if (!res.ok) {
      setErrors(res.errors);
      setSubmittedMsg('');
      return;
    }
    setErrors({});
    setNote('');
    setSuggestedUrl('');
    setSubmittedMsg('Gap report queued locally for review in Local Admin Maintenance.');
  }

  return (
    <section className="ueg-card" aria-labelledby="ueg-report-heading">
      <h2 id="ueg-report-heading">Report an outdated calendar, fee source, or missing university</h2>
      <p className="ueg-muted">
        Reports stay strictly in your browser’s local review queue so maintainers can verify official
        HTTPS sources before updating the catalog via pull request. Do not include personal data.
      </p>
      {submittedMsg && (
        <div className="ueg-banner ueg-banner--success" role="status" aria-live="polite">
          {submittedMsg}
        </div>
      )}
      <form onSubmit={handleSubmit} noValidate>
        <div className="ueg-form-grid">
          <div className="ueg-field">
            <label htmlFor="ueg-rep-jur">University / jurisdiction</label>
            <select
              id="ueg-rep-jur"
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
            >
              {JURISDICTIONS.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.label}
                </option>
              ))}
            </select>
          </div>
          <div className="ueg-field">
            <label htmlFor="ueg-rep-cat">What needs updating?</label>
            <select
              id="ueg-rep-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {GAP_REPORT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="ueg-field" style={{ marginTop: '0.85rem' }}>
          <label htmlFor="ueg-rep-url">Official HTTPS URL (optional)</label>
          <input
            id="ueg-rep-url"
            type="url"
            value={suggestedUrl}
            onChange={(e) => setSuggestedUrl(e.target.value)}
            placeholder="https://university.ac.in/examination"
            aria-invalid={Boolean(errors.suggestedUrl)}
            aria-describedby={errors.suggestedUrl ? 'ueg-rep-url-err' : undefined}
          />
          {errors.suggestedUrl && (
            <p id="ueg-rep-url-err" className="ueg-field-error" role="alert">
              {errors.suggestedUrl}
            </p>
          )}
        </div>
        <div className="ueg-field" style={{ marginTop: '0.85rem' }}>
          <label htmlFor="ueg-rep-note">Describe the discrepancy (10–600 characters)</label>
          <textarea
            id="ueg-rep-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Example: New semester revaluation circular moved to a new HTTPS page; previous link is outdated."
            aria-invalid={Boolean(errors.note)}
            aria-describedby={errors.note ? 'ueg-rep-note-err' : undefined}
          />
          {errors.note && (
            <p id="ueg-rep-note-err" className="ueg-field-error" role="alert">
              {errors.note}
            </p>
          )}
        </div>
        <div className="ueg-actions">
          <button type="submit" className="ueg-btn ueg-btn--primary">
            Queue gap report locally
          </button>
        </div>
      </form>
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="ueg-card" aria-labelledby="ueg-gloss-heading">
      <h2 id="ueg-gloss-heading">Plain-language examination glossary</h2>
      <p className="ueg-muted">
        University terms vary across states and statutes — confirm exact definitions in your
        institution’s examination ordinance.
      </p>
      <dl className="ueg-source-list">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="ueg-source-item">
            <dt>
              <strong>{item.term}</strong>
            </dt>
            <dd className="ueg-muted" style={{ margin: '0.35rem 0 0' }}>
              {item.plain}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
