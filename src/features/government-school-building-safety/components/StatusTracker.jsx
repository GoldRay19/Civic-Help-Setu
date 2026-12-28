/**
 * @file StatusTracker.jsx
 * @description Tracks user-entered repair follow-up status transitions while
 * enforcing lifecycle invariants (e.g., ACKNOWLEDGED -> RESOLVED is disallowed
 * without documented site inspection or interim safety measure).
 */

import { useState } from 'react';
import {
  AUDIT_STATUSES,
  AUDIT_STATUS_LABELS,
  ALLOWED_STATUS_TRANSITIONS,
  canTransitionAuditStatus,
} from '../schemas/governmentSchoolBuildingSafetySchema.js';
import { validateNeutralObservationText } from '../../../services/governmentSchoolBuildingSafetyService.js';

const FOLLOWUP_OFFICES = [
  'School Management Committee (SMC)',
  'Block Education Officer (BEO)',
  'District Education Officer (DEO / BSA)',
  'PHED / Municipal Water & Sanitation',
  'State Grievance Portal',
];

export default function StatusTracker({
  currentStatus = AUDIT_STATUSES.REPORTED,
  statusHistory = [],
  onStatusTransition,
  showTransitionControls = true,
}) {
  const [targetStatus, setTargetStatus] = useState('');
  const [office, setOffice] = useState(FOLLOWUP_OFFICES[0]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const allowedNext = ALLOWED_STATUS_TRANSITIONS[currentStatus] || [];
  const allTargets = Object.values(AUDIT_STATUSES).filter((s) => s !== currentStatus);

  const handleApplyTransition = (event) => {
    event.preventDefault();
    setError('');

    if (!targetStatus) {
      setError('Select a target follow-up status first.');
      return;
    }

    const validation = canTransitionAuditStatus(currentStatus, targetStatus);
    if (!validation.allowed) {
      setError(validation.reason || 'Transition not permitted.');
      return;
    }

    const noteVerdict = validateNeutralObservationText(notes || `${office} update`);
    if (!noteVerdict.valid) {
      setError(noteVerdict.errors[0]);
      return;
    }

    onStatusTransition?.({
      nextStatus: targetStatus,
      actor: office,
      notes: noteVerdict.cleanText,
    });
    setTargetStatus('');
    setNotes('');
  };

  return (
    <div className="gsbs-grid--wide">
      <div className="gsbs-card">
        <div className="gsbs-banner gsbs-banner--info">
          <span>
            <strong>User-Recorded Follow-Up Status:</strong> Updates here track your correspondence for repair follow-up. They do not represent official verification by an authority.
          </span>
        </div>

        <p>
          Current stage:{' '}
          <span className="gsbs-badge gsbs-badge--user">
            {AUDIT_STATUS_LABELS[currentStatus] || currentStatus}
          </span>
        </p>

        <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
          Allowed next stages from here:{' '}
          {allowedNext.length
            ? allowedNext.map((id) => AUDIT_STATUS_LABELS[id] || id).join(', ')
            : 'None'}
          . Note: marking a repair resolved directly from &ldquo;Acknowledged&rdquo; is blocked until an inspection or interim safety measure is documented.
        </p>

        {showTransitionControls && (
          <form onSubmit={handleApplyTransition}>
            <div className="gsbs-field" style={{ marginBottom: '0.65rem' }}>
              <label className="gsbs-label" htmlFor="gsbs-next-status">Next follow-up stage</label>
              <select
                id="gsbs-next-status"
                className="gsbs-select"
                value={targetStatus}
                onChange={(e) => setTargetStatus(e.target.value)}
              >
                <option value="">-- Select target status --</option>
                {allTargets.map((statusId) => (
                  <option key={statusId} value={statusId}>
                    {AUDIT_STATUS_LABELS[statusId] || statusId}
                    {allowedNext.includes(statusId) ? '' : ' (requires intermediate step)'}
                  </option>
                ))}
              </select>
            </div>

            <div className="gsbs-field" style={{ marginBottom: '0.65rem' }}>
              <label className="gsbs-label" htmlFor="gsbs-followup-office">Responsible office contacted</label>
              <select
                id="gsbs-followup-office"
                className="gsbs-select"
                value={office}
                onChange={(e) => setOffice(e.target.value)}
              >
                {FOLLOWUP_OFFICES.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>

            <div className="gsbs-field" style={{ marginBottom: '0.65rem' }}>
              <label className="gsbs-label" htmlFor="gsbs-followup-notes">
                Date, diary/reference note (no personal details)
              </label>
              <input
                id="gsbs-followup-notes"
                type="text"
                className="gsbs-input"
                maxLength={240}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., SMC register entry #14 on 2026-12-20"
              />
            </div>

            {error && (
              <p className="gsbs-banner gsbs-banner--danger" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="gsbs-btn gsbs-btn--primary">
              Record follow-up update
            </button>
          </form>
        )}
      </div>

      <div className="gsbs-card">
        <h3 style={{ marginTop: 0 }}>Chronology (User-Entered Log)</h3>
        {!statusHistory || statusHistory.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
            No follow-up events recorded yet.
          </p>
        ) : (
          <ol style={{ paddingLeft: '1.2rem', margin: 0 }}>
            {statusHistory.map((entry, idx) => (
              <li key={`${entry.timestamp || entry.date || idx}-${entry.status}`} style={{ marginBottom: '0.55rem' }}>
                <strong>{AUDIT_STATUS_LABELS[entry.status] || entry.status}</strong>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  {entry.timestamp || entry.date} · {entry.actor || 'User'}
                </div>
                {entry.notes && <div style={{ fontSize: '0.86rem' }}>{entry.notes}</div>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
