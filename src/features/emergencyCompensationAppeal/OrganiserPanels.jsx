import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  GLOSSARY_TERMS,
  RELATED_TOOLS,
  SOURCE_HEALTH_META,
} from './catalog.js';
import {
  buildCsvSummary,
  buildJsonSummary,
  buildPlainTextSummary,
  filterSources,
} from './engine.js';
import {
  detectSensitiveData,
  validateMaskedReferenceLabel,
} from './privacy.js';

function StatusBadge({ status }) {
  const meta = SOURCE_HEALTH_META[status] || SOURCE_HEALTH_META.incomplete;
  return (
    <span className={`ecao-badge ecao-badge--${status}`} title={meta.label}>
      {meta.code} {meta.label}
    </span>
  );
}

function OfficialSourceLink({ source }) {
  if (!source?.safeHref) return <span>Official URL unavailable</span>;
  return (
    <a
      className="ecao-source-link"
      href={source.safeHref}
      target="_blank"
      rel="noopener noreferrer"
    >
      {source.safeHref}
    </a>
  );
}

export function PathwayPanel({ pathway }) {
  return (
    <div className="ecao-panel-stack">
      <section className="ecao-card" aria-labelledby="ecao-authority-heading">
        <h2 id="ecao-authority-heading">Relevant authority &amp; channel</h2>
        <p className="ecao-lead">{pathway.competentAuthority}</p>
        <p className="ecao-muted">{pathway.scheme.summary}</p>
        <p className="ecao-channel-tag">
          Channel type:{' '}
          <strong>
            {pathway.channelType === 'insurance'
              ? 'Insurance grievance (separate from SDRF/NDRF relief)'
              : pathway.channelType === 'payment'
                ? 'Bank / PFMS / DBT payment dispute'
                : 'Government disaster relief'}
          </strong>
        </p>
      </section>

      {pathway.warnings.length > 0 && (
        <section className="ecao-warnings" aria-label="Guidance uncertainty notices">
          {pathway.warnings.map((warning) => (
            <div
              key={`${warning.kind}-${warning.title}`}
              className={`ecao-alert ecao-alert--${warning.kind}`}
              role={warning.kind === 'unavailable' ? 'alert' : 'status'}
            >
              <strong>[{warning.kind.toUpperCase()}] {warning.title}</strong>
              <p>{warning.message}</p>
            </div>
          ))}
        </section>
      )}

      <section className="ecao-card" aria-labelledby="ecao-ladder-heading">
        <h2 id="ecao-ladder-heading">Published appeal &amp; escalation ladder</h2>
        <ol className="ecao-step-list">
          {pathway.appealSteps.map((step) => (
            <li
              key={step.tier}
              className={`ecao-step-card${step.highlightedForIssue ? ' ecao-step-card--highlight' : ''}`}
            >
              <div className="ecao-step-head">
                <span className="ecao-tier-pill">Tier {step.tier}</span>
                {step.highlightedForIssue && (
                  <span className="ecao-badge ecao-badge--accent">Focus for selected issue</span>
                )}
              </div>
              <h3>{step.title}</h3>
              <p>{step.action}</p>
              <p className="ecao-muted">
                <strong>When to escalate:</strong> {step.escalationTrigger}
              </p>
              {step.source && (
                <div className="ecao-source-meta">
                  <StatusBadge status={step.source.effectiveStatus} />
                  <span>{step.source.jurisdiction}</span>
                  <span>Last verified: {step.source.lastVerifiedAt}</span>
                  <OfficialSourceLink source={step.source} />
                </div>
              )}
            </li>
          ))}
        </ol>
      </section>

      {(pathway.deadlineProfile.conflictingOptions.length > 0 || pathway.cpgramsConflict) && (
        <section className="ecao-card" aria-labelledby="ecao-conflict-heading">
          <h2 id="ecao-conflict-heading">Conflicting or varied guidance shown side-by-side</h2>
          <p className="ecao-muted">
            When official references disagree or change over time, both values are shown rather than silently choosing one.
          </p>
          <div className="ecao-conflict-grid">
            {pathway.deadlineProfile.conflictingOptions.map((opt) => (
              <article key={`${opt.label}-${opt.windowText}`} className="ecao-conflict-card">
                <StatusBadge status="conflicting" />
                <h3>{opt.label}</h3>
                <p><strong>{opt.windowText}</strong></p>
                <p className="ecao-muted">{opt.note}</p>
                {opt.source && <OfficialSourceLink source={opt.source} />}
              </article>
            ))}
            {pathway.cpgramsConflict &&
              pathway.cpgramsConflict.options.map((opt) => (
                <article key={opt.label} className="ecao-conflict-card">
                  <StatusBadge status="conflicting" />
                  <h3>{opt.label}</h3>
                  <p><strong>{opt.days} days</strong></p>
                  <p className="ecao-muted">{opt.note}</p>
                </article>
              ))}
          </div>
        </section>
      )}

      <section className="ecao-card" aria-labelledby="ecao-related-heading">
        <h2 id="ecao-related-heading">Related Civic Help Setu tools</h2>
        <ul className="ecao-related-list">
          {RELATED_TOOLS.map((tool) => (
            <li key={tool.to}>
              <Link className="ecao-related-link" to={tool.to}>
                {tool.label}
              </Link>
              <span className="ecao-muted"> — {tool.note}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function EvidencePanel({ checklist, checkedIds, onToggleItem, missingReference }) {
  const checkedSet = new Set(checkedIds);
  const doneCount = checklist.filter((item) => checkedSet.has(item.id)).length;

  return (
    <section className="ecao-card" aria-labelledby="ecao-evidence-heading">
      <div className="ecao-card-head">
        <div>
          <h2 id="ecao-evidence-heading">Evidence preparation checklist</h2>
          <p className="ecao-muted">
            Zero file uploads: keep physical/digital proofs offline and check off readiness only.
          </p>
        </div>
        <span className="ecao-progress-pill" aria-live="polite">
          {doneCount} / {checklist.length} ready
        </span>
      </div>

      {missingReference && (
        <div className="ecao-alert ecao-alert--fallback" role="status">
          <strong>Missing reference active</strong>
          <p>
            The written inward/diary number request item is prioritized below so you can establish a dated paper trail.
          </p>
        </div>
      )}

      <ul className="ecao-checklist">
        {checklist.map((item) => (
          <li key={item.id} className="ecao-checklist-item">
            <label className="ecao-check-label">
              <input
                type="checkbox"
                checked={checkedSet.has(item.id)}
                onChange={() => onToggleItem(item.id)}
              />
              <span>
                <strong>{item.label}</strong>
                {item.required && <span className="ecao-badge ecao-badge--accent"> Priority</span>}
                {item.keepOfflineOnly && (
                  <span className="ecao-badge ecao-badge--neutral"> Offline only</span>
                )}
                <span className="ecao-muted ecao-block">{item.why}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function TrackerPanel({
  pathway,
  deadlines,
  deadlineInputs,
  onDeadlineChange,
  tracking,
  onAddReference,
  onRemoveReference,
  missingReference,
  onToggleMissingReference,
}) {
  const [refDate, setRefDate] = useState('');
  const [refStage, setRefStage] = useState('Local follow-up');
  const [refOffice, setRefOffice] = useState('');
  const [refLabel, setRefLabel] = useState('');
  const [refNote, setRefNote] = useState('');
  const [formError, setFormError] = useState('');
  const [privacyNotice, setPrivacyNotice] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    setFormError('');
    setPrivacyNotice('');

    const labelCheck = validateMaskedReferenceLabel(refLabel);
    if (!labelCheck.ok) {
      setFormError(labelCheck.reason);
      return;
    }

    const noteCheck = detectSensitiveData(`${refOffice} ${refNote}`, { max: 300 });
    if (noteCheck.hasSensitiveData) {
      setPrivacyNotice(
        'Sensitive personal or financial text was redacted before adding this log entry.',
      );
    }

    onAddReference({
      id: `entry-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date: refDate.trim(),
      stage: refStage,
      office: refOffice,
      maskedLabel: labelCheck.sanitized,
      note: refNote,
    });

    setRefDate('');
    setRefOffice('');
    setRefLabel('');
    setRefNote('');
  };

  return (
    <div className="ecao-panel-stack">
      <section className="ecao-card" aria-labelledby="ecao-deadline-heading">
        <h2 id="ecao-deadline-heading">Deadline variation check</h2>
        <p className="ecao-muted">{pathway.deadlineProfile.summary}</p>
        <p className="ecao-muted"><strong>Important:</strong> {pathway.deadlineProfile.publishedWindowNote}</p>

        <div className="ecao-form-grid">
          <label className="ecao-field">
            <span>Application / complaint date (YYYY-MM-DD)</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="e.g. 2026-11-10"
              value={deadlineInputs.applicationDate}
              onChange={(e) => onDeadlineChange('applicationDate', e.target.value)}
            />
          </label>
          <label className="ecao-field">
            <span>Decision / reply / closure date (YYYY-MM-DD)</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="e.g. 2026-12-01"
              value={deadlineInputs.decisionDate}
              onChange={(e) => onDeadlineChange('decisionDate', e.target.value)}
            />
          </label>
          <label className="ecao-field">
            <span>Appeal filed date (optional, YYYY-MM-DD)</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="e.g. 2026-12-10"
              value={deadlineInputs.appealFiledDate}
              onChange={(e) => onDeadlineChange('appealFiledDate', e.target.value)}
            />
          </label>
          {pathway.channelType === 'government_relief' && (
            <label className="ecao-field">
              <span>Window printed on your written notice (days, optional)</span>
              <input
                type="number"
                min="1"
                max="365"
                placeholder="e.g. 30"
                value={deadlineInputs.statedWindowDays}
                onChange={(e) => onDeadlineChange('statedWindowDays', e.target.value)}
              />
            </label>
          )}
        </div>

        {deadlines.errors.length > 0 && (
          <div className="ecao-alert ecao-alert--unavailable" role="alert">
            <strong>Check date inputs</strong>
            <ul>
              {deadlines.errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {deadlines.checkpoints.length > 0 && (
          <ul className="ecao-checkpoint-list" aria-live="polite">
            {deadlines.checkpoints.map((cp) => (
              <li key={cp.label} className={`ecao-checkpoint ecao-checkpoint--${cp.status}`}>
                <div>
                  <strong>{cp.label}</strong>
                  <span className="ecao-checkpoint-date">{cp.targetDate}</span>
                </div>
                <p>{cp.detail}</p>
              </li>
            ))}
          </ul>
        )}

        {deadlines.notes.map((note) => (
          <p key={note} className="ecao-muted ecao-top-gap">{note}</p>
        ))}
      </section>

      <section className="ecao-card" aria-labelledby="ecao-tracker-heading">
        <div className="ecao-card-head">
          <div>
            <h2 id="ecao-tracker-heading">Masked reference log</h2>
            <p className="ecao-muted">
              Store reminders like &ldquo;FL-****-42&rdquo; or &ldquo;Tehsil-Oct-Slip&rdquo; — never full claim, Aadhaar, phone, or bank IDs.
            </p>
          </div>
          <label className="ecao-inline-check">
            <input
              type="checkbox"
              checked={missingReference}
              onChange={(e) => onToggleMissingReference(e.target.checked)}
            />
            <span>Missing reference number</span>
          </label>
        </div>

        {tracking.needsMissingRefGuidance && (
          <div className="ecao-alert ecao-alert--fallback" role="status">
            <strong>No reference number yet? Follow these steps:</strong>
            <ul>
              {tracking.missingRefGuidance.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          </div>
        )}

        <form className="ecao-ref-form" onSubmit={handleSubmit} noValidate>
          <div className="ecao-form-grid">
            <label className="ecao-field">
              <span>Date (YYYY-MM-DD)</span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="2026-12-15"
                value={refDate}
                onChange={(e) => setRefDate(e.target.value)}
              />
            </label>
            <label className="ecao-field">
              <span>Stage</span>
              <select value={refStage} onChange={(e) => setRefStage(e.target.value)}>
                <option value="Original application">Original application</option>
                <option value="Local follow-up">Local follow-up</option>
                <option value="Written objection">Written objection</option>
                <option value="District escalation">District escalation</option>
                <option value="State / CPGRAMS grievance">State / CPGRAMS grievance</option>
                <option value="RTI / Legal aid check">RTI / Legal aid check</option>
              </select>
            </label>
            <label className="ecao-field">
              <span>Office desk (designation only)</span>
              <input
                type="text"
                placeholder="e.g. Tehsil Relief Desk"
                value={refOffice}
                onChange={(e) => setRefOffice(e.target.value)}
              />
            </label>
            <label className="ecao-field">
              <span>Masked reference label (optional)</span>
              <input
                type="text"
                placeholder="e.g. FL-****-42"
                aria-invalid={Boolean(formError)}
                value={refLabel}
                onChange={(e) => setRefLabel(e.target.value)}
              />
            </label>
          </div>
          <label className="ecao-field ecao-top-gap">
            <span>Short outcome note (no personal IDs)</span>
            <input
              type="text"
              placeholder="e.g. Asked for written survey copy; told to check next week"
              value={refNote}
              onChange={(e) => setRefNote(e.target.value)}
            />
          </label>

          {formError && (
            <div className="ecao-alert ecao-alert--unavailable ecao-top-gap" role="alert">
              {formError}
            </div>
          )}
          {privacyNotice && (
            <div className="ecao-alert ecao-alert--stale ecao-top-gap" role="status">
              {privacyNotice}
            </div>
          )}

          <div className="ecao-actions ecao-top-gap">
            <button type="submit" className="ecao-btn ecao-btn--primary">
              Add tracking entry
            </button>
          </div>
        </form>

        {tracking.warnings.length > 0 && (
          <div className="ecao-alert ecao-alert--stale ecao-top-gap" role="status">
            <strong>Tracking checks</strong>
            <ul>
              {tracking.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        {tracking.entries.length === 0 ? (
          <div className="ecao-top-gap">
            <EmptyState
              compact
              title="No tracking entries logged"
              message="Add a dated follow-up above, or mark 'Missing reference number' to include diary-request guidance in your downloadable summary."
            />
          </div>
        ) : (
          <ul className="ecao-log-list ecao-top-gap">
            {tracking.entries.map((entry) => (
              <li key={entry.id} className="ecao-log-item">
                <div className="ecao-log-main">
                  <strong>
                    {entry.date || 'No date'} — {entry.stage}
                  </strong>
                  <span className="ecao-muted">
                    {entry.office || 'Office desk not specified'} · Ref:{' '}
                    <code>{entry.maskedLabel || 'MISSING'}</code>
                  </span>
                  {entry.note && <p>{entry.note}</p>}
                  {entry.itemWarnings.map((iw) => (
                    <p key={iw} className="ecao-warn-text">{iw}</p>
                  ))}
                </div>
                <button
                  type="button"
                  className="ecao-btn ecao-btn--ghost"
                  onClick={() => onRemoveReference(entry.id)}
                  aria-label={`Remove entry ${entry.stage} ${entry.date || ''}`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function ExportPanel({ exportParams, copy }) {
  const [statusMessage, setStatusMessage] = useState('');
  const [previewFormat, setPreviewFormat] = useState('txt');

  const previewText =
    previewFormat === 'json'
      ? JSON.stringify(buildJsonSummary(exportParams), null, 2)
      : previewFormat === 'csv'
        ? buildCsvSummary(exportParams)
        : buildPlainTextSummary(exportParams);

  const triggerDownload = (format) => {
    const filename = `emergency-relief-appeal-summary.${format}`;
    let content;
    let mime;
    if (format === 'json') {
      content = JSON.stringify(buildJsonSummary(exportParams), null, 2);
      mime = 'application/json;charset=utf-8';
    } else if (format === 'csv') {
      content = buildCsvSummary(exportParams);
      mime = 'text/csv;charset=utf-8';
    } else {
      content = buildPlainTextSummary(exportParams);
      mime = 'text/plain;charset=utf-8';
    }

    try {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatusMessage(`Prepared ${filename} download locally in your browser.`);
    } catch {
      setStatusMessage('Download is unavailable in this browser context. Copy or print the preview below.');
    }
  };

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(buildPlainTextSummary(exportParams));
        setStatusMessage('Copied plain-text summary to clipboard.');
      } else {
        setStatusMessage('Clipboard API unavailable — select and copy from the preview box.');
      }
    } catch {
      setStatusMessage('Could not copy automatically — select and copy from the preview box.');
    }
  };

  return (
    <section className="ecao-card" aria-labelledby="ecao-export-heading">
      <h2 id="ecao-export-heading">User-controlled summary &amp; download</h2>
      <p className="ecao-muted">
        Files are generated locally in your browser — nothing is uploaded or emailed automatically. Sensitive identifiers and disallowed keys are stripped, and CSV cells neutralize formula injection.
      </p>

      <div className="ecao-actions">
        <button type="button" className="ecao-btn ecao-btn--primary" onClick={() => triggerDownload('txt')}>
          {copy.actions.downloadTxt}
        </button>
        <button type="button" className="ecao-btn" onClick={() => triggerDownload('json')}>
          {copy.actions.downloadJson}
        </button>
        <button type="button" className="ecao-btn" onClick={() => triggerDownload('csv')}>
          {copy.actions.downloadCsv}
        </button>
        <button type="button" className="ecao-btn" onClick={handleCopy}>
          {copy.actions.copyText}
        </button>
        <button type="button" className="ecao-btn" onClick={() => window.print()}>
          {copy.actions.print}
        </button>
      </div>

      {statusMessage && (
        <p className="ecao-status-line" role="status" aria-live="polite">
          {statusMessage}
        </p>
      )}

      <div className="ecao-preview-controls">
        <span>Preview format:</span>
        {['txt', 'json', 'csv'].map((fmt) => (
          <button
            key={fmt}
            type="button"
            className={`ecao-chip${previewFormat === fmt ? ' ecao-chip--active' : ''}`}
            aria-pressed={previewFormat === fmt}
            onClick={() => setPreviewFormat(fmt)}
          >
            .{fmt}
          </button>
        ))}
      </div>

      <pre className="ecao-preview" tabIndex={0} aria-label="Downloadable summary preview">
        {previewText}
      </pre>
    </section>
  );
}

export function SourcesPanel({ referenceDate, copy }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const filtered = filterSources({ status: statusFilter, query }, referenceDate);

  const resetFilters = () => {
    setStatusFilter('all');
    setQuery('');
  };

  return (
    <section className="ecao-card" aria-labelledby="ecao-sources-heading">
      <h2 id="ecao-sources-heading">Official sources &amp; verification registry</h2>
      <p className="ecao-muted">
        Every entry shows its official HTTPS URL, jurisdiction, last-verified date, and health status. Entries older than 180 days automatically display as stale.
      </p>

      <div className="ecao-form-grid">
        <label className="ecao-field">
          <span>Filter by status</span>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="verified">{copy.sourceStates.verified}</option>
            <option value="stale">{copy.sourceStates.stale}</option>
            <option value="conflicting">{copy.sourceStates.conflicting}</option>
            <option value="unavailable">{copy.sourceStates.unavailable}</option>
            <option value="incomplete">{copy.sourceStates.incomplete}</option>
          </select>
        </label>
        <label className="ecao-field">
          <span>Search authority, state, or portal</span>
          <input
            type="search"
            placeholder="e.g. Odisha, PMFBY, Delhi, RBI"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="ecao-top-gap">
          <EmptyState
            compact
            title="No matching official sources"
            message="No sources match your current status filter and search query."
            actionLabel={copy.actions.resetFilters}
            onAction={resetFilters}
          />
        </div>
      ) : (
        <ul className="ecao-source-list ecao-top-gap">
          {filtered.map((src) => (
            <li key={src.id} className="ecao-source-card">
              <div className="ecao-step-head">
                <StatusBadge status={src.effectiveStatus} />
                <span className="ecao-muted">{src.jurisdiction}</span>
                <span className="ecao-muted">Last verified: {src.lastVerifiedAt}</span>
              </div>
              <h3>{src.title}</h3>
              <p className="ecao-muted">{src.authority}</p>
              <p>{src.coverageNote}</p>
              <OfficialSourceLink source={src} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="ecao-card" aria-labelledby="ecao-glossary-heading">
      <h2 id="ecao-glossary-heading">Plain-language terms</h2>
      <dl className="ecao-glossary">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="ecao-glossary-item">
            <dt>{item.term}</dt>
            <dd>{item.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
