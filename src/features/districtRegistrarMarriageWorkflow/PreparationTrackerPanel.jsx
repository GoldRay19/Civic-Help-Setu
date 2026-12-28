/**
 * @file PreparationTrackerPanel.jsx
 * @description Local-only, privacy-safe preparation tracker for Issue #6474.
 * Separates user-entered notes (`officiallyConfirmed: false`) and illustrative
 * sample fixtures (`isIllustrativeSample: true`) from official government records.
 */

import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DEFAULT_REFERENCE_DATE,
  LEGAL_FRAMEWORKS,
  SAMPLE_CASES,
  STATE_PROFILES,
  TRACKER_STAGES,
  WORKFLOW_TYPES,
} from './catalog.js';
import {
  buildPrivacySafeExportCsv,
  buildPrivacySafeExportJson,
  validatePreparationEntry,
} from './engine.js';

function triggerDownload(filename, content, mimeType) {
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

const INITIAL_DRAFT = {
  maskedReference: '',
  title: '',
  stateCode: 'DL',
  districtName: '',
  workflowType: 'correction',
  frameworkId: 'hindu_marriage_act',
  correctionType: 'clerical',
  stageId: 'gathering_documents',
  eventDate: '',
  sanitizedNotes: '',
};

export default function PreparationTrackerPanel({
  entries = [],
  onEntriesChange,
  onClearAll,
  recoveredFromCorruption = false,
  copy,
  asOfDate = DEFAULT_REFERENCE_DATE,
}) {
  const [draft, setDraft] = useState(INITIAL_DRAFT);
  const [errors, setErrors] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [statusMessage, setStatusMessage] = useState('');

  function handleAdd(event) {
    event.preventDefault();
    const stateObj = STATE_PROFILES.find((s) => s.code === draft.stateCode);
    const result = validatePreparationEntry(
      {
        ...draft,
        authorityName: stateObj ? stateObj.authorityName : 'District Registrar',
      },
      entries,
      asOfDate,
    );

    if (!result.valid) {
      setErrors(result.errors);
      setWarnings(result.warnings);
      setStatusMessage('');
      return;
    }

    const next = [result.entry, ...entries];
    onEntriesChange(next);
    setErrors([]);
    setWarnings(result.warnings);
    setStatusMessage(`Saved locally under ${result.entry.maskedReference} (not officially confirmed).`);
    setDraft(INITIAL_DRAFT);
  }

  function handleLoadSamples() {
    const existingRefs = new Set(entries.map((e) => e.maskedReference.toUpperCase()));
    const toAdd = SAMPLE_CASES.filter((s) => !existingRefs.has(s.maskedReference.toUpperCase()));
    if (toAdd.length === 0) {
      setStatusMessage('Illustrative sample entries are already loaded.');
      return;
    }
    onEntriesChange([...entries, ...toAdd]);
    setErrors([]);
    setStatusMessage(`Loaded ${toAdd.length} privacy-safe illustrative sample entries.`);
  }

  function handleDelete(id) {
    onEntriesChange(entries.filter((e) => e.id !== id));
    setStatusMessage('Removed local entry.');
  }

  function handleStageChange(id, stageId) {
    onEntriesChange(
      entries.map((e) =>
        e.id === id ? { ...e, stageId, lastUpdatedDate: asOfDate } : e,
      ),
    );
    setStatusMessage('Updated local preparation stage.');
  }

  function handleExportJson() {
    triggerDownload(
      'marriage-registrar-prep-masked.json',
      buildPrivacySafeExportJson(entries, asOfDate),
      'application/json',
    );
    setStatusMessage('Exported privacy-safe JSON.');
  }

  function handleExportCsv() {
    triggerDownload(
      'marriage-registrar-prep-masked.csv',
      buildPrivacySafeExportCsv(entries),
      'text/csv;charset=utf-8',
    );
    setStatusMessage('Exported privacy-safe CSV.');
  }

  return (
    <section aria-labelledby="drmw-tracker-heading">
      <div className="drmw-banner drmw-banner--privacy" role="note">
        <strong>Privacy-conscious local storage</strong>
        {copy.privacyBanner}
      </div>

      {recoveredFromCorruption && (
        <div className="drmw-banner drmw-banner--warning" role="status">
          <strong>Saved browser data could not be read</strong>
          Previous local data was corrupted or from an incompatible version and was safely reset.
        </div>
      )}

      <div className="drmw-card">
        <h2 id="drmw-tracker-heading">{copy.addEntryHeading}</h2>
        <form onSubmit={handleAdd} noValidate>
          <div className="drmw-grid">
            <div className="drmw-field">
              <label htmlFor="drmw-masked-ref">Masked reference (required)</label>
              <input
                id="drmw-masked-ref"
                type="text"
                value={draft.maskedReference}
                placeholder="DL-****-412"
                onChange={(e) => setDraft({ ...draft, maskedReference: e.target.value })}
              />
            </div>

            <div className="drmw-field">
              <label htmlFor="drmw-entry-title">Short non-sensitive title (required)</label>
              <input
                id="drmw-entry-title"
                type="text"
                value={draft.title}
                placeholder="Clerical typo check"
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </div>

            <div className="drmw-field">
              <label htmlFor="drmw-entry-state">State / UT</label>
              <select
                id="drmw-entry-state"
                value={draft.stateCode}
                onChange={(e) => setDraft({ ...draft, stateCode: e.target.value })}
              >
                {STATE_PROFILES.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="drmw-field">
              <label htmlFor="drmw-entry-district">District / Ward label</label>
              <input
                id="drmw-entry-district"
                type="text"
                value={draft.districtName}
                placeholder="e.g., South Delhi"
                onChange={(e) => setDraft({ ...draft, districtName: e.target.value })}
              />
            </div>

            <div className="drmw-field">
              <label htmlFor="drmw-entry-workflow">Workflow</label>
              <select
                id="drmw-entry-workflow"
                value={draft.workflowType}
                onChange={(e) => setDraft({ ...draft, workflowType: e.target.value })}
              >
                {WORKFLOW_TYPES.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="drmw-field">
              <label htmlFor="drmw-entry-framework">Legal framework</label>
              <select
                id="drmw-entry-framework"
                value={draft.frameworkId}
                onChange={(e) => setDraft({ ...draft, frameworkId: e.target.value })}
              >
                {LEGAL_FRAMEWORKS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="drmw-field">
              <label htmlFor="drmw-entry-stage">Current preparation stage</label>
              <select
                id="drmw-entry-stage"
                value={draft.stageId}
                onChange={(e) => setDraft({ ...draft, stageId: e.target.value })}
              >
                {TRACKER_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="drmw-field">
              <label htmlFor="drmw-entry-date">Marriage / Order date (optional)</label>
              <input
                id="drmw-entry-date"
                type="date"
                value={draft.eventDate}
                onChange={(e) => setDraft({ ...draft, eventDate: e.target.value })}
              />
            </div>
          </div>

          <div className="drmw-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="drmw-entry-notes">Notes (auto-redacts sensitive patterns)</label>
            <textarea
              id="drmw-entry-notes"
              rows={3}
              value={draft.sanitizedNotes}
              placeholder="Reminders only. Never enter raw IDs, phone numbers, OTPs, or full names."
              onChange={(e) => setDraft({ ...draft, sanitizedNotes: e.target.value })}
            />
          </div>

          {errors.length > 0 && (
            <div className="drmw-banner drmw-banner--error" role="alert" style={{ marginTop: '0.75rem' }}>
              <strong>Please fix the following before saving:</strong>
              <ul className="drmw-list">
                {errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {warnings.length > 0 && (
            <div className="drmw-banner drmw-banner--warning" role="status" style={{ marginTop: '0.75rem' }}>
              <strong>Privacy redaction applied:</strong>
              <ul className="drmw-list">
                {warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="drmw-btn-row" style={{ marginTop: '0.85rem' }}>
            <button type="submit" className="drmw-btn drmw-btn--primary">
              Save masked entry locally
            </button>
            <button type="button" className="drmw-btn" onClick={handleLoadSamples}>
              {copy.loadSamples}
            </button>
            {entries.length > 0 && (
              <>
                <button type="button" className="drmw-btn" onClick={handleExportJson}>
                  Export JSON
                </button>
                <button type="button" className="drmw-btn" onClick={handleExportCsv}>
                  Export CSV
                </button>
                <button type="button" className="drmw-btn drmw-btn--danger" onClick={onClearAll}>
                  {copy.clearAll}
                </button>
              </>
            )}
          </div>
        </form>
        {statusMessage && (
          <p role="status" aria-live="polite" className="drmw-meta" style={{ marginTop: '0.65rem' }}>
            {statusMessage}
          </p>
        )}
      </div>

      {entries.length === 0 ? (
        <EmptyState
          title={copy.noRecordsTitle}
          message={copy.noRecordsMessage}
          actionLabel={copy.loadSamples}
          onAction={handleLoadSamples}
          provenanceNote="Entries remain only in this browser and are never sent to a government portal."
        />
      ) : (
        <div className="drmw-card">
          <h3>Saved local entries ({entries.length})</h3>
          {entries.map((entry) => (
            <article key={entry.id} className="drmw-source-card">
              <div className="drmw-toolbar" style={{ marginBottom: '0.35rem' }}>
                <div>
                  <strong>{entry.title}</strong>{' '}
                  <span className="drmw-meta">({entry.maskedReference})</span>
                </div>
                <span
                  className={`drmw-badge ${
                    entry.isIllustrativeSample ? 'drmw-badge--sample' : 'drmw-badge--stale'
                  }`}
                >
                  {entry.isIllustrativeSample
                    ? 'Illustrative Sample · Not Official'
                    : 'User Entered · Not Officially Confirmed'}
                </span>
              </div>
              <p className="drmw-meta">
                State: {entry.stateCode} · District: {entry.districtName} · Workflow: {entry.workflowType}
                {entry.eventDate ? ` · Date: ${entry.eventDate}` : ''}
              </p>
              {entry.sanitizedNotes && <p style={{ margin: '0.4rem 0' }}>{entry.sanitizedNotes}</p>}
              <div className="drmw-toolbar" style={{ marginTop: '0.5rem', marginBottom: 0 }}>
                <div className="drmw-field" style={{ maxWidth: 320 }}>
                  <label htmlFor={`stage-${entry.id}`}>Stage</label>
                  <select
                    id={`stage-${entry.id}`}
                    value={entry.stageId}
                    onChange={(e) => handleStageChange(entry.id, e.target.value)}
                  >
                    {TRACKER_STAGES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  className="drmw-btn drmw-btn--danger"
                  onClick={() => handleDelete(entry.id)}
                >
                  Remove {entry.maskedReference}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
