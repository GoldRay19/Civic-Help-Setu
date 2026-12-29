import { useState } from 'react';
import { CheckSquare, Plus, Printer, RotateCcw, Trash2 } from 'lucide-react';
import {
  CORRECTIVE_FOLLOWUP_LABELS,
  CORRECTIVE_FOLLOWUP_STATUSES,
  DEFAULT_CHECKLIST_ITEMS,
} from '../../constants/marketFireSafety';
import { canTransitionCorrectiveStatus } from '../../services/marketFireSafetyEngine';

export default function MarketFireSafetyChecklist({
  checkedIds = {},
  onToggleItem,
  onResetChecklist,
  timelineEntries = [],
  currentStatus = 'observed_unverified',
  onAddTimelineEntry,
  onRemoveTimelineEntry,
  onPrint,
}) {
  const [milestoneDate, setMilestoneDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [milestoneStatus, setMilestoneStatus] = useState(currentStatus);
  const [milestoneNote, setMilestoneNote] = useState('');
  const [hasInspectionRef, setHasInspectionRef] = useState(false);
  const [timelineError, setTimelineError] = useState('');

  const completedCount = DEFAULT_CHECKLIST_ITEMS.filter(
    (item) => checkedIds[item.id]
  ).length;
  const percent = Math.round((completedCount / DEFAULT_CHECKLIST_ITEMS.length) * 100);

  const handleAddMilestone = (e) => {
    e.preventDefault();
    setTimelineError('');
    const check = canTransitionCorrectiveStatus(currentStatus, milestoneStatus, {
      hasInspectionRef,
    });
    if (!check.allowed) {
      setTimelineError(check.reason);
      return;
    }
    const trimmed = milestoneNote.trim();
    if (trimmed.length < 5) {
      setTimelineError('Enter a brief non-personal timeline note (at least 5 characters).');
      return;
    }
    const res = onAddTimelineEntry({
      date: milestoneDate,
      status: milestoneStatus,
      note: trimmed,
      hasInspectionRef,
    });
    if (res && res.ok === false) {
      setTimelineError(res.error || 'Unable to add timeline entry.');
      return;
    }
    setMilestoneNote('');
  };

  return (
    <div className="mfs-checklist-wrap">
      <div className="mfs-card">
        <div className="mfs-card-header">
          <div>
            <h3>
              <CheckSquare size={18} aria-hidden="true" /> Market Fire-Safety Inspection &amp;
              Follow-Up Checklist
            </h3>
            <p className="mfs-muted">
              Progress: {completedCount} of {DEFAULT_CHECKLIST_ITEMS.length} checks reviewed ({percent}
              %). Local preparation only — never certifies compliance.
            </p>
          </div>
          <div className="mfs-btn-row">
            <button
              type="button"
              className="mfs-btn-secondary"
              onClick={onPrint}
            >
              <Printer size={15} aria-hidden="true" /> Print Checklist
            </button>
            <button
              type="button"
              className="mfs-btn-secondary"
              onClick={onResetChecklist}
            >
              <RotateCcw size={15} aria-hidden="true" /> Reset Checklist
            </button>
          </div>
        </div>

        <div
          className="mfs-progress-bar"
          role="progressbar"
          aria-label="Market fire safety checklist completion"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <div className="mfs-progress-fill" style={{ width: `${percent}%` }} />
        </div>

        <ul className="mfs-check-list">
          {DEFAULT_CHECKLIST_ITEMS.map((item) => {
            const inputId = `mfs-chk-${item.id}`;
            return (
              <li key={item.id} className="mfs-check-item">
                <input
                  id={inputId}
                  type="checkbox"
                  checked={Boolean(checkedIds[item.id])}
                  onChange={() => onToggleItem(item.id)}
                />
                <label htmlFor={inputId}>
                  <strong>{item.label}</strong>
                  <span className="mfs-check-detail">{item.detail}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mfs-card">
        <h3>Corrective-Action Follow-Up Timeline (Editable)</h3>
        <p className="mfs-muted">
          Track dates for blocked exits, unsafe wiring notices, extinguisher servicing, and official
          re-inspections. Direct closure without an inspection reference is blocked.
        </p>

        <form onSubmit={handleAddMilestone} className="mfs-form-grid">
          <div className="mfs-field">
            <label htmlFor="mfs-tl-date">Milestone date</label>
            <input
              id="mfs-tl-date"
              type="date"
              value={milestoneDate}
              onChange={(e) => setMilestoneDate(e.target.value)}
            />
          </div>
          <div className="mfs-field">
            <label htmlFor="mfs-tl-status">Follow-up stage</label>
            <select
              id="mfs-tl-status"
              value={milestoneStatus}
              onChange={(e) => setMilestoneStatus(e.target.value)}
            >
              {CORRECTIVE_FOLLOWUP_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {CORRECTIVE_FOLLOWUP_LABELS[st]}
                </option>
              ))}
            </select>
          </div>
          <div className="mfs-field mfs-field-wide">
            <label htmlFor="mfs-tl-note">Non-personal follow-up note</label>
            <input
              id="mfs-tl-note"
              type="text"
              maxLength={240}
              placeholder="e.g., East corridor shutter cleared temporarily; extinguisher refill tag still dated 2024."
              value={milestoneNote}
              onChange={(e) => setMilestoneNote(e.target.value)}
            />
          </div>
          <div className="mfs-field mfs-checkbox-inline">
            <input
              id="mfs-tl-insp-ref"
              type="checkbox"
              checked={hasInspectionRef}
              onChange={(e) => setHasInspectionRef(e.target.checked)}
            />
            <label htmlFor="mfs-tl-insp-ref">
              Official inspection / notice reference number documented
            </label>
          </div>
          <div className="mfs-field">
            <button type="submit" className="mfs-btn-primary">
              <Plus size={15} aria-hidden="true" /> Add Timeline Milestone
            </button>
          </div>
        </form>

        {timelineError && (
          <p className="mfs-error-banner" role="alert">
            {timelineError}
          </p>
        )}

        {timelineEntries.length === 0 ? (
          <p className="mfs-muted">No corrective-action timeline entries recorded yet.</p>
        ) : (
          <ul className="mfs-timeline-list">
            {timelineEntries.map((entry) => (
              <li key={entry.id} className="mfs-timeline-item">
                <div>
                  <strong>{entry.date}</strong> ·{' '}
                  <span className="mfs-pill">
                    {CORRECTIVE_FOLLOWUP_LABELS[entry.status] || entry.status}
                  </span>
                  <p>{entry.note}</p>
                </div>
                <button
                  type="button"
                  className="mfs-btn-icon"
                  aria-label={`Remove timeline entry from ${entry.date}`}
                  onClick={() => onRemoveTimelineEntry(entry.id)}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
