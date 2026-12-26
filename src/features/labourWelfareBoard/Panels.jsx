import { useState } from 'react';
import { actors, addEvent, addNote, allowedEvents, eventText, noticeItems, stages, topics } from './journey';
import { jurisdictions, provenance, references } from './sources';

export function Select({ label, name, options, optional = false, ...props }) {
  return <label>{label}
    <select name={name} required={!optional} {...props}>
      <option value="">{optional ? 'Unspecified' : 'Choose…'}</option>
      {options.map(item => typeof item === 'string' ? <option key={item}>{item}</option>
        : <option key={item.value} value={item.value}>{item.label}</option>)}
    </select>
  </label>;
}

export function Guidance({ plan, today }) {
  const [query, setQuery] = useState('');
  const profile = jurisdictions[plan.state];
  const refs = references(plan, today);
  const results = refs.filter(ref => [ref.title, ref.authority, ref.guidance, ref.jurisdiction].join(' ')
    .toLowerCase().includes(query.toLowerCase().trim()));
  return <>
    <h2>Who can help?</h2>
    <ol>
      <li><strong>Worker.</strong> Check the board name on your employment or scheme papers. A sector-specific welfare board may have different rules.</li>
      <li><strong>Employer or payroll.</strong> Ask which establishment record applies and which contribution period was reported. A deduction by itself cannot confirm receipt by a board.</li>
      <li><strong>{profile?.board || 'Board to confirm'}.</strong> Ask the office responsible for the scheme to confirm the record and explain any decision in writing.</li>
    </ol>
    <h3>Your question</h3>
    <p>{topics[plan.topic].questions[topics[plan.topic].situations.indexOf(plan.situation)]}</p>
    {plan.topic === 'contribution' && profile?.conflict && <p className="lwb-warning" role="note">{profile.conflict}</p>}
    <h2>Official sources and follow-up routes</h2>
    {!profile ? <p role="status">No confirmed route for this selection. Check the board and state on the establishment record with payroll. If two offices disagree, request written confirmation before acting.</p> : <>
      <p>For a correction, check the board contact or directory first. Confirm that any grievance channel covers your issue before leaving this page.</p>
      <label>Search official sources<input type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <p role="status">{results.length ? results.length + ' matching sources' : 'No matching sources. Clear the search to restore the list.'}</p>
      <ul className="lwb-cards">{results.map(ref => <li key={ref.id}>
        <h3>{ref.url ? <a href={ref.url} target="_blank" rel="noreferrer">{ref.title}</a> : 'Source unavailable'}</h3>
        {ref.guidance && !ref.warning && <p>{ref.guidance}</p>}
        <p className={ref.warning ? 'lwb-warning' : 'lwb-meta'}>{provenance(ref)}</p>
      </li>)}</ul>
    </>}
  </>;
}

function EntryForm({ save, button, children }) {
  const [error, setError] = useState('');
  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      save(Object.fromEntries(new FormData(form)));
      setError('');
      form.reset();
    } catch (err) {
      setError(err.message);
    }
  }
  return <form onSubmit={submit} autoComplete="off">
    <div className="lwb-fields">{children}</div>
    {error && <p role="alert">{error}</p>}
    <button type="submit">{button}</button>
  </form>;
}

export function History({ plan, update, today }) {
  const [stage, setStage] = useState('');
  return <>
    <h2>My enquiry history</h2>
    <p>Record only events that happened outside this tool. You can start with a notice or decision already received. Keep the original reference separately.</p>
    <EntryForm key={plan.history.length} button="Record update" save={input => {
      update(addEvent(plan, input, today), 'Update recorded.');
      setStage('');
    }}>
      <Select label="Event" name="stage" onChange={e => setStage(e.target.value)}
        options={allowedEvents(plan.history).map(value => ({ value, label: stages[value] }))} />
      {['notice', 'decision'].includes(stage) &&
        <Select label="Notice or decision subject (optional)" name="subject" optional options={noticeItems} />}
      <Select label="Office involved" name="actor" options={actors} />
      <label>Event date<input type="date" name="date" required max={today} min={plan.history.at(-1)?.date} /></label>
      {plan.history.length > 0 && <Select label="Related entry (optional)" name="related" optional
        options={plan.history.map(event => ({ value: event.id, label: event.id + ' · ' + stages[event.stage] + ' · ' + event.date }))} />}
    </EntryForm>
    {plan.history.length ? <>
      <ol aria-label="User-recorded updates">{plan.history.map((event, i) => <li key={i}>{eventText(event)}</li>)}</ol>
      <button type="button" onClick={() => {
        setStage('');
        update({ ...plan, history: plan.history.slice(0, -1) }, 'Last update removed.');
      }}>Undo last update</button>
    </> : <p>No updates yet. Add a dated event to start the timeline.</p>}
    <h2>Notes for this page only</h2>
    <p>Keep names, passwords, OTPs, identity numbers and bank details out of notes. Community observations are unverified. Both types of notes are excluded from the download.</p>
    <EntryForm button="Add note" save={input => update(addNote(plan, input), 'Note added on this page.')}>
      <Select label="Note type" name="kind" options={['Private note', 'Community observation']} />
      <label>Short note<textarea name="text" required maxLength={300} /></label>
    </EntryForm>
    <ul>{plan.notes.map((note, index) => <li key={index}>
      <strong>{note.kind}{note.kind === 'Community observation' && ' · Unverified'}</strong>
      <p>{note.text}</p>
      <button type="button" aria-label={'Remove note ' + (index + 1)}
        onClick={() => update({ ...plan, notes: plan.notes.filter((_, i) => i !== index) }, 'Note removed.')}>Remove</button>
    </li>)}</ul>
  </>;
}
