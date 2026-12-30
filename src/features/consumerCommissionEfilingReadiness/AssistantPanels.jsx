/**
 * @file AssistantPanels.jsx
 * @description Accessible sub-panels for the Consumer Commission E-Filing
 * Readiness and Case Progress Assistant (#6900).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DISPUTE_TYPE_META,
  ESCALATION_PATHWAYS,
  GLOSSARY_TERMS,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildCorrectionDraft,
  buildProgressCsv,
  buildReadinessSummary,
  evaluateSourceFreshness,
  getSourceById,
} from './engine.js';
import { detectSensitivePatterns, redactConsumerNote } from './privacy.js';
import {
  CASE_STAGES,
  MAX_LOCAL_RECORDS,
  MAX_TEXT_LENGTH,
  isValidIsoDate,
  validateCorrectionDraft,
  validateProgressEntry,
} from './schema.js';

const FRESHNESS_GLYPHS = {
  verified: '✓',
  stale: '!',
  superseded: '⇄',
  conflicting: '⚠',
  unavailable: '⊘',
  incomplete: '?',
  unverified: '•',
};

function triggerTextDownload(content, filename, mimeType = 'text/plain;charset=utf-8') {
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

export function FreshnessBadge({ freshness }) {
  const status = freshness?.status || 'unverified';
  const glyph = FRESHNESS_GLYPHS[status] || '•';
  return (
    <span className={`ccer-badge ccer-badge--${status}`}>
      <span aria-hidden="true">{glyph}</span> {freshness?.label || 'Unverified'}
    </span>
  );
}

function getSourceLinkLabel(status) {
  if (status === 'superseded') return 'Legacy link (superseded — verify e-Jagriti instead)';
  if (status === 'unavailable') return 'Last-known link (reported unavailable)';
  if (status === 'conflicting') return 'Reference repository (conflicting example flagged above)';
  return 'Open official source';
}

export function CompactSourceLine({ source, referenceDate, showGeography = false }) {
  if (!source) return null;
  const freshness = source.freshness || evaluateSourceFreshness(source, referenceDate);
  const linkLabel = getSourceLinkLabel(freshness.status);

  return (
    <div className="ccer-inline-provenance">
      <FreshnessBadge freshness={freshness} />
      <span>
        {source.issuingAuthority || 'Authority not specified'} · {source.ruleVersion || 'Missing version'}
        {showGeography && source.applicableGeography ? ` · ${source.applicableGeography}` : ''} ·
        Verified: {source.lastVerifiedDate || 'missing'}
      </span>
      {freshness.shareUrl ? (
        <a href={freshness.shareUrl} target="_blank" rel="noopener noreferrer">
          {linkLabel} ↗
        </a>
      ) : (
        <span className="ccer-muted">No verified HTTPS URL</span>
      )}
    </div>
  );
}

export function SourceLinkCard({ source, referenceDate, compact = false }) {
  if (!source) return null;
  const freshness = source.freshness || evaluateSourceFreshness(source, referenceDate);
  const isEdgeCase = source.dataKind === 'illustrative_edge_case';
  const linkLabel = getSourceLinkLabel(freshness.status);

  return (
    <article
      className={`ccer-source-card${compact ? ' ccer-source-card--compact' : ''}${
        isEdgeCase ? ' ccer-source-card--edge-case' : ''
      }`}
    >
      <div className="ccer-source-card__top">
        <div>
          <h4 className="ccer-source-card__title">{source.title}</h4>
          <p className="ccer-source-card__authority">
            <strong>Issuing authority:</strong> {source.issuingAuthority || 'Not specified'}
          </p>
        </div>
        <FreshnessBadge freshness={freshness} />
      </div>

      <dl className="ccer-source-meta">
        <div>
          <dt>Geography</dt>
          <dd>{source.applicableGeography || 'Not specified'}</dd>
        </div>
        <div>
          <dt>Rule / notice version</dt>
          <dd>{source.ruleVersion || 'Missing version'}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{source.lastVerifiedDate || 'Missing date'}</dd>
        </div>
        <div>
          <dt>Record kind</dt>
          <dd>
            {isEdgeCase ? 'Illustrative edge case' : 'Official reference'}
          </dd>
        </div>
      </dl>

      <p className="ccer-source-card__note">{freshness.reason}</p>
      {source.note && source.note !== freshness.reason && !compact && (
        <p className="ccer-source-card__detail">{source.note}</p>
      )}

      {freshness.shareUrl ? (
        <a
          className="ccer-source-card__link"
          href={freshness.shareUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          {linkLabel} ({freshness.shareUrl}) ↗
        </a>
      ) : (
        <p className="ccer-muted">
          No valid HTTPS URL recorded — confirm directly via e-Jagriti or the competent commission registry.
        </p>
      )}
    </article>
  );
}

export function DocumentsAndDraftPanel({
  result,
  readiness,
  checkedIds,
  onToggleCheck,
  privateNote,
  onPrivateNoteChange,
  referenceDate,
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [statusMessage, setStatusMessage] = useState('');

  const checkedSet = useMemo(() => new Set(checkedIds), [checkedIds]);
  const sensitiveHits = useMemo(() => detectSensitivePatterns(privateNote), [privateNote]);

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return readiness.applicable.filter((item) => {
      const done = checkedSet.has(item.id);
      if (filter === 'done' && !done) return false;
      if (filter === 'open' && done) return false;
      if (!q) return true;
      return `${item.group} ${item.label} ${item.detail}`.toLowerCase().includes(q);
    });
  }, [readiness.applicable, checkedSet, search, filter]);

  const groupedItems = useMemo(() => {
    const map = new Map();
    visibleItems.forEach((item) => {
      if (!map.has(item.group)) map.set(item.group, []);
      map.get(item.group).push(item);
    });
    return Array.from(map.entries());
  }, [visibleItems]);

  const summaryText = useMemo(
    () => buildReadinessSummary(result, readiness, checkedIds, privateNote),
    [result, readiness, checkedIds, privateNote]
  );

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(summaryText);
      setStatusMessage('Redacted preparation summary copied to clipboard.');
    } catch {
      setStatusMessage('Clipboard unavailable. Use Download summary (.txt) instead.');
    }
  }

  function handleDownload() {
    const ok = triggerTextDownload(summaryText, 'consumer-commission-readiness-summary.txt');
    setStatusMessage(
      ok
        ? 'Redacted preparation summary downloaded locally.'
        : 'Download unavailable in this environment.'
    );
  }

  return (
    <div className="ccer-stack">
      <section className="ccer-card" aria-labelledby="ccer-doc-heading">
        <div className="ccer-card__header">
          <div>
            <h2 id="ccer-doc-heading">Document & E-Filing Readiness Checklist</h2>
            <p className="ccer-muted">
              Tailored for <strong>{DISPUTE_TYPE_META[result.disputeType]?.label}</strong>. Keep originals
              private — upload identity documents only on the authenticated official portal.
            </p>
          </div>
          <div className="ccer-progress-meta" aria-live="polite">
            <strong>
              {readiness.completed}/{readiness.total}
            </strong>{' '}
            ({readiness.percent}%)
          </div>
        </div>

        <div
          className="ccer-progressbar"
          role="progressbar"
          aria-valuenow={readiness.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Document checklist progress"
        >
          <span style={{ width: `${readiness.percent}%` }} />
        </div>

        {DISPUTE_TYPE_META[result.disputeType]?.extraGuidance && (
          <p className="ccer-callout ccer-callout--info">
            <strong>Category tip:</strong> {DISPUTE_TYPE_META[result.disputeType].extraGuidance}
          </p>
        )}

        <div className="ccer-toolbar">
          <label className="ccer-field-inline">
            <span className="ccer-sr-only">Search checklist items</span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search documents or checks..."
            />
          </label>
          <label className="ccer-field-inline">
            <span className="ccer-sr-only">Filter checklist status</span>
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">All checks</option>
              <option value="open">Pending</option>
              <option value="done">Completed</option>
            </select>
          </label>
        </div>

        {groupedItems.length === 0 ? (
          <EmptyState
            compact
            title="No checklist items match your filter"
            message="Clear the search text or switch the status filter back to All checks."
            actionLabel="Reset filters"
            onAction={() => {
              setSearch('');
              setFilter('all');
            }}
          />
        ) : (
          groupedItems.map(([group, items]) => (
            <fieldset key={group} className="ccer-checklist-group">
              <legend>{group}</legend>
              {items.map((item) => {
                const src = getSourceById(item.sourceId);
                const inputId = `ccer-check-${item.id}`;
                const detailId = `ccer-check-detail-${item.id}`;
                return (
                  <div
                    key={item.id}
                    className={`ccer-check-row${checkedSet.has(item.id) ? ' is-done' : ''}`}
                  >
                    <input
                      id={inputId}
                      type="checkbox"
                      checked={checkedSet.has(item.id)}
                      aria-describedby={detailId}
                      onChange={() => onToggleCheck(item.id)}
                    />
                    <div className="ccer-check-row__body">
                      <label htmlFor={inputId} className="ccer-check-row__label">
                        {item.label}
                      </label>
                      <small id={detailId} className="ccer-check-row__detail">
                        {item.detail}
                      </small>
                      {src && (
                        <CompactSourceLine
                          source={src}
                          referenceDate={referenceDate}
                          showGeography
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </fieldset>
          ))
        )}
      </section>

      <section className="ccer-card" aria-labelledby="ccer-draft-heading">
        <h2 id="ccer-draft-heading">Privacy-Safe Local Summary & Export</h2>
        <p className="ccer-muted">
          Optional notes are redacted automatically before saving locally or exporting. Never enter
          Aadhaar, PAN, OTPs, passwords, bank account numbers, or full case/filing IDs.
        </p>

        <label className="ccer-field" htmlFor="ccer-private-note">
          <span>Non-sensitive preparation note (optional)</span>
          <textarea
            id="ccer-private-note"
            rows={4}
            maxLength={MAX_TEXT_LENGTH}
            value={privateNote}
            onChange={(e) => onPrivateNoteChange(e.target.value)}
            placeholder="Example: Invoice copy saved offline; awaiting seller email reply."
          />
        </label>

        {sensitiveHits.length > 0 && (
          <div className="ccer-callout ccer-callout--warning" role="status" aria-live="polite">
            <strong>Privacy shield active:</strong> Detected possible {sensitiveHits.join(', ')}. Sensitive
            tokens are masked before local persistence and export.
          </div>
        )}

        <div className="ccer-actions">
          <button type="button" className="ccer-btn ccer-btn--primary" onClick={handleCopy}>
            Copy redacted summary
          </button>
          <button type="button" className="ccer-btn" onClick={handleDownload}>
            Download summary (.txt)
          </button>
          <button
            type="button"
            className="ccer-btn"
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
          >
            Print summary
          </button>
        </div>

        {statusMessage && (
          <p className="ccer-status-msg" role="status" aria-live="polite">
            {statusMessage}
          </p>
        )}

        <details className="ccer-preview">
          <summary>Preview redacted text summary</summary>
          <pre className="ccer-pre">{summaryText}</pre>
        </details>
      </section>
    </div>
  );
}

export function ProcessAndStatusPanel({
  referenceDate,
  stateId,
  forumLevel,
  progressEntries,
  onAddEntry,
  onDeleteEntry,
}) {
  const [stageSearch, setStageSearch] = useState('');
  const [expandedStageId, setExpandedStageId] = useState('defect_raised');

  const [shortLabel, setShortLabel] = useState('');
  const [stage, setStage] = useState('pre_filing');
  const [checkedDate, setCheckedDate] = useState('');
  const [nextActionDate, setNextActionDate] = useState('');
  const [sourceConfirmed, setSourceConfirmed] = useState(false);
  const [notes, setNotes] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [trackerMessage, setTrackerMessage] = useState('');

  const sensitiveHits = useMemo(
    () => detectSensitivePatterns(`${shortLabel}\n${notes}`),
    [shortLabel, notes]
  );

  const visibleStages = useMemo(() => {
    const q = stageSearch.trim().toLowerCase();
    if (!q) return PROCESS_STAGES;
    return PROCESS_STAGES.filter((s) =>
      `${s.title} ${s.portalLabels} ${s.explanation} ${s.nextAction}`.toLowerCase().includes(q)
    );
  }, [stageSearch]);

  function handleSaveEntry(event) {
    event.preventDefault();
    const validation = validateProgressEntry({
      shortLabel,
      stage,
      checkedDate,
      nextActionDate,
      notes,
    });
    if (!validation.valid) {
      setFormErrors(validation.errors);
      setTrackerMessage('Please fix the highlighted fields before saving your private note.');
      return;
    }

    if (progressEntries.length >= MAX_LOCAL_RECORDS) {
      setFormErrors({});
      setTrackerMessage(`Maximum of ${MAX_LOCAL_RECORDS} local notes reached. Remove an older note first.`);
      return;
    }

    setFormErrors({});
    onAddEntry({
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      shortLabel: redactConsumerNote(shortLabel, { max: 100, multiline: false }),
      stateId,
      forumLevel: forumLevel || 'district',
      stage,
      checkedDate: isValidIsoDate(checkedDate) ? checkedDate : '',
      nextActionDate: isValidIsoDate(nextActionDate) ? nextActionDate : '',
      sourceConfirmed,
      notes: redactConsumerNote(notes, { max: MAX_TEXT_LENGTH, multiline: true }),
      dataKind: 'local_private_note',
      updatedAt: new Date().toISOString().slice(0, 10),
    });
    setShortLabel('');
    setCheckedDate('');
    setNextActionDate('');
    setSourceConfirmed(false);
    setNotes('');
    setTrackerMessage('Private case-progress note saved in this browser only.');
  }

  function handleExportCsv() {
    if (!progressEntries.length) return;
    const csv = buildProgressCsv(progressEntries);
    const ok = triggerTextDownload(csv, 'consumer-case-progress-notes.csv', 'text/csv;charset=utf-8');
    setTrackerMessage(
      ok
        ? 'Formula-safe redacted CSV exported locally.'
        : 'CSV download unavailable in this environment.'
    );
  }

  return (
    <div className="ccer-stack">
      <section className="ccer-card" aria-labelledby="ccer-stages-heading">
        <h2 id="ccer-stages-heading">Official Process Stages & Status Explanations</h2>
        <p className="ccer-muted">
          Understand common e-Jagriti and commission registry labels. Civic Help Setu does{' '}
          <strong>not</strong> query live case statuses — always confirm cause lists and deadlines on the
          official portal.
        </p>

        <label className="ccer-field-inline" htmlFor="ccer-stage-search">
          <span className="ccer-sr-only">Filter process stages</span>
          <input
            id="ccer-stage-search"
            type="search"
            value={stageSearch}
            onChange={(e) => setStageSearch(e.target.value)}
            placeholder="Search stage or portal message (e.g., defect, mediation, 21 days)..."
          />
        </label>

        {visibleStages.length === 0 ? (
          <EmptyState
            compact
            title="No process stages match your search"
            message="Try searching for scrutiny, defect, admitted, mediation, hearing, or appeal."
            actionLabel="Clear search"
            onAction={() => setStageSearch('')}
          />
        ) : (
          <div className="ccer-accordion">
            {visibleStages.map((item) => {
              const isOpen = expandedStageId === item.id;
              const src = getSourceById(item.sourceId);
              const freshness = src ? evaluateSourceFreshness(src, referenceDate) : null;
              return (
                <article key={item.id} className="ccer-accordion__item">
                  <h3>
                    <button
                      type="button"
                      className="ccer-accordion__trigger"
                      aria-expanded={isOpen}
                      aria-controls={`ccer-stage-panel-${item.id}`}
                      onClick={() => setExpandedStageId(isOpen ? '' : item.id)}
                    >
                      <span>
                        <strong>
                          {String(item.order).padStart(2, '0')} · {item.title}
                        </strong>
                        <small className="ccer-accordion__sub">{item.portalLabels}</small>
                      </span>
                      <span aria-hidden="true">{isOpen ? '−' : '+'}</span>
                    </button>
                  </h3>
                  {isOpen && (
                    <div id={`ccer-stage-panel-${item.id}`} className="ccer-accordion__panel">
                      <p>
                        <strong>What it means:</strong> {item.explanation}
                      </p>
                      <p>
                        <strong>Timeline reference:</strong> {item.timeline}
                      </p>
                      <p>
                        <strong>Suggested next step:</strong> {item.nextAction}
                      </p>
                      <p>
                        <strong>Safe escalation:</strong> {item.safeEscalation}
                      </p>
                      {src && freshness && (
                        <div className="ccer-inline-provenance">
                          <FreshnessBadge freshness={freshness} />{' '}
                          <span>
                            {src.issuingAuthority} · {src.ruleVersion} · Verified:{' '}
                            {src.lastVerifiedDate || 'missing'}
                          </span>{' '}
                          {freshness.shareUrl && (
                            <a href={freshness.shareUrl} target="_blank" rel="noopener noreferrer">
                              Official source ↗
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="ccer-card" aria-labelledby="ccer-tracker-heading">
        <h2 id="ccer-tracker-heading">Private Manual Progress Tracker (Browser Only)</h2>
        <p className="ccer-muted">
          Track dates you personally checked on e-Jagriti. Do not store party names, full case numbers,
          addresses, phone numbers, or sensitive evidence here.
        </p>

        <form onSubmit={handleSaveEntry} noValidate className="ccer-form-grid">
          <div className="ccer-field">
            <label htmlFor="ccer-note-label">Short non-sensitive label *</label>
            <input
              id="ccer-note-label"
              type="text"
              value={shortLabel}
              maxLength={100}
              onChange={(e) => setShortLabel(e.target.value)}
              aria-invalid={Boolean(formErrors.shortLabel)}
              aria-describedby={formErrors.shortLabel ? 'ccer-note-label-err' : undefined}
              placeholder="e.g., Appliance refund follow-up"
            />
            {formErrors.shortLabel && (
              <span id="ccer-note-label-err" className="ccer-error" role="alert">
                {formErrors.shortLabel}
              </span>
            )}
          </div>

          <div className="ccer-field">
            <label htmlFor="ccer-note-stage">Current stage</label>
            <select
              id="ccer-note-stage"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              aria-invalid={Boolean(formErrors.stage)}
              aria-describedby={formErrors.stage ? 'ccer-note-stage-err' : undefined}
            >
              {CASE_STAGES.map((stageId) => {
                const meta = PROCESS_STAGES.find((s) => s.id === stageId);
                return (
                  <option key={stageId} value={stageId}>
                    {meta ? meta.title : stageId}
                  </option>
                );
              })}
            </select>
            {formErrors.stage && (
              <span id="ccer-note-stage-err" className="ccer-error" role="alert">
                {formErrors.stage}
              </span>
            )}
          </div>

          <div className="ccer-field">
            <label htmlFor="ccer-checked-date">Date checked on official portal</label>
            <input
              id="ccer-checked-date"
              type="date"
              value={checkedDate}
              onChange={(e) => setCheckedDate(e.target.value)}
              aria-invalid={Boolean(formErrors.checkedDate)}
              aria-describedby={formErrors.checkedDate ? 'ccer-checked-date-err' : undefined}
            />
            {formErrors.checkedDate && (
              <span id="ccer-checked-date-err" className="ccer-error" role="alert">
                {formErrors.checkedDate}
              </span>
            )}
          </div>

          <div className="ccer-field">
            <label htmlFor="ccer-next-date">Personal reminder date</label>
            <input
              id="ccer-next-date"
              type="date"
              value={nextActionDate}
              onChange={(e) => setNextActionDate(e.target.value)}
              aria-invalid={Boolean(formErrors.nextActionDate)}
              aria-describedby={formErrors.nextActionDate ? 'ccer-next-date-err' : undefined}
            />
            {formErrors.nextActionDate && (
              <span id="ccer-next-date-err" className="ccer-error" role="alert">
                {formErrors.nextActionDate}
              </span>
            )}
          </div>

          <div className="ccer-field ccer-field--wide">
            <label htmlFor="ccer-entry-notes">Non-sensitive status summary (optional)</label>
            <textarea
              id="ccer-entry-notes"
              rows={3}
              maxLength={MAX_TEXT_LENGTH}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              aria-invalid={Boolean(formErrors.notes)}
              aria-describedby={formErrors.notes ? 'ccer-entry-notes-err' : undefined}
              placeholder="Record general status only (e.g., 'Registry requested clearer invoice scan')."
            />
            {formErrors.notes && (
              <span id="ccer-entry-notes-err" className="ccer-error" role="alert">
                {formErrors.notes}
              </span>
            )}
          </div>

          <label className="ccer-checkbox-inline ccer-field--wide">
            <input
              type="checkbox"
              checked={sourceConfirmed}
              onChange={(e) => setSourceConfirmed(e.target.checked)}
            />
            <span>I confirmed this status directly on e-Jagriti or with the commission registry.</span>
          </label>

          {sensitiveHits.length > 0 && (
            <div className="ccer-callout ccer-callout--warning ccer-field--wide" role="status">
              <strong>Auto-redaction preview:</strong> Detected possible {sensitiveHits.join(', ')}. It
              will be masked before saving locally.
            </div>
          )}

          <div className="ccer-actions ccer-field--wide">
            <button type="submit" className="ccer-btn ccer-btn--primary">
              Save private note locally
            </button>
            <button
              type="button"
              className="ccer-btn"
              onClick={handleExportCsv}
              disabled={progressEntries.length === 0}
            >
              Export redacted CSV
            </button>
          </div>
        </form>

        {trackerMessage && (
          <p className="ccer-status-msg" role="status" aria-live="polite">
            {trackerMessage}
          </p>
        )}

        {progressEntries.length === 0 ? (
          <EmptyState
            compact
            title="No private progress notes yet"
            message="Save a non-sensitive reminder above to track manual checks from e-Jagriti. Notes stay on this device only."
          />
        ) : (
          <ul className="ccer-entry-list">
            {progressEntries.map((entry) => {
              const meta = PROCESS_STAGES.find((s) => s.id === entry.stage);
              return (
                <li key={entry.id} className="ccer-entry-item">
                  <div>
                    <strong>{entry.shortLabel}</strong>
                    <div className="ccer-entry-meta">
                      <span>{meta ? meta.title : entry.stage}</span>
                      {entry.checkedDate && <span>Checked: {entry.checkedDate}</span>}
                      {entry.nextActionDate && <span>Follow up: {entry.nextActionDate}</span>}
                      <span>
                        {entry.sourceConfirmed ? '✓ Source confirmed by user' : '• Needs official check'}
                      </span>
                    </div>
                    {entry.notes && <p className="ccer-entry-notes">{entry.notes}</p>}
                  </div>
                  <button
                    type="button"
                    className="ccer-btn ccer-btn--danger-outline"
                    onClick={() => onDeleteEntry(entry.id)}
                    aria-label={`Delete note ${entry.shortLabel}`}
                  >
                    Remove
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

export function EscalationAndSafetyPanel({ referenceDate }) {
  return (
    <div className="ccer-stack">
      <section className="ccer-card" aria-labelledby="ccer-esc-heading">
        <h2 id="ccer-esc-heading">Safe Escalation Options</h2>
        <p className="ccer-muted">
          Follow proportional escalation steps and keep every official acknowledgement privately.
          Pre-litigation channels do not replace statutory deadlines.
        </p>

        <ol className="ccer-escalation-list">
          {ESCALATION_PATHWAYS.map((item) => {
            const src = getSourceById(item.sourceId);
            const freshness = src ? evaluateSourceFreshness(src, referenceDate) : null;
            return (
              <li key={item.id} className="ccer-escalation-item">
                <h3>{item.step}</h3>
                <p>
                  <strong>When to use:</strong> {item.whenToUse}
                </p>
                <p>
                  <strong>Channel:</strong> {item.officialChannel}
                </p>
                {item.caveat && (
                  <p className="ccer-callout ccer-callout--warning">
                    <strong>Caveat:</strong> {item.caveat}
                  </p>
                )}
                {src && freshness && <SourceLinkCard source={src} referenceDate={referenceDate} compact />}
              </li>
            );
          })}
        </ol>
      </section>

      <section className="ccer-card ccer-callout--safety" aria-labelledby="ccer-safety-heading">
        <h2 id="ccer-safety-heading">Boundaries & Emergency Safety</h2>
        <ul className="ccer-bullet-list">
          <li>
            <strong>Not a government portal:</strong> Civic Help Setu does not file cases, collect fees,
            approve claims, or communicate with any Consumer Commission.
          </li>
          <li>
            <strong>Not legal advice:</strong> Limitation calculations, unfair-contract routing, and
            territorial permission flags are informational aids only — consult DLSA or a qualified
            advocate for case-specific advice.
          </li>
          <li>
            <strong>Not an emergency system:</strong> For immediate physical danger, product-related
            injury, or medical emergencies, call emergency services (112) or seek care immediately.
          </li>
        </ul>
      </section>
    </div>
  );
}

export function SourcesDirectoryPanel({ referenceDate }) {
  const [levelFilter, setLevelFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const evaluatedSources = useMemo(
    () =>
      OFFICIAL_SOURCES.map((source) => ({
        ...source,
        freshness: evaluateSourceFreshness(source, referenceDate),
      })),
    [referenceDate]
  );

  const filtered = useMemo(
    () =>
      evaluatedSources.filter((src) => {
        if (levelFilter !== 'all' && src.authorityLevel !== levelFilter) return false;
        if (statusFilter !== 'all' && src.freshness.status !== statusFilter) return false;
        return true;
      }),
    [evaluatedSources, levelFilter, statusFilter]
  );

  return (
    <section className="ccer-card" aria-labelledby="ccer-sources-heading">
      <h2 id="ccer-sources-heading">Official Sources & Freshness Directory</h2>
      <p className="ccer-muted">
        Displays issuing authority, HTTPS source URL, last-verified date (relative to{' '}
        <strong>{referenceDate}</strong>), applicable geography, rule version, and freshness status.
        Stale (&gt;180 days), superseded, unavailable, conflicting, and incomplete records are shown
        openly instead of hidden.
      </p>

      <div className="ccer-toolbar">
        <label className="ccer-field-inline">
          <span>Authority tier</span>
          <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)}>
            <option value="all">All tiers</option>
            <option value="central">Central</option>
            <option value="state">State / UT</option>
            <option value="district">District</option>
            <option value="local">Local Body</option>
          </select>
        </label>

        <label className="ccer-field-inline">
          <span>Freshness status</span>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="stale">Stale (&gt;180d)</option>
            <option value="superseded">Superseded</option>
            <option value="unavailable">Unavailable</option>
            <option value="conflicting">Conflicting</option>
            <option value="incomplete">Incomplete</option>
            <option value="unverified">Unverified</option>
          </select>
        </label>
      </div>

      <p className="ccer-muted" aria-live="polite">
        Showing {filtered.length} of {evaluatedSources.length} catalog records.
      </p>

      {filtered.length === 0 ? (
        <EmptyState
          compact
          title="No source records match these filters"
          message="Reset authority tier or freshness status to view all official and edge-case entries."
          actionLabel="Reset filters"
          onAction={() => {
            setLevelFilter('all');
            setStatusFilter('all');
          }}
        />
      ) : (
        <div className="ccer-source-grid">
          {filtered.map((source) => (
            <SourceLinkCard key={source.id} source={source} referenceDate={referenceDate} />
          ))}
        </div>
      )}
    </section>
  );
}

export function CorrectionReportPanel({ referenceDate }) {
  const [issueType, setIssueType] = useState('stale_link');
  const [sourceId, setSourceId] = useState('src-ejagriti');
  const [stateName, setStateName] = useState('All-India');
  const [officialUrl, setOfficialUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState({});
  const [draft, setDraft] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const sensitiveHits = useMemo(() => detectSensitivePatterns(summary), [summary]);

  function handleGenerate(event) {
    event.preventDefault();
    const validation = validateCorrectionDraft({ issueType, summary, officialUrl });
    if (!validation.valid) {
      setErrors(validation.errors);
      setStatusMsg('Please fix the highlighted fields before generating the draft.');
      return;
    }
    setErrors({});
    setDraft(
      buildCorrectionDraft(
        { issueType, sourceId, stateName, officialUrl, summary },
        referenceDate
      )
    );
    setStatusMsg('Sanitized correction draft generated locally. Nothing has been submitted.');
  }

  async function handleCopy() {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(draft);
      setStatusMsg('Sanitized Markdown draft copied to clipboard.');
    } catch {
      setStatusMsg('Clipboard unavailable. Use Download (.md) instead.');
    }
  }

  return (
    <section className="ccer-card" aria-labelledby="ccer-correction-heading">
      <h2 id="ccer-correction-heading">Report Outdated Source, Conflict, or Gap</h2>
      <p className="ccer-muted">
        Generates a sanitized Markdown draft locally so you can open a repository issue. This form
        never transmits data over the network.
      </p>

      <form onSubmit={handleGenerate} noValidate className="ccer-form-grid">
        <div className="ccer-field">
          <label htmlFor="ccer-corr-type">Issue type</label>
          <select id="ccer-corr-type" value={issueType} onChange={(e) => setIssueType(e.target.value)}>
            <option value="stale_link">Outdated or unreachable link</option>
            <option value="conflicting_rule">Conflicting rule / Gazette update</option>
            <option value="missing_state_notice">Missing State / District circular</option>
            <option value="accessibility_issue">Keyboard / screen-reader issue</option>
            <option value="wording_clarity">Plain-language clarification</option>
          </select>
        </div>

        <div className="ccer-field">
          <label htmlFor="ccer-corr-source">Affected source</label>
          <select id="ccer-corr-source" value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
            <option value="general">General workflow / rule</option>
            {OFFICIAL_SOURCES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </div>

        <div className="ccer-field">
          <label htmlFor="ccer-corr-state">Geography</label>
          <select id="ccer-corr-state" value={stateName} onChange={(e) => setStateName(e.target.value)}>
            <option value="All-India">All-India</option>
            {STATE_PROFILES.map((st) => (
              <option key={st.id} value={st.name}>
                {st.name}
              </option>
            ))}
          </select>
        </div>

        <div className="ccer-field">
          <label htmlFor="ccer-corr-url">Official HTTPS URL (optional)</label>
          <input
            id="ccer-corr-url"
            type="url"
            value={officialUrl}
            onChange={(e) => setOfficialUrl(e.target.value)}
            placeholder="https://consumeraffairs.gov.in/..."
            aria-invalid={Boolean(errors.officialUrl)}
            aria-describedby={errors.officialUrl ? 'ccer-corr-url-err' : undefined}
          />
          {errors.officialUrl && (
            <span id="ccer-corr-url-err" className="ccer-error" role="alert">
              {errors.officialUrl}
            </span>
          )}
        </div>

        <div className="ccer-field ccer-field--wide">
          <label htmlFor="ccer-corr-summary">Description (no personal data) *</label>
          <textarea
            id="ccer-corr-summary"
            rows={4}
            maxLength={MAX_TEXT_LENGTH}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Explain what notice changed or which commission detail is missing..."
            aria-invalid={Boolean(errors.summary)}
            aria-describedby={errors.summary ? 'ccer-corr-summary-err' : undefined}
          />
          {errors.summary && (
            <span id="ccer-corr-summary-err" className="ccer-error" role="alert">
              {errors.summary}
            </span>
          )}
        </div>

        {sensitiveHits.length > 0 && (
          <div className="ccer-callout ccer-callout--warning ccer-field--wide" role="status">
            <strong>Privacy shield active:</strong> Possible {sensitiveHits.join(', ')} will be masked
            before appearing in the generated draft.
          </div>
        )}

        <div className="ccer-actions ccer-field--wide">
          <button type="submit" className="ccer-btn ccer-btn--primary">
            Generate sanitized draft
          </button>
          {draft && (
            <>
              <button type="button" className="ccer-btn" onClick={handleCopy}>
                Copy Markdown
              </button>
              <button
                type="button"
                className="ccer-btn"
                onClick={() =>
                  triggerTextDownload(draft, 'consumer-commission-source-correction.md', 'text/markdown;charset=utf-8')
                }
              >
                Download (.md)
              </button>
            </>
          )}
        </div>
      </form>

      {statusMsg && (
        <p className="ccer-status-msg" role="status" aria-live="polite">
          {statusMsg}
        </p>
      )}
      {draft && <pre className="ccer-pre">{draft}</pre>}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="ccer-card" aria-labelledby="ccer-glossary-heading">
      <h2 id="ccer-glossary-heading">Consumer Commission Plain-Language Glossary</h2>
      <dl className="ccer-glossary-list">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="ccer-glossary-item">
            <dt>{item.term}</dt>
            <dd>{item.meaning}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
