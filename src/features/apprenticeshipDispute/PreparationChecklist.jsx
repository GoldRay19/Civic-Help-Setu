import { useRef, useState } from 'react';
import {
  assessFreshness,
  formatCitation,
  jurisdictions,
  todayIso,
} from './catalog';
import {
  allowedFieldOptions,
  appendStatusEvent,
  blankDraft,
  buildGuidanceChecks,
  buildPrintableSummary,
  documentCategories,
  exportChecklistFile,
  MAX_IMPORT_BYTES,
  MAX_PRIVATE_NOTE_LENGTH,
  milestoneStatuses,
  processStages,
  sortHistoryEvents,
  validateImportedDraft,
  validatePrivateText,
  validateWorkspaceDraft,
} from './workspaceModel';

const fieldLabels = {
  issueCategory: 'Issue category',
  schemeTrack: 'Scheme / contract track',
  contractStatus: 'Contract status',
  attendanceStatus: 'Attendance status',
  stipendStatus: 'Stipend status',
};

const dateLabels = {
  disputeStartDate: 'Dispute start date',
  noticeDate: 'Relevant notice date (optional)',
  lastFollowUpDate: 'Last follow-up date (optional)',
};

export default function PreparationChecklist({ rows, reviews, jurisdiction }) {
  const importAttemptRef = useRef(0);
  const [drafts, setDrafts] = useState({});
  const [confirmedText, setConfirmedText] = useState('');
  const [feedback, setFeedback] = useState({ type: 'status', text: '' });
  const [eventForm, setEventForm] = useState({
    date: todayIso(),
    stage: processStages[0],
    status: milestoneStatuses[1],
    summary: '',
  });
  const [eventError, setEventError] = useState('');

  if (!Object.hasOwn(jurisdictions, jurisdiction)) {
    return (
      <section className="appdis-panel appdis-panel-unavailable" aria-labelledby="checklist-heading">
        <h2 id="checklist-heading">Preparation checklist &amp; private notes</h2>
        <p>
          Select a covered jurisdiction (National baseline, Maharashtra, Tamil Nadu, Karnataka, or
          Uttar Pradesh) to start a structured, privacy-safe preparation checklist.
        </p>
      </section>
    );
  }

  const draft = drafts[jurisdiction] || {
    ...blankDraft,
    jurisdiction,
    documents: [],
    statusHistory: [],
  };

  const officialCitations = rows
    .filter((row) => row.jurisdiction === jurisdiction)
    .map((row) => formatCitation(row, assessFreshness(row, reviews[row.id])));

  const noteValidation = validatePrivateText(draft.privateNote);
  const draftError = validateWorkspaceDraft(draft);
  const guidanceHints = buildGuidanceChecks(draft);
  const summaryText = buildPrintableSummary(draft, officialCitations);
  const isReviewed = !draftError && confirmedText === summaryText;
  const sortedHistory = sortHistoryEvents(draft.statusHistory);

  function updateDraft(patch) {
    importAttemptRef.current += 1;
    setDrafts((previous) => ({
      ...previous,
      [jurisdiction]: {
        ...draft,
        ...patch,
      },
    }));
    setConfirmedText('');
    setFeedback({ type: 'status', text: '' });
  }

  function handleAddEvent(event) {
    event.preventDefault();
    try {
      const nextHistory = appendStatusEvent(draft.statusHistory, eventForm);
      updateDraft({ statusHistory: nextHistory });
      setEventError('');
      setEventForm((previous) => ({ ...previous, summary: '' }));
      setFeedback({ type: 'status', text: 'Status history event added locally.' });
    } catch (err) {
      setEventError(err.message);
    }
  }

  function handleRemoveEvent(targetIndex) {
    const nextHistory = sortedHistory.filter((_, idx) => idx !== targetIndex);
    updateDraft({ statusHistory: nextHistory });
    setFeedback({ type: 'status', text: 'Status history event removed locally.' });
  }

  async function handleImport(event) {
    const attempt = ++importAttemptRef.current;
    const input = event.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (
      !file.name.toLowerCase().endsWith('.json') ||
      file.size > MAX_IMPORT_BYTES ||
      !['application/json', ''].includes(file.type)
    ) {
      setFeedback({
        type: 'alert',
        text: 'Cannot import file. Choose a JSON checklist up to 16 KiB.',
      });
      return;
    }

    try {
      const text = await file.text();
      if (attempt !== importAttemptRef.current || !input.isConnected) return;
      const result = validateImportedDraft(text, jurisdiction);
      if (!result.ok) {
        setFeedback({ type: 'alert', text: result.error });
        return;
      }
      updateDraft(result.draft);
      setFeedback({
        type: 'status',
        text: 'Checklist imported without external references or prior approval. Review fresh sources before exporting.',
      });
    } catch {
      setFeedback({ type: 'alert', text: 'Could not read the selected checklist file.' });
    }
  }

  function handleClearDrafts() {
    importAttemptRef.current += 1;
    setDrafts({});
    setConfirmedText('');
    setEventError('');
    setFeedback({ type: 'status', text: 'All local drafts and private notes cleared.' });
  }

  function handlePrint() {
    if (!isReviewed) return;
    window.print();
  }

  return (
    <div className="appdis-checklist-group">
      <section
        className="appdis-panel appdis-layer-observations"
        aria-labelledby="observations-heading"
        data-layer="resident-observations"
      >
        <div className="appdis-layer-badge appdis-badge-observation">
          Resident observations · unverified user entries
        </div>
        <h2 id="observations-heading">
          Prepare dispute observations · {jurisdictions[jurisdiction]}
        </h2>
        <p className="appdis-muted">
          These fields stay in memory in this browser tab until you leave or clear them. They are
          never treated as official findings or submitted to any authority.
        </p>

        <div className="appdis-grid">
          {Object.entries(fieldLabels).map(([key, label]) => (
            <label key={key} className="appdis-field">
              <span>{label}</span>
              <select
                value={draft[key]}
                onChange={(e) => updateDraft({ [key]: e.target.value })}
              >
                {allowedFieldOptions[key].map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
          ))}

          {Object.entries(dateLabels).map(([key, label]) => (
            <label key={key} className="appdis-field">
              <span>{label}</span>
              <input
                type="date"
                max={todayIso()}
                value={draft[key]}
                onChange={(e) => updateDraft({ [key]: e.target.value })}
              />
            </label>
          ))}
        </div>

        <fieldset className="appdis-fieldset">
          <legend>Document categories assembled (keep originals private)</legend>
          <div className="appdis-checkbox-list">
            {documentCategories.map((item) => (
              <label key={item} className="appdis-checkbox-row">
                <input
                  type="checkbox"
                  checked={draft.documents.includes(item)}
                  onChange={(e) =>
                    updateDraft({
                      documents: e.target.checked
                        ? [...draft.documents, item]
                        : draft.documents.filter((doc) => doc !== item),
                    })
                  }
                />
                <span>{item}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section
        className="appdis-panel appdis-layer-observations"
        aria-labelledby="history-heading"
        data-layer="status-history"
      >
        <div className="appdis-layer-badge appdis-badge-observation">
          Process stages &amp; follow-up milestones
        </div>
        <h2 id="history-heading">Status history timeline</h2>
        <p className="appdis-muted">
          Track dates, process stages, and written responses without entering phone numbers, emails,
          account numbers, or ticket passwords.
        </p>

        <form className="appdis-history-form" onSubmit={handleAddEvent}>
          <div className="appdis-grid">
            <label className="appdis-field">
              <span>Event date</span>
              <input
                type="date"
                max={todayIso()}
                value={eventForm.date}
                onChange={(e) => setEventForm((prev) => ({ ...prev, date: e.target.value }))}
              />
            </label>
            <label className="appdis-field">
              <span>Process stage</span>
              <select
                value={eventForm.stage}
                onChange={(e) => setEventForm((prev) => ({ ...prev, stage: e.target.value }))}
              >
                {processStages.map((stage) => (
                  <option key={stage} value={stage}>
                    {stage}
                  </option>
                ))}
              </select>
            </label>
            <label className="appdis-field">
              <span>Milestone status</span>
              <select
                value={eventForm.status}
                onChange={(e) => setEventForm((prev) => ({ ...prev, status: e.target.value }))}
              >
                {milestoneStatuses.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="appdis-field">
            <span>Short factual event note (no sensitive IDs or contact details)</span>
            <input
              type="text"
              maxLength={200}
              value={eventForm.summary}
              placeholder="Example: Requested month-wise attendance check in writing"
              onChange={(e) => setEventForm((prev) => ({ ...prev, summary: e.target.value }))}
            />
          </label>
          <button type="submit" className="appdis-btn appdis-btn-secondary">
            Add status event
          </button>
          {eventError && (
            <p role="alert" className="appdis-alert">
              {eventError}
            </p>
          )}
        </form>

        {sortedHistory.length === 0 ? (
          <p className="appdis-empty-inline">
            No status history events recorded yet for {jurisdictions[jurisdiction]}.
          </p>
        ) : (
          <ol className="appdis-timeline" aria-label="Recorded status history">
            {sortedHistory.map((item, idx) => (
              <li key={`${item.date}-${item.stage}-${item.status}-${item.summary}`} className="appdis-timeline-item">
                <div>
                  <strong>{item.date}</strong> · <span>{item.stage}</span> ·{' '}
                  <span className="appdis-chip">{item.status}</span>
                  <p>{item.summary}</p>
                </div>
                <button
                  type="button"
                  className="appdis-btn appdis-btn-ghost"
                  onClick={() => handleRemoveEvent(idx)}
                  aria-label={`Remove status event on ${item.date} for ${item.stage}`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section
        className="appdis-panel appdis-layer-private"
        aria-labelledby="private-notes-heading"
        data-layer="private-notes"
      >
        <div className="appdis-layer-badge appdis-badge-private">
          Private notes · local only, never uploaded
        </div>
        <h2 id="private-notes-heading">Private preparation note</h2>
        <p id="private-note-guidance" className="appdis-muted">
          Do not enter passwords, OTPs, PINs, Aadhaar, PAN, IFSC, UPI handles, bank account numbers,
          phone numbers, or email addresses. Private notes are never sent to Civic Help Setu or
          moderators.
        </p>

        <label className="appdis-field">
          <span>Your private summary ({draft.privateNote.length}/{MAX_PRIVATE_NOTE_LENGTH} characters)</span>
          <textarea
            rows={4}
            maxLength={MAX_PRIVATE_NOTE_LENGTH}
            value={draft.privateNote}
            aria-describedby="private-note-guidance private-note-status"
            aria-invalid={!noteValidation.clean}
            onChange={(e) => updateDraft({ privateNote: e.target.value })}
          />
        </label>

        <div id="private-note-status">
          {noteValidation.clean ? (
            <p role="status" className="appdis-ok">
              Privacy check passed — no blocked credentials or identity patterns detected.
            </p>
          ) : (
            <ul role="alert" className="appdis-alert-list">
              {noteValidation.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section
        className="appdis-panel appdis-export-panel"
        aria-labelledby="export-heading"
        data-reviewed={isReviewed}
      >
        <h2 id="export-heading">Preparation checks, review &amp; export</h2>

        {draftError && (
          <p role="alert" className="appdis-alert">
            Cannot export yet: {draftError}
          </p>
        )}

        <ul className="appdis-hint-list" aria-label="Preparation flags">
          {guidanceHints.map((hint) => (
            <li key={hint}>{hint}</li>
          ))}
        </ul>

        {!draftError && (
          <pre
            className="appdis-preview"
            aria-label="Printable checklist preview"
            onCopy={(e) => {
              if (!isReviewed) e.preventDefault();
            }}
          >
            {summaryText}
          </pre>
        )}

        <p className="appdis-muted">
          Exported files are readable by anyone with access to your device. Review carefully and
          delete copies when no longer needed.
        </p>

        <label className="appdis-checkbox-row appdis-review-gate">
          <input
            type="checkbox"
            disabled={Boolean(draftError)}
            checked={isReviewed}
            onChange={(e) => setConfirmedText(e.target.checked ? summaryText : '')}
          />
          <span>
            I reviewed the official disclosures, observations, and private notes, and confirmed no
            sensitive credentials or identity numbers are included.
          </span>
        </label>

        <div className="appdis-actions">
          <button
            type="button"
            className="appdis-btn"
            disabled={!isReviewed}
            onClick={() =>
              exportChecklistFile(
                summaryText,
                `apprenticeship-dispute-checklist-${jurisdiction.toLowerCase()}.txt`,
                'text/plain',
              )
            }
          >
            Download TXT summary
          </button>
          <button
            type="button"
            className="appdis-btn"
            disabled={!isReviewed}
            onClick={() =>
              exportChecklistFile(
                JSON.stringify({ ...draft, officialReferences: officialCitations }, null, 2),
                `apprenticeship-dispute-checklist-${jurisdiction.toLowerCase()}.json`,
                'application/json',
              )
            }
          >
            Export JSON checklist
          </button>
          <button
            type="button"
            className="appdis-btn appdis-btn-secondary"
            disabled={!isReviewed}
            onClick={handlePrint}
          >
            Print checklist
          </button>
          <button
            type="button"
            className="appdis-btn appdis-btn-danger"
            onClick={handleClearDrafts}
          >
            Clear all drafts
          </button>
        </div>

        <label className="appdis-field appdis-import-field">
          <span>Restore a saved JSON checklist for {jurisdictions[jurisdiction]}</span>
          <input
            key={jurisdiction}
            type="file"
            accept=".json,application/json"
            onChange={handleImport}
          />
        </label>

        {feedback.text && (
          <p role={feedback.type} className={feedback.type === 'alert' ? 'appdis-alert' : 'appdis-status-msg'}>
            {feedback.text}
          </p>
        )}
      </section>
    </div>
  );
}
