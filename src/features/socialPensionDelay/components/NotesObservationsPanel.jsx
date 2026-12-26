import { useState } from 'react';
import { detectSensitiveInput, kinds } from '../case.js';
import ProvenanceBadge from './ProvenanceBadge.jsx';
import SectionCard from './SectionCard.jsx';

export default function NotesObservationsPanel({ notes, onAddNote, onRemoveNote }) {
  const [kind, setKind] = useState(kinds[0]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const livePrivacy = text ? detectSensitiveInput(text, { strictNoDigits: true }) : { blocked: false, message: '' };
  const personalNotes = notes.filter((note) => note.kind === 'Personal note');
  const communityObservations = notes.filter((note) => note.kind === 'Community observation');

  function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setStatusMessage('');
    if (livePrivacy.blocked) {
      setError(livePrivacy.message);
      return;
    }
    try {
      onAddNote({ kind, text });
      setText('');
      setStatusMessage(`Saved ${kind.toLowerCase()} locally.`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <SectionCard
      id="spd-notes-heading"
      kicker="04 · Personal notes vs. community observations"
      title="Separate private reminders from community reports"
      badge={<ProvenanceBadge tone="community_observation" text="Unverified · distinct from official records" />}
    >
      <p className="spd-muted">
        Keep personal reminders and anecdotal community observations clearly separated from official records. Never enter numbers, links, Aadhaar, PAN, phone numbers, emails, OTPs, or credentials.
      </p>

      <form className="spd-note-form" onSubmit={handleSubmit}>
        <div className="spd-fields">
          <label className="spd-field">
            <span>Record type</span>
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              {kinds.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="spd-field spd-wide">
            <span>Brief non-sensitive reminder (max 240 chars, letters/words only — no numbers or links)</span>
            <textarea
              maxLength={240}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setError('');
              }}
              placeholder="e.g. Ask verification office whether enquiry report was forwarded to district office"
            />
          </label>
        </div>

        {(livePrivacy.blocked || error) && (
          <p className="spd-alert spd-alert--error" role="alert">
            {error || livePrivacy.message}
          </p>
        )}

        <div className="spd-inline-actions">
          <button type="submit" disabled={livePrivacy.blocked || !text.trim()}>
            Save {kind.toLowerCase()}
          </button>
          <span className="spd-muted" role="status" aria-live="polite">
            {statusMessage}
          </span>
        </div>
      </form>

      <div className="spd-two-col">
        <div className="spd-subpanel">
          <div className="spd-subpanel-head">
            <h3>Personal notes ({personalNotes.length})</h3>
            <ProvenanceBadge tone="personal_note" />
          </div>
          {personalNotes.length === 0 ? (
            <p className="spd-empty-inline">No personal notes added yet.</p>
          ) : (
            <ul className="spd-note-list">
              {personalNotes.map((note) => {
                const origIndex = Number.isInteger(note.index) ? note.index : notes.indexOf(note);
                return (
                  <li key={`personal-${origIndex}-${note.day}`} className="spd-note-item">
                    <div>
                      <small>{note.day}</small>
                      <p>{note.text}</p>
                    </div>
                    <button
                      type="button"
                      className="spd-btn-link"
                      aria-label={`Remove personal note from ${note.day}`}
                      onClick={() => onRemoveNote(origIndex)}
                    >
                      Remove
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="spd-subpanel">
          <div className="spd-subpanel-head">
            <h3>Community observations ({communityObservations.length})</h3>
            <ProvenanceBadge tone="community_observation" />
          </div>
          <p className="spd-muted">
            Observations from other residents are unverified anecdotes, not official findings or department rules.
          </p>
          {communityObservations.length === 0 ? (
            <p className="spd-empty-inline">No community observations recorded.</p>
          ) : (
            <ul className="spd-note-list">
              {communityObservations.map((note) => {
                const origIndex = Number.isInteger(note.index) ? note.index : notes.indexOf(note);
                return (
                  <li key={`community-${origIndex}-${note.day}`} className="spd-note-item spd-note-item--community">
                    <div>
                      <small>{note.day} · Unverified community report</small>
                      <p>{note.text}</p>
                    </div>
                    <button
                      type="button"
                      className="spd-btn-link"
                      aria-label={`Remove community observation from ${note.day}`}
                      onClick={() => onRemoveNote(origIndex)}
                    >
                      Remove
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </SectionCard>
  );
}
