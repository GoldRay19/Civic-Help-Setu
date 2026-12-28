import { useState } from 'react';
import { decisions } from './catalog';
import { advance, next, pack, printText, stage, steps, tasks } from './plan';

function ServicePlan({ row, item, update, remove, day }) {
  const [error, setError] = useState('');
  const current = stage(item);
  const complete = Object.keys(tasks).every(key => item.checked.includes(key));
  const undoReopensCompletion = item.events.at(-2)?.kind === 'done';
  function record(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const changed = advance(item, form.get('kind'), form.get('date'), day);
    if (!changed) return setError('Use a date in order, avoid duplicates and keep at most 30 events per service.');
    update(changed);
    setError('');
    e.currentTarget.reset();
  }

  return <article>
    <h3>{row.scheme}</h3>
    <p>{decisions[row.status]} · <a href={row.source.url} target="_blank" rel="noopener noreferrer">{row.authority} ↗</a> · Checked {row.checked}</p>
    {row.alerts.length ? <strong>Confirm with the authority · {row.alerts.join(' · ')}</strong> : <p>{row.task}</p>}
    <fieldset>
      <legend>My preparation checklist</legend>
      {Object.entries(tasks).map(([key, label]) => <label key={key}>
        <input type="checkbox" disabled={current === 'done'} checked={item.checked.includes(key)} onChange={e => update({
          ...item, checked: e.target.checked ? [...item.checked, key] : item.checked.filter(k => k !== key),
        })} /> {label}
      </label>)}
    </fieldset>
    <h4>My enquiry history</h4>
    <p role="status">{steps[current][0]} · {next[current]}</p>
    {item.events.length ? <ol>{item.events.map((event, i) =>
      <li key={i}><time dateTime={event.date}>{event.date}</time> · {steps[event.kind][0]}</li>)}</ol> :
      <p>No dates recorded yet.</p>}
    <form key={current} onSubmit={record}>
      <div className="wc-grid">
        <label>Personal milestone<select name="kind">
          {steps[current][1].map(k => <option key={k} value={k} disabled={k === 'done' && !complete}>{steps[k][0]}</option>)}
        </select></label>
        <label>Event date<input required type="date" name="date" min={item.events.at(-1)?.date} max={day} /></label>
        <label>My optional reminder<input type="date" value={item.reminder}
          onChange={e => update({ ...item, reminder: e.target.value })} /></label>
      </div>
      {current === 'reply' && !complete && <p>Finish all checklist items to mark planning complete.</p>}
      <button>Record milestone</button>
      {error && <p role="alert">{error}</p>}
    </form>
    {item.events.length > 0 && <button onClick={() => {
      update({ ...item, events: item.events.slice(0, -1),
        checked: undoReopensCompletion ? Object.keys(tasks) : item.checked });
      setError('');
    }}>{undoReopensCompletion ? 'Undo reopening and restore completed checklist' : 'Undo last milestone'}</button>}
    <button onClick={remove}>Remove service</button>
  </article>;
}

function download(json) {
  const anchor = document.createElement('a');
  anchor.download = 'welfare-move.json';
  anchor.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
}

export default function MovePlan({ from, to, rows, items, setItems, day }) {
  const [approved, setApproved] = useState('');
  const text = printText(from, to, items, rows, day);
  const allowed = approved === text;
  function change(updated) {
    setApproved('');
    setItems(updated);
  }
  return <section className="wc-plan" aria-labelledby="wc-plan">
    <h2 id="wc-plan" tabIndex={-1}>3. Prepare and follow up</h2>
    <p>Private notes only. Reminders are your own dates. They do not set deadlines or send notifications.</p>
    <p role="status">{items.length ? items.length + (items.length === 1 ? ' service' : ' services') + ' in your plan' : 'Add a service above to start your checklist.'}</p>
    {items.map(item => <ServicePlan key={item.id} item={item} day={day} row={rows.find(r => r.id === item.id)}
      update={updated => change(items.map(existing => existing.id === item.id ? updated : existing))}
      remove={() => { change(items.filter(row => row.id !== item.id)); document.getElementById('wc-plan').focus(); }} />)}
    {items.length > 0 && <>
      <h3>Review before saving</h3>
      <pre className={allowed ? 'wc-approved' : ''}>{text}</pre>
      <label><input type="checkbox" checked={allowed} onChange={e => setApproved(e.target.checked ? text : '')} />
        I reviewed this version and will keep my downloaded or printed copy private.</label>
      <button disabled={!allowed} onClick={() => window.print()}>Print checklist</button>
      <button disabled={!allowed} onClick={() => download(pack(from, to, items, rows))}>Save private plan (JSON)</button>
    </>}
  </section>;
}
