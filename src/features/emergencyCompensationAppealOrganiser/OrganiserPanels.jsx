/**
 * @file OrganiserPanels.jsx
 * @description Modular, accessible panels for the Emergency Compensation Appeal
 * and Delayed Relief Grievance Organiser (#8060).
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  GLOSSARY_TERMS,
  RELATED_CIVIC_HELP_TOOLS,
  SOURCE_HEALTH_META,
} from './catalog.js';
import {
  buildSummaryCsv,
  buildSummaryPayload,
  buildSummaryText,
  computeSourceHealth,
  evaluateDeadlineVariation,
  evaluateReferenceEntries,
  filterSources,
  getSourceById,
} from './engine.js';
import {
  getSafeOfficialHref,
  validateMaskedReferenceHint,
} from './privacy.js';

export function HealthBadge({ status = 'unavailable' }) {
  const meta = SOURCE_HEALTH_META[status] || SOURCE_HEALTH_META.unavailable;
  return (
    <span className={`ecao-badge ecao-badge--${status}`}>
      {meta.code}
    </span>
  );
}

export function SafeOfficialLink({ url, label }) {
  const safeHref = getSafeOfficialHref(url);
  if (!safeHref) {
    return (
      <span className="ecao-muted">
        [UNAVAILABLE] Official portal URL not verified
      </span>
    );
  }
  return (
    <a
      className="ecao-link"
      href={safeHref}
      target="_blank"
      rel="noopener noreferrer"
    >
      {label || safeHref}
      <span className="ecao-sr-only"> (opens official website in a new tab)</span>
    </a>
  );
}

export function SourceProvenanceMeta({ source, compact = false }) {
  if (!source) return null;
  return (
    <div className={`ecao-prov${compact ? ' ecao-prov--compact' : ''}`}>
      <div className="ecao-prov__top">
        <HealthBadge status={source.effectiveStatus} />
        <span className="ecao-prov__authority">{source.authority}</span>
      </div>
      <dl className="ecao-prov__grid">
        <div>
          <dt>Jurisdiction</dt>
          <dd>{source.jurisdiction}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{source.lastVerifiedAt || 'Unavailable'}</dd>
        </div>
        <div>
          <dt>Official URL</dt>
          <dd>
            <SafeOfficialLink url={source.url} label={source.url} />
          </dd>
        </div>
      </dl>
    </div>
  );
}

export function AppealPathwayPanel({
  pathway,
  deadlineInputs,
  onChangeDeadlineInput,
  referenceDate,
}) {
  const deadline = useMemo(
    () =>
      evaluateDeadlineVariation({
        schemeId: pathway.scheme.id,
        stateId: pathway.state.id,
        issueId: pathway.issue.id,
        ...deadlineInputs,
        referenceDate,
      }),
    [pathway.scheme.id, pathway.state.id, pathway.issue.id, deadlineInputs, referenceDate],
  );

  return (
    <section className="ecao-card" aria-labelledby="ecao-appeal-heading">
      <div className="ecao-card__header">
        <div>
          <h2 id="ecao-appeal-heading">Relevant Authority &amp; Published Appeal Process</h2>
          <p className="ecao-muted">
            Selected issue: <strong>{pathway.issue.label}</strong> · Channel:{' '}
            <strong>{pathway.isInsuranceChannel ? 'Crop Insurance' : 'Government Relief'}</strong>
          </p>
        </div>
        <span className="ecao-badge ecao-badge--neutral">
          No legal ruling / No payout promise
        </span>
      </div>

      <div className="ecao-callout ecao-callout--info">
        <p className="ecao-callout__title">Competent authority baseline</p>
        <p>{pathway.competentAuthority}</p>
        <p className="ecao-muted">{pathway.state.portalNote}</p>
      </div>

      <ol className="ecao-step-list">
        {pathway.appealSteps.map((step) => (
          <li
            key={step.tier}
            className={`ecao-step${step.highlightedForIssue ? ' ecao-step--highlight' : ''}`}
          >
            <div className="ecao-step__head">
              <span className="ecao-step__tier">Tier {step.tier}</span>
              <h3>{step.title}</h3>
              {step.highlightedForIssue && (
                <span className="ecao-badge ecao-badge--verified">[FOCUS STEP]</span>
              )}
            </div>
            <p>{step.action}</p>
            <p className="ecao-muted">
              <strong>When to escalate:</strong> {step.escalationTrigger}
            </p>
            <SourceProvenanceMeta source={step.source} compact />
          </li>
        ))}
      </ol>

      <section className="ecao-subcard" aria-labelledby="ecao-deadline-heading">
        <h3 id="ecao-deadline-heading">Deadline Variations &amp; Chronology Check</h3>
        <p>{deadline.deadlineSummary}</p>
        {pathway.deadlineProfile.publishedWindowNote && (
          <p className="ecao-muted">{pathway.deadlineProfile.publishedWindowNote}</p>
        )}

        {deadline.conflictingOptions.length > 0 && (
          <div className="ecao-conflict-grid" role="region" aria-label="Conflicting official guidance comparison">
            {deadline.conflictingOptions.map((opt) => (
              <article key={opt.label} className="ecao-conflict-card">
                <div className="ecao-conflict-card__head">
                  <HealthBadge status="conflicting" />
                  <h4>{opt.label}</h4>
                </div>
                <p>{opt.windowNote}</p>
                <SourceProvenanceMeta source={opt.source} compact />
              </article>
            ))}
          </div>
        )}

        <div className="ecao-form-grid">
          <div className="ecao-field">
            <label htmlFor="ecao-date-event">Disaster event date (optional)</label>
            <input
              id="ecao-date-event"
              type="text"
              inputMode="numeric"
              placeholder="YYYY-MM-DD"
              value={deadlineInputs.eventDate}
              onChange={(e) => onChangeDeadlineInput('eventDate', e.target.value)}
            />
          </div>
          <div className="ecao-field">
            <label htmlFor="ecao-date-app">Application date (optional)</label>
            <input
              id="ecao-date-app"
              type="text"
              inputMode="numeric"
              placeholder="YYYY-MM-DD"
              value={deadlineInputs.applicationDate}
              onChange={(e) => onChangeDeadlineInput('applicationDate', e.target.value)}
            />
          </div>
          <div className="ecao-field">
            <label htmlFor="ecao-date-decision">Notice / rejection date (optional)</label>
            <input
              id="ecao-date-decision"
              type="text"
              inputMode="numeric"
              placeholder="YYYY-MM-DD"
              value={deadlineInputs.decisionDate}
              onChange={(e) => onChangeDeadlineInput('decisionDate', e.target.value)}
            />
          </div>
          <div className="ecao-field">
            <label htmlFor="ecao-date-appeal">Appeal filed date (optional)</label>
            <input
              id="ecao-date-appeal"
              type="text"
              inputMode="numeric"
              placeholder="YYYY-MM-DD"
              value={deadlineInputs.appealFiledDate}
              onChange={(e) => onChangeDeadlineInput('appealFiledDate', e.target.value)}
            />
          </div>
          <div className="ecao-field">
            <label htmlFor="ecao-window-days">
              Window days stated on your official notice (optional)
            </label>
            <input
              id="ecao-window-days"
              type="text"
              inputMode="numeric"
              placeholder="e.g. 15 or 30 (from your circular)"
              value={deadlineInputs.statedWindowDays}
              onChange={(e) => onChangeDeadlineInput('statedWindowDays', e.target.value)}
            />
          </div>
        </div>

        {deadline.errors.length > 0 && (
          <div className="ecao-callout ecao-callout--danger" role="alert">
            <p className="ecao-callout__title">Date or chronology issue detected</p>
            <ul>
              {deadline.errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {deadline.indicativeUserWindowDate && (
          <div className="ecao-callout ecao-callout--warning" role="status" aria-live="polite">
            <p className="ecao-callout__title">
              Indicative date from your circular: {deadline.indicativeUserWindowDate}
            </p>
            <p>
              Origin: <code>user_supplied_order_window</code> · Remaining days vs. {referenceDate}:{' '}
              <strong>{deadline.remainingDaysFromUserWindow}</strong>. This is arithmetic only — not a legal determination.
            </p>
          </div>
        )}

        {deadline.notices.length > 0 && (
          <ul className="ecao-note-list">
            {deadline.notices.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="ecao-subcard" aria-labelledby="ecao-related-heading">
        <h3 id="ecao-related-heading">Related Civic Help Setu Guides</h3>
        <ul className="ecao-related-list">
          {RELATED_CIVIC_HELP_TOOLS.map((item) => (
            <li key={item.to}>
              <Link className="ecao-link" to={item.to}>
                {item.label}
              </Link>
              <span className="ecao-muted"> — {item.note}</span>
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}

export function EvidenceChecklistPanel({
  items,
  checkedIds,
  hasReference,
  onToggleItem,
  onResetChecklist,
}) {
  const checkedSet = new Set(checkedIds);
  const completedCount = items.filter((item) => checkedSet.has(item.id)).length;

  return (
    <section className="ecao-card" aria-labelledby="ecao-checklist-heading">
      <div className="ecao-card__header">
        <div>
          <h2 id="ecao-checklist-heading">Evidence &amp; Case-Packet Checklist</h2>
          <p className="ecao-muted">
            Keep originals and ID copies offline. Do not upload files or paste sensitive IDs here.
            {!hasReference && (
              <>
                {' '}
                <strong>Missing-reference recovery items are included below.</strong>
              </>
            )}
          </p>
        </div>
        <div className="ecao-progress" role="status" aria-live="polite">
          {completedCount} / {items.length} checked
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          compact
          title="No checklist items match this selection"
          message="Try changing the scheme or issue type to view tailored evidence items."
        />
      ) : (
        <ul className="ecao-checklist">
          {items.map((item) => {
            const inputId = `ecao-check-${item.id}`;
            const isChecked = checkedSet.has(item.id);
            return (
              <li key={item.id} className="ecao-checklist__item">
                <div className="ecao-checklist__row">
                  <input
                    id={inputId}
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleItem(item.id)}
                  />
                  <label htmlFor={inputId} className="ecao-checklist__label">
                    <span className="ecao-req-tag">[{item.requirement.toUpperCase()}]</span>{' '}
                    <strong>{item.label}</strong>
                    <span className="ecao-checklist__note">{item.note}</span>
                  </label>
                </div>
                <SourceProvenanceMeta source={item.source} compact />
              </li>
            );
          })}
        </ul>
      )}

      {completedCount > 0 && (
        <div className="ecao-actions">
          <button
            type="button"
            className="ecao-btn ecao-btn--secondary"
            onClick={onResetChecklist}
          >
            Uncheck all items
          </button>
        </div>
      )}
    </section>
  );
}

export function ReferenceTrackerPanel({
  references,
  onAddReference,
  onRemoveReference,
  referenceDate,
}) {
  const [maskedReference, setMaskedReference] = useState('');
  const [stageLabel, setStageLabel] = useState('Initial application submitted');
  const [authorityOffice, setAuthorityOffice] = useState('');
  const [filedDate, setFiledDate] = useState('');
  const [lastUpdateDate, setLastUpdateDate] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const [formNotice, setFormNotice] = useState('');

  const evaluated = useMemo(
    () => evaluateReferenceEntries(references, referenceDate),
    [references, referenceDate],
  );

  const handleAdd = (event) => {
    event.preventDefault();
    setFormError('');
    setFormNotice('');

    const hintCheck = validateMaskedReferenceHint(maskedReference);
    if (!hintCheck.ok) {
      setFormError(hintCheck.reason);
      return;
    }

    const newEntry = {
      id: `ref-${Date.now()}-${references.length + 1}`,
      maskedReference: hintCheck.sanitized,
      stageLabel: stageLabel.trim() || 'Unspecified stage',
      authorityOffice: authorityOffice.trim(),
      filedDate: filedDate.trim(),
      lastUpdateDate: lastUpdateDate.trim(),
      note: note.trim(),
    };

    onAddReference(newEntry);
    setMaskedReference('');
    setAuthorityOffice('');
    setFiledDate('');
    setLastUpdateDate('');
    setNote('');
    setFormNotice(
      hintCheck.isMissing
        ? 'Added entry without a reference number. Recovery guidance was attached automatically.'
        : 'Added masked user-entered reference entry (not officially verified).',
    );
  };

  return (
    <section className="ecao-card" aria-labelledby="ecao-ref-heading">
      <div className="ecao-card__header">
        <div>
          <h2 id="ecao-ref-heading">Masked Reference &amp; Follow-Up Tracker</h2>
          <p className="ecao-muted">
            Entries stay marked <code>origin: user_entered</code> and <code>officiallyConfirmed: false</code>.
            Use a masked label like <code>FL-****-108</code> or leave blank if no reference was issued.
          </p>
        </div>
        <div className="ecao-progress" role="status" aria-live="polite">
          {evaluated.summary.total} logged
        </div>
      </div>

      <form onSubmit={handleAdd} noValidate className="ecao-subcard ecao-form">
        <h3>Add a tracking entry</h3>
        <div className="ecao-form-grid">
          <div className="ecao-field">
            <label htmlFor="ecao-ref-hint">
              Masked reference label (leave blank if missing)
            </label>
            <input
              id="ecao-ref-hint"
              type="text"
              value={maskedReference}
              onChange={(e) => setMaskedReference(e.target.value)}
              placeholder="e.g. EX-****-42 or Tehsil slip"
              aria-invalid={Boolean(formError)}
              aria-describedby={formError ? 'ecao-ref-error' : undefined}
            />
          </div>
          <div className="ecao-field">
            <label htmlFor="ecao-ref-stage">Current stage</label>
            <select
              id="ecao-ref-stage"
              value={stageLabel}
              onChange={(e) => setStageLabel(e.target.value)}
            >
              <option value="Initial application submitted">Initial application submitted</option>
              <option value="Field survey / panchnama requested">Field survey / panchnama requested</option>
              <option value="Delayed / pending update">Delayed / pending update</option>
              <option value="Deficiency or correction notice received">Deficiency or correction notice received</option>
              <option value="Rejected / closed">Rejected / closed</option>
              <option value="Tier 2 appeal / grievance filed">Tier 2 appeal / grievance filed</option>
              <option value="State / CPGRAMS escalation logged">State / CPGRAMS escalation logged</option>
            </select>
          </div>
          <div className="ecao-field">
            <label htmlFor="ecao-ref-office">Office / desk title (no personal names)</label>
            <input
              id="ecao-ref-office"
              type="text"
              value={authorityOffice}
              onChange={(e) => setAuthorityOffice(e.target.value)}
              placeholder="e.g. Tehsil Relief Desk"
            />
          </div>
          <div className="ecao-field">
            <label htmlFor="ecao-ref-filed">Filed date (optional, YYYY-MM-DD)</label>
            <input
              id="ecao-ref-filed"
              type="text"
              inputMode="numeric"
              value={filedDate}
              onChange={(e) => setFiledDate(e.target.value)}
              placeholder="YYYY-MM-DD"
            />
          </div>
          <div className="ecao-field">
            <label htmlFor="ecao-ref-updated">Last follow-up date (optional, YYYY-MM-DD)</label>
            <input
              id="ecao-ref-updated"
              type="text"
              inputMode="numeric"
              value={lastUpdateDate}
              onChange={(e) => setLastUpdateDate(e.target.value)}
              placeholder="YYYY-MM-DD"
            />
          </div>
        </div>
        <div className="ecao-field">
          <label htmlFor="ecao-ref-note">
            Short factual note (no Aadhaar, PAN, phone, email, bank, or full claim IDs)
          </label>
          <textarea
            id="ecao-ref-note"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Example: Requested stamped inward receipt for dwelling survey objection."
          />
        </div>

        {formError && (
          <p id="ecao-ref-error" className="ecao-error-text" role="alert">
            {formError}
          </p>
        )}
        {formNotice && (
          <p className="ecao-success-text" role="status" aria-live="polite">
            {formNotice}
          </p>
        )}

        <div className="ecao-actions">
          <button type="submit" className="ecao-btn ecao-btn--primary">
            Add tracking entry
          </button>
        </div>
      </form>

      {evaluated.warnings.length > 0 && (
        <div className="ecao-callout ecao-callout--warning" role="status" aria-live="polite">
          <p className="ecao-callout__title">Tracking checks</p>
          <ul>
            {evaluated.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {evaluated.entries.length === 0 ? (
        <EmptyState
          compact
          title="No reference entries logged yet"
          message="Add a masked reference label above — or leave the reference blank if no receipt number was issued."
        />
      ) : (
        <ul className="ecao-ref-list">
          {evaluated.entries.map((entry, idx) => (
            <li key={entry.id} className="ecao-ref-item">
              <div className="ecao-ref-item__top">
                <div>
                  <strong>
                    #{idx + 1}{' '}
                    {entry.isMissingRef ? '[MISSING REFERENCE]' : entry.maskedReference}
                  </strong>{' '}
                  <span className="ecao-badge ecao-badge--neutral">user_entered</span>
                </div>
                <button
                  type="button"
                  className="ecao-btn ecao-btn--secondary ecao-btn--small"
                  onClick={() => onRemoveReference(entry.id)}
                  aria-label={`Remove tracking entry ${idx + 1}`}
                >
                  Remove
                </button>
              </div>
              <p>
                <strong>Stage:</strong> {entry.stageLabel} · <strong>Office:</strong>{' '}
                {entry.authorityOffice}
              </p>
              <p className="ecao-muted">
                Filed: {entry.filedDate || 'Not set'} · Last follow-up:{' '}
                {entry.lastUpdateDate || 'Not set'}
              </p>
              {entry.note && <p>{entry.note}</p>}
              {entry.warnings.length > 0 && (
                <ul className="ecao-inline-warnings">
                  {entry.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function SummaryExportPanel({ summaryParams, onClearAllData }) {
  const [format, setFormat] = useState('txt');
  const [reviewConfirmed, setReviewConfirmed] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState('');

  const previewContent = useMemo(() => {
    if (format === 'json') {
      return JSON.stringify(buildSummaryPayload(summaryParams), null, 2);
    }
    if (format === 'csv') {
      return buildSummaryCsv(summaryParams);
    }
    return buildSummaryText(summaryParams);
  }, [format, summaryParams]);

  const handleDownload = () => {
    if (!reviewConfirmed) return;
    const ext = format;
    const mime =
      format === 'json'
        ? 'application/json;charset=utf-8'
        : format === 'csv'
          ? 'text/csv;charset=utf-8'
          : 'text/plain;charset=utf-8';
    const filename = `emergency-compensation-appeal-summary.${ext}`;
    triggerDownload(filename, previewContent, mime);
    setDownloadStatus(`Prepared redacted local download: ${filename}`);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <section className="ecao-card" aria-labelledby="ecao-export-heading">
      <div className="ecao-card__header">
        <div>
          <h2 id="ecao-export-heading">User-Controlled Downloadable Summary</h2>
          <p className="ecao-muted">
            Generated strictly inside your browser. Review the redacted preview below before
            downloading or printing. CSV cells neutralize spreadsheet formulas automatically.
          </p>
        </div>
      </div>

      <div className="ecao-form-grid">
        <div className="ecao-field">
          <label htmlFor="ecao-export-format">Export format</label>
          <select
            id="ecao-export-format"
            value={format}
            onChange={(e) => {
              setFormat(e.target.value);
              setDownloadStatus('');
            }}
          >
            <option value="txt">Plain text (.txt — low bandwidth &amp; easy to share)</option>
            <option value="json">Structured JSON (.json)</option>
            <option value="csv">Spreadsheet CSV (.csv — formula-safe)</option>
          </select>
        </div>
      </div>

      <label className="ecao-check-inline" htmlFor="ecao-export-confirm">
        <input
          id="ecao-export-confirm"
          type="checkbox"
          checked={reviewConfirmed}
          onChange={(e) => setReviewConfirmed(e.target.checked)}
        />
        <span>
          I reviewed the redacted preview below and confirm it contains no sensitive identity, bank, or full claim numbers I do not want to export.
        </span>
      </label>

      <div className="ecao-actions">
        <button
          type="button"
          className="ecao-btn ecao-btn--primary"
          disabled={!reviewConfirmed}
          onClick={handleDownload}
        >
          Download redacted .{format} summary
        </button>
        <button
          type="button"
          className="ecao-btn ecao-btn--secondary"
          onClick={handlePrint}
        >
          Print summary
        </button>
        <button
          type="button"
          className="ecao-btn ecao-btn--danger"
          onClick={onClearAllData}
        >
          Clear all local draft data
        </button>
      </div>

      {downloadStatus && (
        <p className="ecao-success-text" role="status" aria-live="polite">
          {downloadStatus}
        </p>
      )}

      <div className="ecao-subcard">
        <h3>Redacted preview</h3>
        <pre className="ecao-preview" tabIndex={0} aria-label="Redacted export preview">
          {previewContent}
        </pre>
      </div>
    </section>
  );
}

export function SourcesRegistryPanel({ referenceDate }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  const health = useMemo(() => computeSourceHealth(referenceDate), [referenceDate]);
  const sources = useMemo(
    () => filterSources({ status: statusFilter, query }, referenceDate),
    [statusFilter, query, referenceDate],
  );

  const resetFilters = () => {
    setStatusFilter('all');
    setQuery('');
  };

  return (
    <section className="ecao-card" aria-labelledby="ecao-sources-heading">
      <h2 id="ecao-sources-heading">Official Sources, Jurisdiction &amp; Verification Status</h2>
      <p className="ecao-muted">
        Reference date: <code>{referenceDate}</code>. Sources older than 180 days are automatically
        promoted to <code>[STALE]</code>. Legacy or unconfirmed endpoints stay visible as{' '}
        <code>[UNAVAILABLE]</code> rather than being silently hidden.
      </p>

      <div className="ecao-stats-grid" aria-label="Source health summary">
        <div className="ecao-stat">
          <span className="ecao-stat__val">{health.total}</span>
          <span className="ecao-stat__lbl">Total</span>
        </div>
        <div className="ecao-stat">
          <span className="ecao-stat__val">{health.verified}</span>
          <span className="ecao-stat__lbl">[VERIFIED]</span>
        </div>
        <div className="ecao-stat">
          <span className="ecao-stat__val">{health.stale}</span>
          <span className="ecao-stat__lbl">[STALE]</span>
        </div>
        <div className="ecao-stat">
          <span className="ecao-stat__val">{health.conflicting}</span>
          <span className="ecao-stat__lbl">[CONFLICT]</span>
        </div>
        <div className="ecao-stat">
          <span className="ecao-stat__val">{health.unavailable + health.incomplete}</span>
          <span className="ecao-stat__lbl">[UNAVAILABLE / INCOMPLETE]</span>
        </div>
      </div>

      <div className="ecao-form-grid">
        <div className="ecao-field">
          <label htmlFor="ecao-src-search">Search official sources</label>
          <input
            id="ecao-src-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Authority, state, domain..."
          />
        </div>
        <div className="ecao-field">
          <label htmlFor="ecao-src-status">Health status</label>
          <select
            id="ecao-src-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            {Object.entries(SOURCE_HEALTH_META).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.code} {meta.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {sources.length === 0 ? (
        <EmptyState
          compact
          title="No official sources match your filters"
          message="Try clearing the search query or choosing a different status filter."
          actionLabel="Reset source filters"
          onAction={resetFilters}
        />
      ) : (
        <ul className="ecao-source-list">
          {sources.map((src) => (
            <li key={src.id} className="ecao-source-item">
              <div className="ecao-source-item__head">
                <h3>{src.title}</h3>
                <HealthBadge status={src.effectiveStatus} />
              </div>
              <p>{src.coverageNote}</p>
              <SourceProvenanceMeta source={src} compact />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function GlossaryPanel({ referenceDate }) {
  return (
    <section className="ecao-card" aria-labelledby="ecao-glossary-heading">
      <h2 id="ecao-glossary-heading">Plain-Language Terms</h2>
      <dl className="ecao-glossary">
        {GLOSSARY_TERMS.map((item) => {
          const source = getSourceById(item.sourceId, referenceDate);
          return (
            <div key={item.term} className="ecao-glossary__item">
              <dt>{item.term}</dt>
              <dd>
                <p>{item.meaning}</p>
                <SourceProvenanceMeta source={source} compact />
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
