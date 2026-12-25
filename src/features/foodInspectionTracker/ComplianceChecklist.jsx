import { useState, useRef } from 'react';
import { JURISDICTIONS } from './catalog.js';
import {
  CHECKLIST_STATUSES,
  DOC_STATES,
  addStatusHistoryEntry,
  toggleMilestone,
  setDocumentState,
  addFollowUpAction,
  toggleFollowUpAction,
  removeFollowUpAction,
  getSensitiveWarningsForState,
  buildExportJsonPayload,
  buildExportMarkdown,
  validateAndRestoreImport,
} from './trackerModel.js';

function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function ComplianceChecklist({
  state,
  onChange,
  onReset,
  records,
  selectedSource,
}) {
  const [statusNote, setStatusNote] = useState('');
  const [nextStatus, setNextStatus] = useState(state.status);
  const [actionLabel, setActionLabel] = useState('');
  const [actionDate, setActionDate] = useState('');
  const [feedback, setFeedback] = useState(null);
  const fileInputRef = useRef(null);

  const sensitiveWarnings = getSensitiveWarningsForState(state);
  const hasSensitive = sensitiveWarnings.length > 0;

  const handleFieldChange = (field, value) => {
    onChange({ ...state, [field]: value });
  };

  const handleSourceSelect = (sourceId) => {
    const match = records.find((r) => r.id === sourceId);
    onChange({
      ...state,
      selectedSourceId: sourceId,
      jurisdiction: match ? match.jurisdiction : state.jurisdiction,
    });
  };

  const handleRecordStatus = (event) => {
    event.preventDefault();
    try {
      const updated = addStatusHistoryEntry(state, nextStatus, statusNote);
      onChange(updated);
      setStatusNote('');
      setFeedback({ type: 'success', message: `Status history updated to "${nextStatus}".` });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const handleAddAction = (event) => {
    event.preventDefault();
    try {
      const updated = addFollowUpAction(state, actionLabel, actionDate);
      onChange(updated);
      setActionLabel('');
      setActionDate('');
      setFeedback({ type: 'success', message: 'Follow-up action added to your private local checklist.' });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const handleExportJson = () => {
    if (hasSensitive) {
      setFeedback({
        type: 'error',
        message: 'Remove detected sensitive fields before exporting a JSON file.',
      });
      return;
    }
    const payload = buildExportJsonPayload(state, selectedSource);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `food-safety-inspection-checklist-${stamp}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
    );
    setFeedback({ type: 'success', message: 'Exported private JSON checklist locally.' });
  };

  const handleExportMarkdown = () => {
    if (hasSensitive) {
      setFeedback({
        type: 'error',
        message: 'Remove detected sensitive fields before exporting a Markdown checklist.',
      });
      return;
    }
    const md = buildExportMarkdown(state, selectedSource);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `food-safety-inspection-checklist-${stamp}.md`,
      md,
      'text/markdown;charset=utf-8',
    );
    setFeedback({ type: 'success', message: 'Exported printable Markdown checklist locally.' });
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleImportFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const restored = validateAndRestoreImport(
        text,
        records.map((r) => r.id),
      );
      onChange(restored);
      setNextStatus(restored.status);
      setFeedback({
        type: 'success',
        message: 'Draft restored locally. Any imported verification flags were reset to unverified.',
      });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const completedMilestoneCount = (selectedSource?.milestones || []).filter((m) =>
    state.completedMilestones.includes(m.id),
  ).length;
  const totalMilestones = selectedSource?.milestones?.length || 0;

  return (
    <div className="fsit-panel" aria-labelledby="fsit-checklist-heading">
      <div className="fsit-filter-actions">
        <div>
          <span className="fsit-badge fsit-badge-private">Private User Notes &amp; Checklist (Local Only)</span>
          <h2 id="fsit-checklist-heading" style={{ margin: '0.45rem 0 0.25rem', fontSize: '1.2rem' }}>
            Enquiry &amp; Compliance Response Checklist
          </h2>
          <p className="fsit-muted" style={{ margin: 0 }}>
            Stored only in your browser&apos;s local storage. Nothing here is uploaded, sent to an authority, or
            treated as an official filing. Never enter passwords, OTPs, Aadhaar/PAN, or payment card numbers.
          </p>
        </div>
        <div className="fsit-toolbar fsit-no-print">
          <button type="button" className="fsit-btn" onClick={handlePrint}>
            Print Checklist
          </button>
          <button
            type="button"
            className="fsit-btn fsit-btn-primary"
            onClick={handleExportMarkdown}
            disabled={hasSensitive}
          >
            Export Markdown
          </button>
          <button
            type="button"
            className="fsit-btn"
            onClick={handleExportJson}
            disabled={hasSensitive}
          >
            Export JSON
          </button>
          <button type="button" className="fsit-btn fsit-btn-danger" onClick={onReset}>
            Reset Local Draft
          </button>
        </div>
      </div>

      {hasSensitive && (
        <div className="fsit-banner fsit-banner-error" role="alert">
          <div>
            <strong>Privacy protection alert:</strong> Possible sensitive information detected in{' '}
            {sensitiveWarnings
              .map((w) => `${w.field} (${w.items.map((i) => i.label).join(', ')})`)
              .join('; ')}
            . Exports are paused until removed.
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`fsit-banner ${feedback.type === 'error' ? 'fsit-banner-error' : 'fsit-banner-success'}`}
          role={feedback.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            className="fsit-btn fsit-no-print"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="fsit-filters">
        <div className="fsit-field">
          <label htmlFor="fsit-checklist-source">Official Reference Source</label>
          <select
            id="fsit-checklist-source"
            value={state.selectedSourceId}
            onChange={(e) => handleSourceSelect(e.target.value)}
          >
            {records.map((rec) => (
              <option key={rec.id} value={rec.id}>
                {rec.title} ({JURISDICTIONS[rec.jurisdiction] || rec.jurisdiction})
              </option>
            ))}
          </select>
        </div>

        <div className="fsit-field">
          <label htmlFor="fsit-enquiry-title">Enquiry Label (no sensitive data)</label>
          <input
            id="fsit-enquiry-title"
            type="text"
            value={state.enquiryTitle}
            maxLength={160}
            placeholder="e.g., Ward 12 bakery notice check"
            onChange={(e) => handleFieldChange('enquiryTitle', e.target.value)}
          />
        </div>

        <div className="fsit-field">
          <label htmlFor="fsit-notice-ref">Public Notice Reference (optional)</label>
          <input
            id="fsit-notice-ref"
            type="text"
            value={state.noticeReference}
            maxLength={80}
            placeholder="Public notice/circular ID only"
            onChange={(e) => handleFieldChange('noticeReference', e.target.value)}
          />
        </div>

        <div className="fsit-field">
          <label htmlFor="fsit-ack-ref">Acknowledgement Reference (optional)</label>
          <input
            id="fsit-ack-ref"
            type="text"
            value={state.acknowledgementRef}
            maxLength={80}
            placeholder="Official portal reference ID (not OTP)"
            onChange={(e) => handleFieldChange('acknowledgementRef', e.target.value)}
          />
        </div>
      </div>

      {selectedSource && (
        <div className="fsit-checklist-grid" style={{ marginBottom: '1rem' }}>
          <section className="fsit-subcard" aria-labelledby="fsit-deps-heading">
            <h3 id="fsit-deps-heading">Document Dependencies</h3>
            <p className="fsit-muted" style={{ margin: 0 }}>
              Non-sensitive items to review before using{' '}
              <strong>{selectedSource.title}</strong>.
            </p>
            {selectedSource.documentDependencies.map((dep) => {
              const current = state.documentChecklist[dep.id] || 'pending';
              return (
                <div className="fsit-doc-row" key={dep.id}>
                  <div style={{ flex: '1 1 170px' }}>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                      {dep.label}{' '}
                      {dep.required && <span className="fsit-badge fsit-badge-status">Recommended</span>}
                    </div>
                    <div className="fsit-muted">{dep.note}</div>
                  </div>
                  <select
                    aria-label={`Status for ${dep.label}`}
                    value={current}
                    onChange={(e) => onChange(setDocumentState(state, dep.id, e.target.value))}
                    style={{
                      border: '1px solid #94a3b8',
                      borderRadius: 6,
                      padding: '0.35rem 0.5rem',
                      fontSize: '0.82rem',
                      background: '#ffffff',
                    }}
                  >
                    {DOC_STATES.map((ds) => (
                      <option key={ds} value={ds}>
                        {ds === 'not_applicable' ? 'Not applicable' : ds === 'gathered' ? 'Gathered' : 'Pending'}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </section>

          <section className="fsit-subcard" aria-labelledby="fsit-milestones-heading">
            <h3 id="fsit-milestones-heading">
              Process Milestones ({completedMilestoneCount}/{totalMilestones})
            </h3>
            <p className="fsit-muted" style={{ margin: 0 }}>
              Track your preparation progress. Milestones do not indicate official processing speed.
            </p>
            {selectedSource.milestones.map((ms) => {
              const checked = state.completedMilestones.includes(ms.id);
              return (
                <div className="fsit-milestone-row" key={ms.id}>
                  <label className="fsit-checkbox-label" style={{ alignItems: 'flex-start' }}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onChange(toggleMilestone(state, ms.id))}
                    />
                    <span>
                      <strong>
                        Stage {ms.stage}: {ms.label}
                      </strong>
                      <br />
                      <span className="fsit-muted">{ms.description}</span>
                    </span>
                  </label>
                </div>
              );
            })}
          </section>
        </div>
      )}

      <div className="fsit-checklist-grid" style={{ marginBottom: '1rem' }}>
        <section className="fsit-subcard" aria-labelledby="fsit-actions-heading">
          <h3 id="fsit-actions-heading">Follow-Up Actions</h3>
          <form className="fsit-inline-form fsit-no-print" onSubmit={handleAddAction}>
            <div className="fsit-field">
              <label htmlFor="fsit-action-label">New follow-up action</label>
              <input
                id="fsit-action-label"
                type="text"
                value={actionLabel}
                maxLength={180}
                placeholder="e.g., Re-check official portal status"
                onChange={(e) => setActionLabel(e.target.value)}
              />
            </div>
            <div className="fsit-field" style={{ flex: '0 1 155px' }}>
              <label htmlFor="fsit-action-date">Target date (optional)</label>
              <input
                id="fsit-action-date"
                type="date"
                value={actionDate}
                onChange={(e) => setActionDate(e.target.value)}
              />
            </div>
            <button type="submit" className="fsit-btn fsit-btn-primary">
              Add Action
            </button>
          </form>

          {state.followUpActions.length === 0 ? (
            <p className="fsit-muted" style={{ margin: 0 }}>
              No follow-up actions recorded yet.
            </p>
          ) : (
            <div>
              {state.followUpActions.map((act) => (
                <div className="fsit-action-row" key={act.id}>
                  <label className="fsit-checkbox-label">
                    <input
                      type="checkbox"
                      checked={act.done}
                      onChange={() => onChange(toggleFollowUpAction(state, act.id))}
                    />
                    <span style={{ textDecoration: act.done ? 'line-through' : 'none' }}>
                      {act.label}
                      {act.targetDate ? ` (${act.targetDate})` : ''}
                    </span>
                  </label>
                  <button
                    type="button"
                    className="fsit-btn fsit-no-print"
                    aria-label={`Remove action ${act.label}`}
                    onClick={() => onChange(removeFollowUpAction(state, act.id))}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="fsit-subcard" aria-labelledby="fsit-notes-heading">
          <h3 id="fsit-notes-heading">Private User Notes (Local Only)</h3>
          <div className="fsit-field">
            <label htmlFor="fsit-private-notes">Notes kept strictly in this browser</label>
            <textarea
              id="fsit-private-notes"
              rows={5}
              maxLength={2000}
              value={state.privateNotes}
              placeholder="Write factual notes for your own reference. Do not include passwords, OTPs, Aadhaar/PAN, phone numbers, or emails."
              onChange={(e) => handleFieldChange('privateNotes', e.target.value)}
            />
          </div>
          <div className="fsit-no-print">
            <label htmlFor="fsit-import-json" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.25rem' }}>
              Restore local draft from JSON (max 32 KiB)
            </label>
            <input
              ref={fileInputRef}
              id="fsit-import-json"
              type="file"
              accept=".json,application/json"
              className="fsit-file-input"
              onChange={handleImportFile}
            />
          </div>
        </section>
      </div>

      <section className="fsit-subcard" aria-labelledby="fsit-history-heading">
        <h3 id="fsit-history-heading">Status History (Current: {state.status})</h3>
        <form className="fsit-inline-form fsit-no-print" onSubmit={handleRecordStatus}>
          <div className="fsit-field" style={{ flex: '1 1 220px' }}>
            <label htmlFor="fsit-next-status">New checklist stage</label>
            <select
              id="fsit-next-status"
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value)}
            >
              {CHECKLIST_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div className="fsit-field" style={{ flex: '2 1 260px' }}>
            <label htmlFor="fsit-status-note">Factual update note</label>
            <input
              id="fsit-status-note"
              type="text"
              maxLength={280}
              value={statusNote}
              placeholder="e.g., Saved official reference ID after filing on FoSCoS"
              onChange={(e) => setStatusNote(e.target.value)}
            />
          </div>
          <button type="submit" className="fsit-btn fsit-btn-primary">
            Log Status Update
          </button>
        </form>

        <ul className="fsit-history-list">
          {[...state.statusHistory].reverse().map((entry) => (
            <li className="fsit-history-item" key={entry.id}>
              <strong>{entry.date}</strong> · <span>{entry.status}</span> — {entry.note}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
