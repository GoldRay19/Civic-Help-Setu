import { useState } from 'react';
import { CATEGORIES } from './trends.js';
import {
  CLOSE_DUPLICATE, STALE_AFTER_DAYS, STATUSES, TRANSITIONS, createAction, findConflicts, hasTwin, isStale, moveAction,
} from './recovery.js';

const ACTORS = {
  hospital: { id: 'practice-staff', role: 'hospital', label: 'Hospital staff' },
  reviewer: { id: 'practice-reviewer', role: 'reviewer', label: 'Reviewer' },
};
const day = (iso) => iso.slice(0, 10);

function ActionCard({ item, actor, facility, stale, conflicting, duplicated, onMove }) {
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const steps = [...TRANSITIONS[item.status], ...(duplicated ? [CLOSE_DUPLICATE] : [])]
    .filter((step) => step.role === actor.role);

  const move = (to) => {
    const problem = onMove(item.id, to, note);
    setError(problem || '');
    if (!problem) setNote('');
  };

  return (
    <article className="hfr-card" aria-labelledby={`hfr-${item.id}`}>
      <h3 id={`hfr-${item.id}`}>{item.id}: {item.action}</h3>
      <p className="hfr-muted">{facility} · {CATEGORIES[item.category]} · feedback month {item.month}</p>
      <p><span className="hfr-badge">{STATUSES[item.status]}</span></p>
      {stale && <p className="hfr-warning">Not updated for more than {STALE_AFTER_DAYS} days.</p>}
      {conflicting && (
        <p className="hfr-warning">Conflicts with another record of the same action. Not counted as verified until resolved.</p>
      )}
      {steps.length > 0 && (
        <div className="hfr-controls">
          {steps.some((step) => step.needsNote) && (
            <label>
              Note for {item.id}
              <textarea rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
          )}
          <div className="hfr-buttons">
            {steps.map((step) => (
              <button type="button" key={step.to} onClick={() => move(step.to)}>{step.label}</button>
            ))}
          </div>
          {error && <p role="alert" className="hfr-error">{error}</p>}
        </div>
      )}
      <details>
        <summary>History of {item.id}</summary>
        <ol>
          {item.history.map((entry, index) => (
            <li key={index}>
              {day(entry.at)}: {STATUSES[entry.to]} by {entry.actor}{entry.note && `. ${entry.note}`}
            </li>
          ))}
        </ol>
      </details>
    </article>
  );
}

function NewAction({ facilities, latestMonth, onAdd }) {
  const [form, setForm] = useState({ facilityId: facilities[0].id, category: 'waiting_time', month: '2026-11', action: '' });
  const [message, setMessage] = useState(null);
  const chosen = facilities.some((f) => f.id === form.facilityId) ? form.facilityId : facilities[0].id;
  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const submit = (event) => {
    event.preventDefault();
    const result = onAdd({ ...form, facilityId: chosen });
    if (result.errors) setMessage({ error: result.errors[0] });
    else {
      setForm({ ...form, action: '' });
      setMessage({ ok: `${result.action.id} recorded.` });
    }
  };

  return (
    <form className="hfr-card hfr-controls" onSubmit={submit} noValidate>
      <h3>Record a recovery action</h3>
      <label>
        Facility
        <select value={chosen} onChange={set('facilityId')}>
          {facilities.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
      </label>
      <label>
        Category
        <select value={form.category} onChange={set('category')}>
          {Object.entries(CATEGORIES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <label>
        Feedback month
        <input type="month" max={latestMonth} value={form.month} onChange={set('month')} />
      </label>
      <label>
        What will be done (no names or numbers that identify anyone)
        <textarea rows={2} maxLength={300} value={form.action} onChange={set('action')} />
      </label>
      <div className="hfr-buttons"><button type="submit">Record action</button></div>
      {message?.error && <p role="alert" className="hfr-error">{message.error}</p>}
      {message?.ok && <p role="status">{message.ok}</p>}
    </form>
  );
}

export default function RecoveryBoard({ data, district, actions, onChange, now }) {
  const [role, setRole] = useState('hospital');
  const actor = { ...ACTORS[role], state: data.state };
  const clock = () => now || new Date().toISOString();
  const facilities = data.facilities.filter((f) => !district || f.district === district);
  const inView = actions.filter((a) => a.state === data.state && (!district || a.district === district));
  const conflicts = findConflicts(actions);
  const stale = new Set(inView.filter((a) => isStale(a, clock())).map((a) => a.id));
  const verified = inView.filter((a) => a.status === 'verified' && !conflicts.has(a.id)).length;
  const inConflict = inView.filter((a) => conflicts.has(a.id)).length;

  const move = (id, to, note) => {
    const result = moveAction(actions, id, to, { actor, now: clock(), note });
    if (result.errors) return result.errors[0];
    onChange(result.actions);
    return null;
  };
  const add = (input) => {
    const facility = data.facilities.find((f) => f.id === input.facilityId);
    const result = createAction(
      actions,
      { ...input, state: facility.state, district: facility.district },
      { actor, now: clock(), facilities: data.facilities },
    );
    if (!result.errors) onChange(result.actions);
    return result;
  };

  return (
    <>
      <fieldset className="hfr-roles">
        <legend>Practise as</legend>
        {Object.entries(ACTORS).map(([id, person]) => (
          <label key={id}>
            <input type="radio" name="hfr-role" checked={role === id} onChange={() => setRole(id)} /> {person.label}
          </label>
        ))}
      </fieldset>
      <p role="status">
        {inView.length} actions: {verified} verified, {stale.size} not updated recently, {inConflict} in conflict.
      </p>
      {role === 'hospital' && facilities.length > 0 && <NewAction facilities={facilities} latestMonth={clock().slice(0, 7)} onAdd={add} />}
      {inView.length === 0 && <p>No actions recorded for this selection.</p>}
      {inView.map((item) => (
        <ActionCard
          key={`${role}-${item.id}`}
          item={item}
          actor={actor}
          facility={data.facilities.find((f) => f.id === item.facilityId)?.name || 'Unknown facility'}
          stale={stale.has(item.id)}
          conflicting={conflicts.has(item.id)}
          duplicated={hasTwin(actions, item)}
          onMove={move}
        />
      ))}
    </>
  );
}
