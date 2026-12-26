import { useState } from 'react';
import { actions, eventText, offices, progress, requirements, steps } from '../case.js';
import ProvenanceBadge from './ProvenanceBadge.jsx';
import SectionCard from './SectionCard.jsx';

export default function HistoryAndNoticesPanel({
  caseData,
  activeStep,
  today,
  historyRows,
  onAddEvent,
  onRemoveEvent,
  onSelectStep,
}) {
  const stageState = progress(caseData, activeStep);
  const [actionType, setActionType] = useState('request');
  const [eventDate, setEventDate] = useState(today);
  const [office, setOffice] = useState(offices[0]);
  const [destination, setDestination] = useState('');
  const [requirement, setRequirement] = useState(requirements[0]);
  const [linkId, setLinkId] = useState('');
  const [filterScope, setFilterScope] = useState('all');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const availableActions = stageState.available;
  const effectiveAction = availableActions.includes(actionType) ? actionType : availableActions[0];
  const needsDestination = effectiveAction === 'handoff';
  const needsRequirement = effectiveAction === 'notice';
  const linkCandidates =
    effectiveAction === 'receipt'
      ? stageState.pending
      : ['correction', 'cleared'].includes(effectiveAction)
        ? stageState.notices
        : [];
  const effectiveLink = linkCandidates.some((e) => e.id === linkId)
    ? linkId
    : linkCandidates[0]?.id || '';

  const visibleHistory =
    filterScope === 'active'
      ? historyRows.filter((ev) => ev.step === activeStep)
      : historyRows;

  function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setFeedback('');
    try {
      onAddEvent({
        type: effectiveAction,
        step: activeStep,
        date: eventDate,
        office,
        destination: needsDestination ? destination : '',
        requirement: needsRequirement ? requirement : '',
        link: linkCandidates.length ? effectiveLink : '',
      });
      setDestination('');
      setFeedback(`Recorded "${actions[effectiveAction]}" under ${steps[activeStep].title}.`);
    } catch (err) {
      setError(err.message);
    }
  }

  function handleRemove(eventId) {
    setError('');
    setFeedback('');
    try {
      onRemoveEvent(eventId);
      setFeedback(`Removed log entry ${eventId}.`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <SectionCard
      id="spd-history-heading"
      kicker="03 · Notices, handoffs & acknowledgement history"
      title={`Status log & correspondence (${steps[activeStep].title})`}
      badge={<ProvenanceBadge tone="user_log" />}
    >
      <p className="spd-muted">
        Track correspondence, office transfers, clarification notices, and acknowledgements locally. These entries are user-reported logs and never replace official portal records.
      </p>

      {stageState.notices.length > 0 && (
        <div className="spd-alert spd-alert--warn" role="status">
          <strong>Open clarification notice(s) in {steps[activeStep].title}:</strong>{' '}
          {stageState.notices.map((n) => `${n.id} (${n.requirement}, ${n.date})`).join('; ')}. Resolve open notices before closing this step.
        </div>
      )}

      {stageState.pending.length > 0 && (
        <div className="spd-alert spd-alert--info" role="status">
          <strong>Awaiting acknowledgement:</strong>{' '}
          {stageState.pending.map((p) => `${p.id} (${actions[p.type]}, ${p.date})`).join('; ')}.
        </div>
      )}

      <form className="spd-log-form" onSubmit={handleSubmit}>
        <div className="spd-fields">
          <label className="spd-field">
            <span>Stage</span>
            <select value={activeStep} onChange={(e) => onSelectStep(e.target.value)}>
              {Object.entries(steps).map(([key, spec]) => (
                <option key={key} value={key}>
                  {spec.title}
                </option>
              ))}
            </select>
          </label>

          <label className="spd-field">
            <span>Action</span>
            <select value={effectiveAction} onChange={(e) => setActionType(e.target.value)}>
              {availableActions.map((act) => (
                <option key={act} value={act}>
                  {actions[act]}
                </option>
              ))}
            </select>
          </label>

          <label className="spd-field">
            <span>Date</span>
            <input type="date" max={today} value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
          </label>

          <label className="spd-field">
            <span>Office / actor</span>
            <select value={office} onChange={(e) => setOffice(e.target.value)}>
              {offices.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>

          {needsDestination && (
            <label className="spd-field">
              <span>Receiving office (handoff destination)</span>
              <select value={destination} onChange={(e) => setDestination(e.target.value)}>
                <option value="">Choose receiving office</option>
                {offices
                  .filter((opt) => opt !== office)
                  .map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
              </select>
            </label>
          )}

          {needsRequirement && (
            <label className="spd-field">
              <span>Requested document / clarification category</span>
              <select value={requirement} onChange={(e) => setRequirement(e.target.value)}>
                {requirements.map((req) => (
                  <option key={req} value={req}>
                    {req}
                  </option>
                ))}
              </select>
            </label>
          )}

          {linkCandidates.length > 0 && (
            <label className="spd-field spd-wide">
              <span>Link to open entry</span>
              <select value={effectiveLink} onChange={(e) => setLinkId(e.target.value)}>
                {linkCandidates.map((cand) => (
                  <option key={cand.id} value={cand.id}>
                    {cand.id} · {actions[cand.type]} · {cand.date}
                    {cand.requirement ? ` · ${cand.requirement}` : ''}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {error && (
          <p className="spd-alert spd-alert--error" role="alert">
            {error}
          </p>
        )}

        <div className="spd-inline-actions">
          <button type="submit">Add status entry</button>
          <span className="spd-muted" role="status" aria-live="polite">
            {feedback}
          </span>
        </div>
      </form>

      <div className="spd-history-head">
        <h3>Chronological status history ({visibleHistory.length})</h3>
        <div className="spd-inline-actions" role="group" aria-label="Filter status history">
          <button
            type="button"
            className={filterScope === 'all' ? 'spd-chip is-selected' : 'spd-chip'}
            aria-pressed={filterScope === 'all'}
            onClick={() => setFilterScope('all')}
          >
            All stages ({historyRows.length})
          </button>
          <button
            type="button"
            className={filterScope === 'active' ? 'spd-chip is-selected' : 'spd-chip'}
            aria-pressed={filterScope === 'active'}
            onClick={() => setFilterScope('active')}
          >
            {steps[activeStep].title} only
          </button>
        </div>
      </div>

      {visibleHistory.length === 0 ? (
        <div className="spd-empty" role="status">
          <p>
            No status updates recorded{filterScope === 'active' ? ` for ${steps[activeStep].title}` : ''} yet. Record your initial application receipt or latest office communication above.
          </p>
        </div>
      ) : (
        <ol className="spd-timeline" aria-label="Application status history">
          {visibleHistory.map((ev) => (
            <li key={ev.id} className="spd-timeline-item">
              <div className="spd-timeline-copy">
                <strong>{ev.id}</strong>
                <span>{eventText(ev)}</span>
              </div>
              <button
                type="button"
                className="spd-btn-link"
                aria-label={`Remove history entry ${ev.id}`}
                onClick={() => handleRemove(ev.id)}
              >
                Remove
              </button>
            </li>
          ))}
        </ol>
      )}
    </SectionCard>
  );
}
