import { useState, useRef } from 'react';
import {
  JURISDICTIONS,
  AUTHORITIES,
  buildCitation,
  sourceStatus,
  today,
} from './catalog.js';
import {
  CHANNELS,
  DOCUMENT_DEPENDENCIES,
  MILESTONE_KINDS,
  NOTICE_TYPES,
  buildJsonExport,
  buildTextSummary,
  computeFollowUp,
  createEmptyDraft,
  recoverDraft,
  validateDraft,
} from './workflow.js';
import { downloadTextFile, readChecklistJsonFile } from './files.js';

export default function ChecklistPanel({
  rows,
  reviews,
  jurisdiction,
  referenceDate = today(),
}) {
  const activeArea = Object.hasOwn(JURISDICTIONS, jurisdiction) ? jurisdiction : '';
  const [drafts, setDrafts] = useState({});
  const [newDate, setNewDate] = useState(referenceDate);
  const [newKindId, setNewKindId] = useState('community_obs');
  const [newNote, setNewNote] = useState('');
  const [includePrivate, setIncludePrivate] = useState(false);
  const [reviewedText, setReviewedText] = useState('');
  const [feedback, setFeedback] = useState({ type: 'info', text: '' });
  const nextSeq = useRef(2);
  const fileInputRef = useRef(null);

  if (!activeArea) {
    return (
      <section className="rsa-panel rsa-panel-private" aria-labelledby="rsa-planner-empty-heading">
        <h2 id="rsa-planner-empty-heading">Follow-up checklist &amp; enquiry planner</h2>
        <p>
          Select a supported jurisdiction (National, Maharashtra, or Tamil Nadu) above to organize
          document dependencies, milestones, status history, and a printable checklist.
        </p>
      </section>
    );
  }

  const draft = drafts[activeArea] || createEmptyDraft(activeArea, referenceDate);

  const citations = rows
    .filter((r) => r.jurisdiction === activeArea || (activeArea !== 'IN-NAT' && r.jurisdiction === 'IN-NAT'))
    .map((r) => buildCitation(r, sourceStatus(r, reviews[r.id]?.state, referenceDate)));

  const validationError = validateDraft(draft, referenceDate);
  const followUp = computeFollowUp(draft, referenceDate);
  const summaryText = buildTextSummary(draft, citations, {
    includePrivateNotes: includePrivate,
    referenceDate,
  });
  const isReviewed = !validationError && reviewedText === summaryText;

  function updateDraft(patch) {
    const nextDraft = { ...draft, ...patch };
    setDrafts((prev) => ({ ...prev, [activeArea]: nextDraft }));
    setReviewedText('');
    setFeedback({ type: 'info', text: '' });
  }

  function toggleDependency(dep, checked) {
    const nextDeps = checked
      ? [...new Set([...draft.checkedDependencies, dep])]
      : draft.checkedDependencies.filter((item) => item !== dep);
    updateDraft({ checkedDependencies: nextDeps });
  }

  function handleAddMilestone(e) {
    e.preventDefault();
    const candidate = {
      id: `ms-${nextSeq.current++}`,
      date: newDate,
      kindId: newKindId,
      note: newNote.trim(),
    };
    const nextMilestones = [...draft.milestones, candidate];
    const err = validateDraft({ ...draft, milestones: nextMilestones }, referenceDate);
    if (err) {
      setFeedback({ type: 'error', text: err });
      return;
    }
    updateDraft({ milestones: nextMilestones });
    setNewNote('');
    setFeedback({ type: 'info', text: 'Timeline entry added to local draft.' });
  }

  function handleRemoveMilestone(id) {
    if (draft.milestones.length <= 1) {
      setFeedback({ type: 'error', text: 'Keep at least one entry in the timeline.' });
      return;
    }
    updateDraft({ milestones: draft.milestones.filter((m) => m.id !== id) });
    setFeedback({ type: 'info', text: 'Timeline entry removed.' });
  }

  async function handleRestoreFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = await readChecklistJsonFile(file);
      const restored = recoverDraft(parsed, activeArea, referenceDate);
      setDrafts((prev) => ({ ...prev, [activeArea]: restored }));
      setReviewedText('');
      setFeedback({
        type: 'info',
        text: 'Checklist restored locally. Re-check current official sources before exporting.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Unable to restore checklist file.',
      });
    }
  }

  function handleClearDraft() {
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[activeArea];
      return next;
    });
    setReviewedText('');
    setIncludePrivate(false);
    setNewNote('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    setFeedback({ type: 'info', text: 'Local draft cleared for this jurisdiction.' });
  }

  return (
    <section
      className="rsa-panel rsa-panel-private"
      data-reviewed={isReviewed}
      aria-labelledby="rsa-planner-heading"
    >
      <div className="rsa-section-tag">Local preparation workspace · nothing is uploaded</div>
      <h2 id="rsa-planner-heading">
        Enquiry &amp; corrective-work follow-up planner · {JURISDICTIONS[activeArea]}
      </h2>
      <p>
        Draft stays in this browser session only. Do <strong>not</strong> enter passwords, OTPs,
        full identity numbers (Aadhaar, PAN, passport, driving licence), vehicle plates, phone
        numbers, email addresses, or crash-victim details.
      </p>

      <div className="rsa-grid rsa-no-print">
        <label htmlFor="rsa-authority-select">
          Responsible authority for enquiry
          <select
            id="rsa-authority-select"
            value={draft.authorityId}
            onChange={(e) => updateDraft({ authorityId: e.target.value })}
          >
            {Object.entries(AUTHORITIES).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label htmlFor="rsa-notice-select">
          Notice or record type
          <select
            id="rsa-notice-select"
            value={draft.noticeType}
            onChange={(e) => updateDraft({ noticeType: e.target.value })}
          >
            {NOTICE_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>

        <label htmlFor="rsa-corridor-input">
          Public corridor / junction label (no addresses)
          <input
            id="rsa-corridor-input"
            type="text"
            maxLength={120}
            value={draft.corridorLabel}
            onChange={(e) => updateDraft({ corridorLabel: e.target.value })}
            placeholder="e.g. Ring Road / Main Junction km 4"
          />
        </label>

        <label htmlFor="rsa-ack-input">
          Acknowledgement reference label (short/masked)
          <input
            id="rsa-ack-input"
            type="text"
            maxLength={40}
            value={draft.ackRef}
            onChange={(e) => updateDraft({ ackRef: e.target.value })}
            placeholder="e.g. ACK-2026-01 (optional)"
          />
        </label>
      </div>

      <fieldset className="rsa-fieldset rsa-no-print">
        <legend>Document dependencies ({draft.checkedDependencies.length}/{DOCUMENT_DEPENDENCIES.length} checked)</legend>
        {DOCUMENT_DEPENDENCIES.map((dep) => (
          <label key={dep} className="rsa-check-row">
            <input
              type="checkbox"
              checked={draft.checkedDependencies.includes(dep)}
              onChange={(e) => toggleDependency(dep, e.target.checked)}
            />
            <span>{dep}</span>
          </label>
        ))}
      </fieldset>

      <div className="rsa-split-channels">
        <section
          className="rsa-channel-box rsa-channel-official"
          aria-labelledby="rsa-history-official-heading"
        >
          <h3 id="rsa-history-official-heading">
            Status history · Official public records ({followUp.counts.official})
          </h3>
          {followUp.history.filter((h) => h.channel === 'official_public').length === 0 ? (
            <p className="rsa-muted">No official record milestones logged yet.</p>
          ) : (
            <ol className="rsa-timeline">
              {followUp.history
                .filter((h) => h.channel === 'official_public')
                .map((item) => (
                  <li key={item.id}>
                    <strong>{item.date}</strong> · {item.label}
                    {item.note && <p>{item.note}</p>}
                    <button
                      type="button"
                      className="rsa-btn-link rsa-no-print"
                      aria-label={`Remove ${item.label} on ${item.date}`}
                      onClick={() => handleRemoveMilestone(item.id)}
                    >
                      Remove
                    </button>
                  </li>
                ))}
            </ol>
          )}
        </section>

        <section
          className="rsa-channel-box rsa-channel-community"
          aria-labelledby="rsa-history-community-heading"
        >
          <h3 id="rsa-history-community-heading">
            Community observations · Unverified ({followUp.counts.community})
          </h3>
          <p className="rsa-channel-note">
            Resident observations are unverified reports and are never presented as official audit
            findings or confirmed outcomes.
          </p>
          {followUp.history.filter((h) => h.channel === 'community_observation').length === 0 ? (
            <p className="rsa-muted">No unverified community observations logged.</p>
          ) : (
            <ol className="rsa-timeline">
              {followUp.history
                .filter((h) => h.channel === 'community_observation')
                .map((item) => (
                  <li key={item.id}>
                    <strong>{item.date}</strong> · {item.label}
                    {item.note && <p>{item.note}</p>}
                    <button
                      type="button"
                      className="rsa-btn-link rsa-no-print"
                      aria-label={`Remove ${item.label} on ${item.date}`}
                      onClick={() => handleRemoveMilestone(item.id)}
                    >
                      Remove
                    </button>
                  </li>
                ))}
            </ol>
          )}
        </section>
      </div>

      <section
        className="rsa-channel-box rsa-channel-private"
        aria-labelledby="rsa-private-notes-heading"
      >
        <h3 id="rsa-private-notes-heading">
          Private user note · Local only (excluded from exports by default)
        </h3>
        <label htmlFor="rsa-private-note-input" className="rsa-no-print">
          Personal preparation reminder (no sensitive IDs, phones, emails, OTPs, or victim info)
          <textarea
            id="rsa-private-note-input"
            rows={3}
            maxLength={600}
            value={draft.privateNote}
            onChange={(e) => updateDraft({ privateNote: e.target.value })}
            placeholder="Optional personal note kept out of default exports."
          />
        </label>
        {followUp.history.filter((h) => h.channel === 'private_note').length > 0 && (
          <ul className="rsa-timeline">
            {followUp.history
              .filter((h) => h.channel === 'private_note')
              .map((item) => (
                <li key={item.id}>
                  <strong>{item.date}</strong> · {item.label}
                  {item.note && <p>{item.note}</p>}
                  <button
                    type="button"
                    className="rsa-btn-link rsa-no-print"
                    aria-label={`Remove ${item.label} on ${item.date}`}
                    onClick={() => handleRemoveMilestone(item.id)}
                  >
                    Remove
                  </button>
                </li>
              ))}
          </ul>
        )}
      </section>

      <form className="rsa-milestone-form rsa-no-print" onSubmit={handleAddMilestone}>
        <h3>Add milestone or observation</h3>
        <div className="rsa-grid">
          <label htmlFor="rsa-ms-date">
            Date
            <input
              id="rsa-ms-date"
              type="date"
              max={referenceDate}
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
            />
          </label>
          <label htmlFor="rsa-ms-kind">
            Entry type &amp; channel
            <select
              id="rsa-ms-kind"
              value={newKindId}
              onChange={(e) => setNewKindId(e.target.value)}
            >
              {MILESTONE_KINDS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} ({CHANNELS[m.channel]})
                </option>
              ))}
            </select>
          </label>
        </div>
        <label htmlFor="rsa-ms-note">
          Neutral note (optional, max 300 chars)
          <input
            id="rsa-ms-note"
            type="text"
            maxLength={300}
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            placeholder="Describe published notice or condition without personal details"
          />
        </label>
        <button type="submit">Add timeline entry</button>
      </form>

      <div className="rsa-actions-box">
        <h3>Suggested follow-up actions</h3>
        <ul>
          {followUp.actions.map((action, idx) => (
            <li key={idx}>{action}</li>
          ))}
        </ul>
      </div>

      {validationError && (
        <p className="rsa-alert" role="alert">
          {validationError}
        </p>
      )}
      {feedback.text && (
        <p
          className={feedback.type === 'error' ? 'rsa-alert' : 'rsa-status'}
          role={feedback.type === 'error' ? 'alert' : 'status'}
        >
          {feedback.text}
        </p>
      )}

      <div className="rsa-export-box">
        <h3>Review, print &amp; export checklist</h3>
        <label className="rsa-check-row rsa-no-print">
          <input
            type="checkbox"
            checked={includePrivate}
            onChange={(e) => {
              setIncludePrivate(e.target.checked);
              setReviewedText('');
            }}
          />
          <span>Include private user notes in exported summary/JSON (off by default)</span>
        </label>

        {!validationError && (
          <pre
            className="rsa-preview"
            tabIndex={0}
            aria-label="Checklist export preview"
            onCopy={(e) => {
              if (!isReviewed) e.preventDefault();
            }}
          >
            {summaryText}
          </pre>
        )}

        <label className="rsa-check-row rsa-no-print">
          <input
            type="checkbox"
            disabled={Boolean(validationError)}
            checked={isReviewed}
            onChange={(e) => setReviewedText(e.target.checked ? summaryText : '')}
          />
          <span>
            I reviewed this checklist, confirmed no official outcome is assumed, and removed all
            sensitive or personal details.
          </span>
        </label>

        <div className="rsa-button-row rsa-no-print">
          <button
            type="button"
            disabled={!isReviewed}
            onClick={() =>
              downloadTextFile(summaryText, `road-safety-checklist-${activeArea.toLowerCase()}.txt`)
            }
          >
            Download summary (.txt)
          </button>
          <button
            type="button"
            disabled={!isReviewed}
            onClick={() =>
              downloadTextFile(
                buildJsonExport(draft, citations, {
                  includePrivateNotes: includePrivate,
                  referenceDate,
                }),
                `road-safety-checklist-${activeArea.toLowerCase()}.json`,
                'application/json;charset=utf-8',
              )
            }
          >
            Export checklist (.json)
          </button>
          <button
            type="button"
            disabled={!isReviewed}
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
          >
            Print checklist
          </button>
          <button type="button" className="rsa-btn-secondary" onClick={handleClearDraft}>
            Clear draft
          </button>
        </div>

        <label htmlFor="rsa-restore-input" className="rsa-no-print">
          Restore draft from saved checklist (.json)
          <input
            ref={fileInputRef}
            id="rsa-restore-input"
            type="file"
            accept=".json,application/json"
            onChange={handleRestoreFile}
          />
        </label>
      </div>
    </section>
  );
}
