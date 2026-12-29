/**
 * @file MonitorPanels.jsx
 * @description Modular, accessible UI panels for the Real Estate Project
 * Registration and Quarterly Disclosure Monitor (#7311).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  COMPLAINT_CATEGORIES,
  DISCLOSURE_OBSERVATION_OPTIONS,
  ESCALATION_LADDER,
  EVIDENCE_CHECKLIST,
  FOLLOW_UP_STAGES,
  OFFICIAL_SOURCES,
  QUARTERLY_DISCLOSURE_ITEMS,
  QUARTER_WINDOW_OPTIONS,
  REGISTRY_STATUS_OPTIONS,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildComplaintPrepDraft,
  buildCorrectionDraft,
  buildEvidenceSummary,
  buildFollowUpSummary,
  classifyDisclosureStatus,
  evaluateSources,
  exportFollowUpsCsv,
  exportFollowUpsJson,
} from './engine.js';
import {
  detectSensitivePatterns,
  redactReraNote,
  sanitizeFollowUpForStorage,
} from './privacy.js';
import { validateFollowUpEntry } from './schema.js';
import { RERA_GLOSSARY } from './translations.js';

export function SourceLinkCard({ source }) {
  if (!source) return null;
  const freshness = source.freshness || {
    effectiveStatus: source.dataStatus || 'missing',
    meta: { label: 'Unverified', symbol: '?', tone: 'warning' },
    safeUrl: '',
    warnings: [],
    ageDays: null,
  };
  const badgeTone =
    freshness.meta.tone === 'success' ||
    freshness.meta.tone === 'warning' ||
    freshness.meta.tone === 'danger'
      ? freshness.meta.tone
      : 'neutral';

  return (
    <article className={`reram-card ${badgeTone === 'danger' ? 'reram-card--danger' : badgeTone === 'warning' ? 'reram-card--warning' : ''}`}>
      <div className="reram-meta-row">
        <span className={`reram-badge reram-badge--${badgeTone}`}>
          <span aria-hidden="true">{freshness.meta.symbol}</span> {freshness.meta.label}
        </span>
        <span className="reram-badge reram-badge--neutral">
          {source.dataKind === 'illustrative_edge_case'
            ? 'Illustrative Edge Case'
            : 'Official Reference'}
        </span>
        <span className="reram-muted">Jurisdiction: {source.geography}</span>
      </div>
      <h3 style={{ marginTop: '0.25rem' }}>{source.title}</h3>
      <p className="reram-muted" style={{ margin: '0.2rem 0 0.5rem' }}>
        Authority: <strong>{source.authority}</strong>
        {' • '}Last verified:{' '}
        <strong>{source.lastVerifiedDate || 'Missing date'}</strong>
        {freshness.ageDays !== null ? ` (${freshness.ageDays} days old)` : ''}
      </p>
      <p style={{ margin: '0.25rem 0' }}>
        <strong>Fees:</strong> {source.feeInfo}
      </p>
      <p style={{ margin: '0.25rem 0' }}>
        <strong>Deadlines / Rules:</strong> {source.deadlineInfo}
      </p>
      <p style={{ margin: '0.25rem 0' }}>
        <strong>Caveat:</strong> {source.caveat}
      </p>
      <p style={{ margin: '0.25rem 0' }}>
        <strong>Fallback channel:</strong> {source.fallbackChannel}
      </p>
      {freshness.warnings.length > 0 && (
        <ul className="reram-error-list" role="note" aria-label="Source warnings">
          {freshness.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
      <p style={{ marginTop: '0.5rem', marginBottom: 0 }}>
        {freshness.safeUrl ? (
          <a
            href={freshness.safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="reram-link"
          >
            Open official portal ({freshness.safeUrl})
          </a>
        ) : (
          <span className="reram-muted">No active HTTPS URL linked for this record.</span>
        )}
      </p>
    </article>
  );
}

export function DisclosureMonitorPanel({
  heading,
  intro,
  landAreaSqm,
  apartmentCount,
  hasPreReraCc,
  referenceDate,
}) {
  const [registryStatus, setRegistryStatus] = useState('registered_on_portal');
  const [observation, setObservation] = useState('missing_or_blank_fields');
  const [quarterWindow, setQuarterWindow] = useState('within_grace_window');
  const [portalCheckedDate, setPortalCheckedDate] = useState(referenceDate);
  const [promisedCompletionDate, setPromisedCompletionDate] = useState('');

  const result = useMemo(
    () =>
      classifyDisclosureStatus(
        {
          registryStatus,
          observation,
          quarterWindow,
          landAreaSqm,
          apartmentCount,
          hasPreReraCc,
          portalCheckedDate,
          promisedCompletionDate,
        },
        referenceDate
      ),
    [
      registryStatus,
      observation,
      quarterWindow,
      landAreaSqm,
      apartmentCount,
      hasPreReraCc,
      portalCheckedDate,
      promisedCompletionDate,
      referenceDate,
    ]
  );

  return (
    <section className="reram-panel" aria-labelledby="reram-disclosure-heading">
      <h2 id="reram-disclosure-heading">{heading}</h2>
      <p className="reram-muted">{intro}</p>

      <div className="reram-grid reram-grid--2">
        <div className="reram-field">
          <label htmlFor="reram-registry-status">1. Registration lookup status</label>
          <select
            id="reram-registry-status"
            className="reram-select"
            value={registryStatus}
            onChange={(e) => setRegistryStatus(e.target.value)}
          >
            {REGISTRY_STATUS_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="reram-field">
          <label htmlFor="reram-observation">2. What did you observe on the portal?</label>
          <select
            id="reram-observation"
            className="reram-select"
            value={observation}
            onChange={(e) => setObservation(e.target.value)}
          >
            {DISCLOSURE_OBSERVATION_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="reram-field">
          <label htmlFor="reram-quarter-window">3. Quarterly filing window</label>
          <select
            id="reram-quarter-window"
            className="reram-select"
            value={quarterWindow}
            onChange={(e) => setQuarterWindow(e.target.value)}
          >
            {QUARTER_WINDOW_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="reram-field">
          <label htmlFor="reram-checked-date">4. Date you checked the portal (optional)</label>
          <input
            id="reram-checked-date"
            type="date"
            className="reram-input"
            value={portalCheckedDate}
            onChange={(e) => setPortalCheckedDate(e.target.value)}
          />
        </div>

        <div className="reram-field">
          <label htmlFor="reram-completion-date">
            5. Declared completion date from portal/agreement (optional)
          </label>
          <input
            id="reram-completion-date"
            type="date"
            className="reram-input"
            value={promisedCompletionDate}
            onChange={(e) => setPromisedCompletionDate(e.target.value)}
          />
        </div>
      </div>

      <div style={{ marginTop: '1rem' }} aria-live="polite">
        {!result.ok ? (
          <div className="reram-banner reram-banner--danger" role="alert">
            <strong>Please fix these inputs:</strong>
            <ul className="reram-error-list">
              {result.errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        ) : (
          <article
            className={`reram-card reram-card--${result.classification.tone === 'neutral' ? 'accent' : result.classification.tone}`}
          >
            <div className="reram-meta-row">
              <span
                className={`reram-badge reram-badge--${
                  result.classification.tone === 'success' ||
                  result.classification.tone === 'warning' ||
                  result.classification.tone === 'danger'
                    ? result.classification.tone
                    : 'neutral'
                }`}
              >
                <span aria-hidden="true">{result.classification.symbol}</span>{' '}
                {result.classification.label}
              </span>
              <span className="reram-badge reram-badge--neutral">
                Non-compliance confirmed? No — official verification required
              </span>
            </div>
            <p>{result.classification.summary}</p>
            <h3>Suggested follow-up steps</h3>
            <ul>
              {result.classification.nextSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
            {result.classification.caveatNotes.length > 0 && (
              <div className="reram-banner reram-banner--warning" style={{ marginBottom: 0 }}>
                <strong>Additional caveats:</strong>
                <ul className="reram-error-list">
                  {result.classification.caveatNotes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </div>
            )}
          </article>
        )}
      </div>

      <h3>What to inspect in a Quarterly Disclosure (QPR)</h3>
      <div className="reram-grid reram-grid--2">
        {QUARTERLY_DISCLOSURE_ITEMS.map((item) => (
          <article key={item.id} className="reram-card">
            <div className="reram-meta-row">
              <span className="reram-badge reram-badge--neutral">{item.statutoryRef}</span>
            </div>
            <h4 style={{ margin: '0.2rem 0' }}>{item.title}</h4>
            <p style={{ margin: '0.25rem 0', fontSize: '0.92rem' }}>{item.whatToCheck}</p>
            <p className="reram-muted" style={{ margin: '0.25rem 0 0' }}>
              <strong>Missing-data caution:</strong> {item.missingCaution}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function EvidenceChecklistAndDraftPanel({
  heading,
  intro,
  stateId,
  haryanaBench,
  complaintCategory,
  onChangeComplaintCategory,
  checkedChecklistIds,
  onToggleChecklist,
  referenceDate,
}) {
  const [projectLabel, setProjectLabel] = useState('');
  const [cityHint, setCityHint] = useState('');
  const [summaryNote, setSummaryNote] = useState('');
  const [copyStatus, setCopyStatus] = useState('');

  const evidenceSummary = useMemo(
    () => buildEvidenceSummary(checkedChecklistIds),
    [checkedChecklistIds]
  );

  const detectedPatterns = useMemo(
    () => detectSensitivePatterns(`${projectLabel}\n${cityHint}\n${summaryNote}`),
    [projectLabel, cityHint, summaryNote]
  );

  const draftText = useMemo(
    () =>
      buildComplaintPrepDraft({
        stateId,
        haryanaBench,
        complaintCategory,
        projectLabel,
        cityHint,
        summaryNote,
        checkedChecklistIds,
        referenceDate,
      }),
    [
      stateId,
      haryanaBench,
      complaintCategory,
      projectLabel,
      cityHint,
      summaryNote,
      checkedChecklistIds,
      referenceDate,
    ]
  );

  const handleCopy = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(draftText);
        setCopyStatus('Copied redacted offline draft to clipboard.');
      } else {
        setCopyStatus('Clipboard API unavailable — select and copy the text box below.');
      }
    } catch {
      setCopyStatus('Could not access clipboard — select and copy the text box below.');
    }
  };

  return (
    <section className="reram-panel" aria-labelledby="reram-checklist-heading">
      <h2 id="reram-checklist-heading">{heading}</h2>
      <p className="reram-muted">{intro}</p>

      <div className="reram-stat-grid">
        <div className="reram-stat">
          <div className="reram-stat__val">
            {evidenceSummary.essentialChecked}/{evidenceSummary.essentialTotal}
          </div>
          <div className="reram-stat__label">Essential items ready</div>
        </div>
        <div className="reram-stat">
          <div className="reram-stat__val">
            {evidenceSummary.totalChecked}/{evidenceSummary.total}
          </div>
          <div className="reram-stat__label">Total checklist items</div>
        </div>
      </div>

      <h3>Document & evidence checklist</h3>
      <div>
        {EVIDENCE_CHECKLIST.map((item) => {
          const checked = checkedChecklistIds.includes(item.id);
          return (
            <label key={item.id} className="reram-checkbox-row" htmlFor={`ev-${item.id}`}>
              <input
                id={`ev-${item.id}`}
                type="checkbox"
                checked={checked}
                onChange={() => onToggleChecklist(item.id)}
              />
              <span>
                <strong>{item.essential ? '[Essential] ' : '[Optional] '}</strong>
                {item.label}
              </span>
            </label>
          );
        })}
      </div>

      <h3>Prepare redacted offline draft</h3>
      <div className="reram-grid reram-grid--2">
        <div className="reram-field">
          <label htmlFor="reram-draft-category">Issue category</label>
          <select
            id="reram-draft-category"
            className="reram-select"
            value={complaintCategory}
            onChange={(e) => onChangeComplaintCategory(e.target.value)}
          >
            {COMPLAINT_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className="reram-field">
          <label htmlFor="reram-draft-label">Non-personal project label</label>
          <input
            id="reram-draft-label"
            type="text"
            className="reram-input"
            placeholder="e.g., Phase 2 Tower Check"
            value={projectLabel}
            onChange={(e) => setProjectLabel(e.target.value)}
          />
        </div>

        <div className="reram-field">
          <label htmlFor="reram-draft-city">City / district hint</label>
          <input
            id="reram-draft-city"
            type="text"
            className="reram-input"
            placeholder="e.g., Pune / Noida / Gurugram"
            value={cityHint}
            onChange={(e) => setCityHint(e.target.value)}
          />
        </div>
      </div>

      <div className="reram-field" style={{ marginTop: '0.75rem' }}>
        <label htmlFor="reram-draft-note">
          Observed facts (emails, phones, PAN, Aadhaar, bank/escrow numbers, flat numbers & RERA IDs are auto-redacted)
        </label>
        <textarea
          id="reram-draft-note"
          className="reram-textarea"
          placeholder="Example: Checked portal on 2026-12-20; Q3 update field appeared blank while brochure shows June possession."
          value={summaryNote}
          onChange={(e) => setSummaryNote(e.target.value)}
        />
      </div>

      {detectedPatterns.length > 0 && (
        <div className="reram-banner reram-banner--warning" role="alert" style={{ marginTop: '0.75rem' }}>
          <strong>Privacy shield active:</strong> Sensitive pattern(s) detected and masked in the draft preview:{' '}
          {detectedPatterns.join(', ')}.
        </div>
      )}

      <div className="reram-actions reram-no-print">
        <button type="button" className="reram-btn" onClick={handleCopy}>
          Copy redacted draft
        </button>
        <button
          type="button"
          className="reram-btn reram-btn--secondary"
          onClick={() => typeof window !== 'undefined' && window.print?.()}
        >
          Print checklist
        </button>
      </div>
      {copyStatus && (
        <p role="status" aria-live="polite" className="reram-banner reram-banner--success" style={{ marginTop: '0.75rem' }}>
          {copyStatus}
        </p>
      )}

      <pre className="reram-draft-pre" aria-label="Redacted complaint preparation draft preview">
        {draftText}
      </pre>
    </section>
  );
}

export function FollowUpLogPanel({
  heading,
  intro,
  defaultStateId,
  defaultHaryanaBench,
  entries,
  onAddEntry,
  onDeleteEntry,
  referenceDate,
}) {
  const [shortLabel, setShortLabel] = useState('');
  const [cityOrDistrictHint, setCityOrDistrictHint] = useState('');
  const [stateId, setStateId] = useState(defaultStateId);
  const [stage, setStage] = useState('portal_checked');
  const [registryStatus, setRegistryStatus] = useState('registered_on_portal');
  const [observation, setObservation] = useState('missing_or_blank_fields');
  const [checkedDate, setCheckedDate] = useState(referenceDate);
  const [nextReviewDate, setNextReviewDate] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState([]);
  const [statusMessage, setStatusMessage] = useState('');
  const [exportPreview, setExportPreview] = useState('');

  const summary = useMemo(
    () => buildFollowUpSummary(entries, referenceDate),
    [entries, referenceDate]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    const candidate = {
      id: `rera-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      shortLabel,
      cityOrDistrictHint,
      stateId,
      haryanaBench: stateId === 'haryana' ? defaultHaryanaBench : 'unspecified',
      stage,
      registryStatus,
      observation,
      checkedDate,
      nextReviewDate,
      notes,
      updatedAt: referenceDate,
    };

    const validation = validateFollowUpEntry(candidate, referenceDate);
    if (!validation.valid) {
      setErrors(validation.errors);
      setStatusMessage('');
      return;
    }

    const sanitized = sanitizeFollowUpForStorage(candidate);
    const saved = onAddEntry(sanitized);
    setErrors([]);
    setShortLabel('');
    setCityOrDistrictHint('');
    setNotes('');
    setNextReviewDate('');
    setStatusMessage(
      saved
        ? 'Saved locally on this device (sensitive patterns automatically redacted).'
        : 'Saved in memory for this session (browser storage unavailable).'
    );
  };

  return (
    <section className="reram-panel" aria-labelledby="reram-followup-heading">
      <h2 id="reram-followup-heading">{heading}</h2>
      <p className="reram-muted">{intro}</p>

      <div className="reram-stat-grid">
        <div className="reram-stat">
          <div className="reram-stat__val">{summary.total}</div>
          <div className="reram-stat__label">Saved checks</div>
        </div>
        <div className="reram-stat">
          <div className="reram-stat__val">{summary.dueForReview}</div>
          <div className="reram-stat__label">Due for re-check</div>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="reram-grid reram-grid--2">
          <div className="reram-field">
            <label htmlFor="reram-fu-label">Short project label *</label>
            <input
              id="reram-fu-label"
              type="text"
              className="reram-input"
              required
              placeholder="e.g., West Suburb Tower Check"
              value={shortLabel}
              onChange={(e) => setShortLabel(e.target.value)}
            />
          </div>

          <div className="reram-field">
            <label htmlFor="reram-fu-state">State / UT *</label>
            <select
              id="reram-fu-state"
              className="reram-select"
              value={stateId}
              onChange={(e) => setStateId(e.target.value)}
            >
              {STATE_PROFILES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="reram-field">
            <label htmlFor="reram-fu-city">City / district hint</label>
            <input
              id="reram-fu-city"
              type="text"
              className="reram-input"
              value={cityOrDistrictHint}
              onChange={(e) => setCityOrDistrictHint(e.target.value)}
            />
          </div>

          <div className="reram-field">
            <label htmlFor="reram-fu-stage">Follow-up stage *</label>
            <select
              id="reram-fu-stage"
              className="reram-select"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
            >
              {FOLLOW_UP_STAGES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
          </div>

          <div className="reram-field">
            <label htmlFor="reram-fu-registry">Portal registry status</label>
            <select
              id="reram-fu-registry"
              className="reram-select"
              value={registryStatus}
              onChange={(e) => setRegistryStatus(e.target.value)}
            >
              {REGISTRY_STATUS_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="reram-field">
            <label htmlFor="reram-fu-obs">Observation</label>
            <select
              id="reram-fu-obs"
              className="reram-select"
              value={observation}
              onChange={(e) => setObservation(e.target.value)}
            >
              {DISCLOSURE_OBSERVATION_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="reram-field">
            <label htmlFor="reram-fu-date">Date checked *</label>
            <input
              id="reram-fu-date"
              type="date"
              className="reram-input"
              required
              value={checkedDate}
              onChange={(e) => setCheckedDate(e.target.value)}
            />
          </div>

          <div className="reram-field">
            <label htmlFor="reram-fu-next">Next re-check date (optional)</label>
            <input
              id="reram-fu-next"
              type="date"
              className="reram-input"
              value={nextReviewDate}
              onChange={(e) => setNextReviewDate(e.target.value)}
            />
          </div>
        </div>

        <div className="reram-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="reram-fu-notes">Notes (auto-redacted before saving)</label>
          <textarea
            id="reram-fu-notes"
            className="reram-textarea"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {errors.length > 0 && (
          <div className="reram-banner reram-banner--danger" role="alert" style={{ marginTop: '0.75rem' }}>
            <strong>Cannot save entry yet:</strong>
            <ul className="reram-error-list">
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {statusMessage && (
          <p className="reram-banner reram-banner--success" role="status" aria-live="polite" style={{ marginTop: '0.75rem' }}>
            {statusMessage}
          </p>
        )}

        <div className="reram-actions">
          <button type="submit" className="reram-btn">
            Save local follow-up
          </button>
          <button
            type="button"
            className="reram-btn reram-btn--secondary"
            disabled={entries.length === 0}
            onClick={() => setExportPreview(exportFollowUpsJson(entries, referenceDate))}
          >
            Preview JSON export
          </button>
          <button
            type="button"
            className="reram-btn reram-btn--secondary"
            disabled={entries.length === 0}
            onClick={() => setExportPreview(exportFollowUpsCsv(entries))}
          >
            Preview CSV export
          </button>
        </div>
      </form>

      <h3>Saved entries</h3>
      {entries.length === 0 ? (
        <EmptyState
          title="No local follow-up entries yet"
          message="Add a non-personal check note above to track when you last viewed a State RERA portal and when to re-verify."
          provenanceNote="All entries remain device-only and are never uploaded."
          compact
        />
      ) : (
        <ul className="reram-list">
          {entries.map((entry) => {
            const stateObj = STATE_PROFILES.find((s) => s.id === entry.stateId);
            const stageObj = FOLLOW_UP_STAGES.find((st) => st.id === entry.stage);
            const isDue = entry.nextReviewDate && entry.nextReviewDate <= referenceDate;
            return (
              <li key={entry.id} className="reram-card">
                <div className="reram-meta-row">
                  <span className="reram-badge reram-badge--neutral">Local unverified note</span>
                  {isDue && (
                    <span className="reram-badge reram-badge--warning">
                      ! Re-check due
                    </span>
                  )}
                  <span className="reram-muted">
                    Checked: {entry.checkedDate}
                    {entry.nextReviewDate ? ` • Next: ${entry.nextReviewDate}` : ''}
                  </span>
                </div>
                <strong>{entry.shortLabel}</strong>{' '}
                <span className="reram-muted">
                  ({stateObj ? stateObj.name : entry.stateId}
                  {entry.cityOrDistrictHint ? ` — ${entry.cityOrDistrictHint}` : ''})
                </span>
                <p style={{ margin: '0.25rem 0' }}>
                  Stage: <strong>{stageObj ? stageObj.label : entry.stage}</strong>
                </p>
                {entry.notes && <p className="reram-muted" style={{ margin: '0.2rem 0' }}>{entry.notes}</p>}
                <div className="reram-actions">
                  <button
                    type="button"
                    className="reram-btn reram-btn--danger"
                    onClick={() => onDeleteEntry(entry.id)}
                  >
                    Delete entry
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {exportPreview && (
        <div style={{ marginTop: '1rem' }}>
          <h3>Sanitized export preview</h3>
          <pre className="reram-draft-pre">{exportPreview}</pre>
        </div>
      )}
    </section>
  );
}

export function EscalationPanel({ heading, intro }) {
  return (
    <section className="reram-panel" aria-labelledby="reram-escalation-heading">
      <h2 id="reram-escalation-heading">{heading}</h2>
      <p className="reram-muted">{intro}</p>
      <ol className="reram-list">
        {ESCALATION_LADDER.map((tier) => (
          <li key={tier.step} className="reram-card">
            <div className="reram-meta-row">
              <span className="reram-badge reram-badge--neutral">Step {tier.step}</span>
              <span className="reram-badge reram-badge--neutral">{tier.statutoryBasis}</span>
            </div>
            <h3 style={{ marginTop: '0.2rem' }}>{tier.title}</h3>
            <p style={{ margin: '0.2rem 0' }}>
              <strong>Forum:</strong> {tier.forum}
            </p>
            <p style={{ margin: '0.2rem 0' }}>
              <strong>Timeline:</strong> {tier.timelineNote}
            </p>
            <p style={{ margin: '0.2rem 0' }}>
              <strong>Fee:</strong> {tier.feeNote}
            </p>
            <p className="reram-muted" style={{ margin: '0.25rem 0 0' }}>
              <strong>When to use:</strong> {tier.whenToUse}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function SourcesDirectoryPanel({ heading, intro, referenceDate }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const { items, summary } = useMemo(
    () => evaluateSources(OFFICIAL_SOURCES, referenceDate),
    [referenceDate]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'all' && item.freshness.effectiveStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.authority.toLowerCase().includes(q) ||
        item.geography.toLowerCase().includes(q)
      );
    });
  }, [items, statusFilter, searchQuery]);

  return (
    <section className="reram-panel" aria-labelledby="reram-sources-heading">
      <h2 id="reram-sources-heading">{heading}</h2>
      <p className="reram-muted">{intro}</p>

      <div className="reram-stat-grid">
        <div className="reram-stat">
          <div className="reram-stat__val">{summary.total}</div>
          <div className="reram-stat__label">Total sources</div>
        </div>
        <div className="reram-stat">
          <div className="reram-stat__val">{summary.verified}</div>
          <div className="reram-stat__label">Verified (&le;180 days)</div>
        </div>
        <div className="reram-stat">
          <div className="reram-stat__val">{summary.stale}</div>
          <div className="reram-stat__label">Stale (&gt;180 days)</div>
        </div>
        <div className="reram-stat">
          <div className="reram-stat__val">{summary.unavailable + summary.conflicting}</div>
          <div className="reram-stat__label">Unavailable / Conflicting</div>
        </div>
      </div>

      <div className="reram-grid reram-grid--2" style={{ marginBottom: '1rem' }}>
        <div className="reram-field">
          <label htmlFor="reram-src-filter">Filter by freshness / status</label>
          <select
            id="reram-src-filter"
            className="reram-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="stale">Stale (&gt;180 days)</option>
            <option value="unavailable">Unavailable / Legacy</option>
            <option value="conflicting">Conflicting</option>
            <option value="expired">Expired</option>
            <option value="missing">Missing metadata</option>
          </select>
        </div>
        <div className="reram-field">
          <label htmlFor="reram-src-search">Search authority or state</label>
          <input
            id="reram-src-search"
            type="search"
            className="reram-input"
            placeholder="e.g., Haryana, MahaRERA, Kerala"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No sources match your filter"
          message="Try clearing the search query or switching the status filter back to All statuses."
          actionLabel="Reset filters"
          onAction={() => {
            setStatusFilter('all');
            setSearchQuery('');
          }}
          compact
        />
      ) : (
        <div className="reram-list">
          {filtered.map((source) => (
            <SourceLinkCard key={source.id} source={source} />
          ))}
        </div>
      )}
    </section>
  );
}

export function CorrectionReportPanel({ heading, intro, defaultStateId, referenceDate }) {
  const [stateId, setStateId] = useState(defaultStateId);
  const [issueType, setIssueType] = useState('stale_url');
  const [officialUrl, setOfficialUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState(null);

  const handleGenerate = (e) => {
    e.preventDefault();
    const out = buildCorrectionDraft({
      stateId,
      issueType,
      officialUrl,
      observedDate: referenceDate,
      summary,
    });
    setResult(out);
  };

  return (
    <section className="reram-panel" aria-labelledby="reram-correction-heading">
      <h2 id="reram-correction-heading">{heading}</h2>
      <p className="reram-muted">{intro}</p>

      <form onSubmit={handleGenerate} noValidate>
        <div className="reram-grid reram-grid--2">
          <div className="reram-field">
            <label htmlFor="reram-cor-state">State / UT</label>
            <select
              id="reram-cor-state"
              className="reram-select"
              value={stateId}
              onChange={(e) => setStateId(e.target.value)}
            >
              {STATE_PROFILES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="reram-field">
            <label htmlFor="reram-cor-type">Issue type</label>
            <select
              id="reram-cor-type"
              className="reram-select"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              <option value="stale_url">Stale or moved portal URL</option>
              <option value="conflicting_rule">Conflicting circular or rule</option>
              <option value="missing_state_portal">Missing State/UT registry</option>
              <option value="fee_or_deadline_change">Fee or QPR deadline update</option>
            </select>
          </div>
        </div>

        <div className="reram-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="reram-cor-url">Official HTTPS replacement URL (optional)</label>
          <input
            id="reram-cor-url"
            type="url"
            className="reram-input"
            placeholder="https://..."
            value={officialUrl}
            onChange={(e) => setOfficialUrl(e.target.value)}
          />
        </div>

        <div className="reram-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="reram-cor-summary">Sanitized description *</label>
          <textarea
            id="reram-cor-summary"
            className="reram-textarea"
            placeholder="Describe which portal link, threshold, or deadline needs review (no personal data)."
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />
        </div>

        <p className="reram-muted" style={{ marginTop: '0.4rem' }}>
          Sanitized preview note: {redactReraNote(summary || '(empty)', { max: 140, multiline: false })}
        </p>

        <div className="reram-actions">
          <button type="submit" className="reram-btn">
            Generate sanitized report draft
          </button>
        </div>
      </form>

      {result && !result.ok && (
        <div className="reram-banner reram-banner--danger" role="alert" style={{ marginTop: '0.75rem' }}>
          <ul className="reram-error-list">
            {result.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {result && result.ok && (
        <div style={{ marginTop: '1rem' }} role="status" aria-live="polite">
          <p className="reram-banner reram-banner--success">
            Sanitized correction draft ready (nothing was submitted automatically).
          </p>
          <pre className="reram-draft-pre">{result.draftText}</pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel({ heading, intro }) {
  return (
    <section className="reram-panel" aria-labelledby="reram-glossary-heading">
      <h2 id="reram-glossary-heading">{heading}</h2>
      <p className="reram-muted">{intro}</p>
      <div className="reram-grid reram-grid--2">
        {RERA_GLOSSARY.map((item) => (
          <article key={item.term} className="reram-card">
            <h3 style={{ marginTop: 0 }}>{item.term}</h3>
            <p style={{ marginBottom: 0 }}>{item.plain}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
