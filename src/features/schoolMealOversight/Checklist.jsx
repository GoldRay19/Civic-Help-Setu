import { useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import {
  DEFAULT_CHECKLIST_TEMPLATE,
  EVIDENCE_POLICY,
  PRIVACY_AND_BOUNDARY_NOTICES,
  PROCESS_ACTORS,
  PROCESS_ACTOR_LABELS,
  PROCESS_STAGES,
  PROCESS_STAGE_LABELS,
  AUTHORITY_LEVEL_LABELS,
} from '../../constants/schoolMealOversight';
import { addSchoolMealProcessEvent } from '../../services/schoolMealOversightEngine';

const EMPTY_EVENT = {
  date: '',
  stage: 'calendar_menu_checked',
  actor: 'community_member_note',
  note: '',
};

export default function Checklist({
  checkedIds,
  onToggleChecklist,
  evidenceItems,
  evidenceError,
  onUploadFiles,
  onRemoveEvidence,
  processEvents,
  onUpdateEvents,
  onAnnounce,
}) {
  const [eventDraft, setEventDraft] = useState(EMPTY_EVENT);
  const [eventError, setEventError] = useState('');

  const handleAddEvent = (e) => {
    e.preventDefault();
    setEventError('');
    const result = addSchoolMealProcessEvent(processEvents, eventDraft);
    if (!result.valid) {
      setEventError(result.errors.join(' '));
      return;
    }
    onUpdateEvents(result.events);
    setEventDraft(EMPTY_EVENT);
    if (onAnnounce) onAnnounce('Follow-up timeline entry added locally.');
  };

  const handleRemoveEvent = (id) => {
    onUpdateEvents(processEvents.filter((item) => item.id !== id));
    if (onAnnounce) onAnnounce('Follow-up timeline entry removed.');
  };

  return (
    <div className="smm-stack">
      <section className="smm-card" aria-labelledby="smm-checklist-heading">
        <h2 id="smm-checklist-heading">Preparation Checklist (By Authority Tier)</h2>
        <p className="smm-muted">
          Track the steps you have checked privately before approaching school leadership, SMC,
          or official state portals.
        </p>
        <div className="smm-checklist">
          {DEFAULT_CHECKLIST_TEMPLATE.map((item) => {
            const inputId = `smm-chk-${item.id}`;
            return (
              <label key={item.id} htmlFor={inputId} className="smm-check-row">
                <input
                  id={inputId}
                  type="checkbox"
                  checked={Boolean(checkedIds?.[item.id])}
                  onChange={(e) => onToggleChecklist(item.id, e.target.checked)}
                />
                <span>
                  <strong>{item.title}</strong>{' '}
                  <span className="smm-badge">
                    {AUTHORITY_LEVEL_LABELS[item.tier] || item.tier}
                  </span>
                  <span className="smm-muted smm-block">{item.detail}</span>
                </span>
              </label>
            );
          })}
        </div>
      </section>

      <section className="smm-card" aria-labelledby="smm-evidence-heading">
        <h2 id="smm-evidence-heading">Private Local Evidence Check & EXIF Metadata Stripping</h2>
        <div className="smm-alert smm-alert-info">
          <strong>Privacy & retention notice before upload: </strong>
          {PRIVACY_AND_BOUNDARY_NOTICES.evidenceRetentionNotice}
        </div>
        <p className="smm-muted">
          Allowed formats: JPEG, PNG, WebP, or PDF up to{' '}
          {Math.round(EVIDENCE_POLICY.maxFileBytes / (1024 * 1024))} MB and{' '}
          {EVIDENCE_POLICY.maxImageDimensionPx}×{EVIDENCE_POLICY.maxImageDimensionPx} px (max{' '}
          {EVIDENCE_POLICY.maxFilesPerDraft} files). Executable files, scripts, and SVGs are
          blocked by magic-byte checks.
        </p>

        <div className="smm-field">
          <label htmlFor="smm-evidence-upload" className="smm-upload-label">
            <Upload size={16} aria-hidden="true" />
            Select redacted local photo or menu PDF (stays in your browser only)
          </label>
          <input
            id="smm-evidence-upload"
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
            onChange={onUploadFiles}
          />
        </div>

        {evidenceError && (
          <div className="smm-alert smm-alert-error" role="alert">
            {evidenceError}
          </div>
        )}

        {evidenceItems.length === 0 ? (
          <p className="smm-muted">No local evidence files added yet.</p>
        ) : (
          <ul className="smm-evidence-list">
            {evidenceItems.map((item) => (
              <li key={item.id} className="smm-evidence-item">
                <div>
                  <strong>{item.name}</strong> ({item.mimeType} · {item.sizeLabel})
                  <div className="smm-muted">
                    {item.metadataStripped
                      ? 'EXIF/GPS tags stripped via local canvas re-encode.'
                      : 'Metadata not stripped automatically.'}{' '}
                    {item.exposureWarning}
                  </div>
                  {item.previewUrl && (
                    <img
                      src={item.previewUrl}
                      alt={`Redacted local preview for ${item.name}`}
                      className="smm-evidence-preview"
                    />
                  )}
                </div>
                <button
                  type="button"
                  className="smm-btn smm-btn-secondary"
                  onClick={() => onRemoveEvidence(item.id)}
                  aria-label={`Remove local file ${item.name}`}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="smm-card" aria-labelledby="smm-chronology-heading">
        <h2 id="smm-chronology-heading">Private Follow-Up Chronology</h2>
        <p className="smm-muted">
          Keep a dated record of when the menu was checked or when Headmaster/SMC/BEO/State
          offices were contacted. Never include child or staff names or phone numbers.
        </p>

        <form onSubmit={handleAddEvent} className="smm-form-grid">
          <div className="smm-field">
            <label htmlFor="smm-evt-date">Date (YYYY-MM-DD)</label>
            <input
              id="smm-evt-date"
              type="date"
              value={eventDraft.date}
              onChange={(e) => setEventDraft((p) => ({ ...p, date: e.target.value }))}
            />
          </div>

          <div className="smm-field">
            <label htmlFor="smm-evt-stage">Follow-up step</label>
            <select
              id="smm-evt-stage"
              value={eventDraft.stage}
              onChange={(e) => setEventDraft((p) => ({ ...p, stage: e.target.value }))}
            >
              {PROCESS_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {PROCESS_STAGE_LABELS[stage]}
                </option>
              ))}
            </select>
          </div>

          <div className="smm-field">
            <label htmlFor="smm-evt-actor">Record source</label>
            <select
              id="smm-evt-actor"
              value={eventDraft.actor}
              onChange={(e) => setEventDraft((p) => ({ ...p, actor: e.target.value }))}
            >
              {PROCESS_ACTORS.map((actor) => (
                <option key={actor} value={actor}>
                  {PROCESS_ACTOR_LABELS[actor]}
                </option>
              ))}
            </select>
          </div>

          <div className="smm-field smm-field-wide">
            <label htmlFor="smm-evt-note">Factual non-identifying note</label>
            <input
              id="smm-evt-note"
              type="text"
              maxLength={240}
              value={eventDraft.note}
              onChange={(e) => setEventDraft((p) => ({ ...p, note: e.target.value }))}
              placeholder="e.g., Asked Headmaster for dated Monday menu notice and substitution note."
            />
          </div>

          {eventError && (
            <div className="smm-field smm-field-wide smm-alert smm-alert-error" role="alert">
              {eventError}
            </div>
          )}

          <div className="smm-field smm-field-wide">
            <button type="submit" className="smm-btn smm-btn-secondary">
              Add Timeline Entry
            </button>
          </div>
        </form>

        {processEvents.length === 0 ? (
          <p className="smm-muted">No follow-up chronology entries logged yet.</p>
        ) : (
          <ul className="smm-plain-list">
            {processEvents.map((evt) => (
              <li key={evt.id} className="smm-timeline-row">
                <div>
                  <strong>{evt.date}</strong> · {PROCESS_STAGE_LABELS[evt.stage] || evt.stage} (
                  {PROCESS_ACTOR_LABELS[evt.actor] || evt.actor})
                  <div className="smm-muted">{evt.note}</div>
                </div>
                <button
                  type="button"
                  className="smm-btn smm-btn-secondary"
                  onClick={() => handleRemoveEvent(evt.id)}
                  aria-label={`Remove entry ${evt.date}`}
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
