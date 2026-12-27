import { useState } from 'react';
import {
  actors, addEvent, addNote, addNotice, canAcknowledge, conditions, documents,
  events, eventText, followUp, nextEvents, noticeText,
} from './monitor.js';

export function EntryForm({ children, action, onSave, success }) {
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      onSave(Object.fromEntries(new FormData(form)));
      form.reset();
      setError('');
      setMessage(success);
    } catch (err) {
      setMessage('');
      setError(err.message);
    }
  }
  return <form autoComplete="off" onSubmit={submit} onChange={() => setMessage('')}>
    <div className="srm-fields">{children}</div>
    {error && <p role="alert">{error}</p>}
    <button type="submit">{action}</button>
    <span role="status">{message}</span>
  </form>;
}

export function Choice({ label, name, options, prompt = 'Choose one', optional, ...props }) {
  return <label>{label}
    <select name={name} required={!optional} {...props}>
      <option value="">{prompt}</option>
      {options.map(option => {
        const [value, text] = Array.isArray(option) ? option : [option, option];
        return <option key={value} value={value}>{text}</option>;
      })}
    </select>
  </label>;
}

function RegisterList({ label, rows, empty }) {
  const [search, setSearch] = useState('');
  const visible = rows.filter(row => row.toLowerCase().includes(search.trim().toLowerCase()));
  if (!rows.length) return <p>{empty}</p>;
  return <>
    <label>Search {label}<input type="search" value={search} onChange={e => setSearch(e.target.value)}/></label>
    <p role="status">{visible.length ? `Showing ${visible.length} of ${rows.length}` : 'No matching entries. Clear the search to see all.'}</p>
    <ol aria-label={label}>{visible.map(row => <li key={row}>{row}</li>)}</ol>
  </>;
}

const noticeOptions = items => items.map(n => [n.id, n.id + ' · ' + n.title]);

export function Notices({ item, save, today }) {
  const latest = item.notices.filter(n => !item.notices.some(other => other.replaces === n.id));
  return <>
    <p>Record a public reference only. These entries remain unverified, even when they link to a government page. Leave unpublished dates blank.</p>
    <EntryForm action="Add notice" success="Notice added to this page." onSave={data => save(addNotice(item, data, today))}>
      <Choice name="category" label="Document category" options={documents}/>
      <Choice name="condition" label="Source availability" options={conditions}/>
      <label>Public document title<input name="title" required maxLength={100}/></label>
      <label>Issuing office<input name="authority" required maxLength={100}/></label>
      <label>Public gov.in or nic.in URL (unless unavailable)<input name="url" type="url" maxLength={500} placeholder="https://"/></label>
      <label>Publication date (optional)<input name="published" type="date" max={today}/></label>
      <label>Effective date (optional)<input name="effective" type="date"/></label>
      <label>Last checked (optional)<input name="reviewedAt" type="date" max={today}/></label>
      {latest.length > 0 && <Choice optional name="replaces" label="Earlier version (optional)" prompt="New record" options={noticeOptions(latest)}/>}
    </EntryForm>
    <h3>Resident references · unverified</h3>
    <RegisterList label="notices" rows={item.notices.map(n => noticeText(item, n, today))} empty="No notices recorded. You can still prepare an enquiry."/>
  </>;
}

export function History({ item, save, today }) {
  const [type, setType] = useState('');
  const receipt = type === 'receipt';
  const prior = item.history.filter(e => !receipt || canAcknowledge(item, e));
  return <>
    <p>Log what happened outside this guide, oldest first. Link acknowledgements to a previous request. After a reply or completion update, you can close your own log and reopen it later.</p>
    <p className="srm-overview"><strong>Suggested follow-up</strong> · {followUp(item)}</p>
    <EntryForm action="Add update" success="Update added to your history." onSave={data => {
      save(addEvent(item, data, today));
      setType('');
    }}>
      <Choice name="type" label="Event" options={nextEvents(item).map(id => [id, events[id]])} value={type} onChange={e => setType(e.target.value)}/>
      <label>Event date<input name="date" type="date" required max={today} min={item.history.at(-1)?.date}/></label>
      <Choice name="actor" label="Office involved" options={actors}/>
      {prior.length > 0 && <Choice key={receipt ? 'receipt' : 'other'} name="related" label={receipt ? 'Acknowledged request' : 'Related event (optional)'}
        optional={!receipt} options={prior.map(e => [e.id, eventText(e)])}/>}
      {item.notices.length > 0 && <Choice name="notice" optional label="Linked notice (optional)" options={noticeOptions(item.notices)}/>}
    </EntryForm>
    <h3>My timeline · user-reported</h3>
    <RegisterList label="updates" rows={item.history.map(eventText)} empty="No updates yet. Start with an enquiry or a repair update."/>
  </>;
}

export function Notes({ item, save, today }) {
  return <>
    <p>Keep observations separate from official findings. Personal notes and community observations stay out of the download.</p>
    <EntryForm action="Add note" success="Note added privately." onSave={data => save(addNote(item, data, today))}>
      <Choice name="kind" label="Source of note" options={['Personal note', 'Community observation']}/>
      <label>Observation date<input name="date" type="date" required max={today}/></label>
      <label>Brief description without names or contact details<textarea name="text" required maxLength={300}/></label>
    </EntryForm>
    {item.notes.length === 0 ? <p>No private notes.</p> : <ol>{item.notes.map((note, i) =>
      <li key={i}>{note.kind} · Unverified · {note.date} · {note.text}{' '}
        <button type="button" aria-label={'Delete note ' + (i + 1)} onClick={() => save({ ...item, notes: item.notes.filter(n => n !== note) })}>Delete</button>
      </li>)}</ol>}
  </>;
}
