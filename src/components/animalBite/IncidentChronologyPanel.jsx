import { useState } from 'react';
import { EVIDENCE_CHECKLIST_ITEMS } from '../../data/animalBiteReferralData.js';
import {
  calculateChecklistProgress,
  createLocalDate,
  detectDuplicateChronologyEntry,
  detectSensitiveData,
} from '../../services/animalBiteReferralService.js';

export default function IncidentChronologyPanel({
  checked,
  onToggleCheck,
  chronology,
  onAddEntry,
  onRemoveEntry,
  copy,
  lang,
}) {
  const [entryText, setEntryText] = useState('');
  const [entryDate, setEntryDate] = useState(() => createLocalDate());
  const [entryCategory, setEntryCategory] = useState('medical_referral');
  const [feedback, setFeedback] = useState('');

  const progress = calculateChecklistProgress(checked);
  const liveSensitive = detectSensitiveData(entryText);

  function handleAdd(event) {
    event.preventDefault();
    const trimmed = entryText.trim();
    if (!trimmed) {
      setFeedback('Write a short non-sensitive note before adding it.');
      return;
    }
    if (trimmed.length > 180) {
      setFeedback('Keep each chronology entry under 180 characters.');
      return;
    }
    const dup = detectDuplicateChronologyEntry({ text: trimmed, date: entryDate }, chronology);
    if (dup) {
      setFeedback('Duplicate entry detected for the same date. Edit the note or use a different date.');
      return;
    }
    const result = onAddEntry({ text: trimmed, date: entryDate, category: entryCategory });
    if (result?.redactedTypes?.length) {
      setFeedback(
        `Entry saved with automatic redaction (${result.redactedTypes.join(', ')}). Marked as user-entered note.`
      );
    } else {
      setFeedback('Entry added to your local chronology (NOT an official case status).');
    }
    setEntryText('');
  }

  return (
    <div className="abr-stack">
      <section className="abr-panel" aria-labelledby="abr-checklist-heading">
        <div className="abr-section-head">
          <span className="abr-eyebrow">{lang === 'hi' ? 'चरण दो' : 'Step two · Required vs optional'}</span>
          <h2 id="abr-checklist-heading">
            {lang === 'hi' ? 'साक्ष्य और कार्रवाई सूची' : 'Action & evidence checklist'}
          </h2>
          <p>
            Required items cover immediate safety and official verification; optional items support follow-up access needs.
          </p>
        </div>

        <div className="abr-progress-wrap">
          <div className="abr-progress-copy">
            <span>Checklist completion</span>
            <strong>{progress.percent}%</strong>
          </div>
          <div
            className="abr-progress-track"
            role="progressbar"
            aria-label="Checklist completion"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={progress.percent}
          >
            <span style={{ width: `${progress.percent}%` }} />
          </div>
          <p className="abr-muted-note">
            Required: {progress.requiredCompleted}/{progress.requiredTotal} · Optional: {progress.optionalCompleted}/{progress.optionalTotal}
          </p>
        </div>

        <div className="abr-check-list">
          {EVIDENCE_CHECKLIST_ITEMS.map((item, index) => {
            const isChecked = Boolean(checked[item.id] ?? checked[index]);
            return (
              <label
                key={item.id}
                className={isChecked ? 'abr-check is-complete' : 'abr-check'}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggleCheck(item.id, index)}
                />
                <span className="abr-check-mark" aria-hidden="true">
                  {isChecked ? '✓' : ''}
                </span>
                <span className="abr-check-copy">
                  <span className="abr-check-title-row">
                    <strong>{item.label[lang] || item.label.en}</strong>
                    <span className={item.required ? 'abr-badge is-required' : 'abr-badge is-optional'}>
                      {item.required ? 'Required' : 'Optional'}
                    </span>
                  </span>
                  <small>{item.hint[lang] || item.hint.en}</small>
                </span>
              </label>
            );
          })}
        </div>
      </section>

      <section className="abr-panel" aria-labelledby="abr-chronology-heading">
        <div className="abr-section-head">
          <span className="abr-eyebrow">{copy.userNoteBadge}</span>
          <h2 id="abr-chronology-heading">
            {lang === 'hi' ? 'गोपनीयता-सुरक्षित घटनाक्रम' : 'Privacy-safe incident chronology'}
          </h2>
          <p>
            Every entry below is strictly a <strong>user-entered note</strong> stored locally on this device. It is never displayed as official case status, verification, or authority acknowledgement.
          </p>
        </div>

        <form className="abr-chronology-form abr-no-print" onSubmit={handleAdd}>
          <div className="abr-grid">
            <label htmlFor="abr-entry-date">
              Event date
              <input
                id="abr-entry-date"
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
              />
            </label>
            <label htmlFor="abr-entry-category">
              Category
              <select
                id="abr-entry-category"
                value={entryCategory}
                onChange={(e) => setEntryCategory(e.target.value)}
              >
                <option value="medical_referral">Health facility visit / call</option>
                <option value="municipal_contact">Municipal desk contact</option>
                <option value="evidence_note">Non-sensitive evidence note</option>
                <option value="followup">Follow-up reminder</option>
              </select>
            </label>
          </div>

          <label htmlFor="abr-entry-text">
            New chronology note (max 180 chars)
            <textarea
              id="abr-entry-text"
              rows={2}
              maxLength={180}
              value={entryText}
              onChange={(e) => setEntryText(e.target.value)}
              placeholder="Example: Called District Hospital helpdesk; asked where bite-care OPD reports."
            />
          </label>

          {liveSensitive.length > 0 ? (
            <p className="abr-error" role="alert">
              Sensitive pattern detected ({liveSensitive.join(', ')}). It will be redacted automatically if you add this note.
            </p>
          ) : null}

          <div className="abr-actions">
            <button type="submit" className="abr-btn">Add chronology entry</button>
          </div>
          {feedback ? (
            <p className="abr-status-line" role="status" aria-live="polite">{feedback}</p>
          ) : null}
        </form>

        <div className="abr-timeline" aria-live="polite">
          {chronology.length ? (
            chronology.map((entry) => (
              <article className="abr-timeline-entry" key={entry.id}>
                <div>
                  <div className="abr-badge-row">
                    <span className="abr-badge is-user-note">{copy.userNoteBadge}</span>
                    <small>{entry.date}</small>
                  </div>
                  <p>{entry.text}</p>
                  {entry.redactedTypes?.length > 0 ? (
                    <small className="abr-muted-note">
                      Auto-redacted: {entry.redactedTypes.join(', ')}
                    </small>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="abr-btn secondary abr-no-print"
                  onClick={() => onRemoveEntry(entry.id)}
                  aria-label="Remove chronology entry"
                >
                  Remove
                </button>
              </article>
            ))
          ) : (
            <div className="abr-empty">
              No chronology entries yet. Add dates and short summaries of facility calls or municipal contacts.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
