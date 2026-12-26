import { useState } from 'react';
import {
  addNote, choices, eventLabel, kinds, noticeTypes, offices,
  pendingReceipts, promptFor, record, stages,
} from './case.js';

export function Select({ name, label, options, ...props }) {
  return <label>{label}
    <select required name={name} {...props}>
      <option value="">Choose one</option>
      {options.map(entry => {
        const [id, title] = Array.isArray(entry) ? entry : [entry, entry];
        return <option key={id} value={id}>{title}</option>;
      })}
    </select>
  </label>;
}

export function Form({ children, action, submit, success }) {
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    try {
      submit(Object.fromEntries(new FormData(form)));
      form.reset();
      setError('');
      setMessage(success);
    } catch (err) {
      setError(err.message);
      setMessage('');
    }
  }
  return <form autoComplete="off" onSubmit={onSubmit} onChange={() => setMessage('')}>
    <div className="dhg-fields">{children}</div>
    {error && <p role="alert">{error}</p>}
    <button type="submit">{action}</button>
    <span role="status">{message}</span>
  </form>;
}

export function History({ item, save, today }) {
  const [type, setType] = useState('');
  const [search, setSearch] = useState('');
  const rows = item.history.map(eventLabel).filter(row => row.toLowerCase().includes(search.trim().toLowerCase()));
  const pending = pendingReceipts(item);
  function log(data) {
    save(record(item, data, today));
    setSearch('');
    setType('');
  }
  return <>
    <p>Start with the date you contacted an office outside this guide. Add events in date order. Link receipts to the matching entry using its E number. Keep official reference numbers elsewhere.</p>
    <p>After a reply or closure notice you can log a review request or close your own record. These choices only describe your history. Check the official route before taking action.</p>
    <Form action="Add event" submit={log} success="Event added to your history.">
      <Select name="type" label="Event type" options={choices(item).map(id => [id, stages[id]])} value={type} onChange={e => setType(e.target.value)}/>
      <label>Event date<input name="date" type="date" required max={today} min={item.history.at(-1)?.date}/></label>
      <Select name="office" label={type === 'transfer' ? 'Transferring office' : 'Office involved'} options={offices}/>
      {type === 'transfer' && <Select name="to" label="Receiving office" options={offices}/>}
      {type === 'receipt' && <Select name="related" label="Acknowledged contact" options={pending.map(e => [e.id, eventLabel(e)])}/>}
      {type === 'notice' && <Select name="notice" label="Notice type" options={noticeTypes}/>}
    </Form>
    <h3>My history · unverified</h3>
    <p>Contacts without a logged acknowledgement · {pending.map(e => e.id).join(', ') || 'None'}</p>
    {item.history.length === 0 ? <p>No events recorded. You can prepare a draft before contacting an office.</p> : <>
      <label>Search history by date, office or event<input type="search" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <p role="status">{rows.length ? `Showing ${rows.length} of ${item.history.length} events` : 'No matching events. Clear your search to see all.'}</p>
      <ol aria-label="User-entered status history">{rows.map(row => <li key={row}>{row}</li>)}</ol>
    </>}
    <div className="dhg-callout"><strong>Suggested follow-up</strong><p>{promptFor(item)}</p></div>
  </>;
}

export function Notes({ item, save, today }) {
  return <>
    <p>Use a short administrative reminder, such as “Ask which counter handles the correction”. Leave out people’s names, medical details, contact information and numbers. Both kinds of notes are excluded from downloads.</p>
    <Form action="Add private entry" submit={data => save(addNote(item, data, today))} success="Added to this page only.">
      <Select name="kind" label="Entry type" options={kinds}/>
      <label>Reminder without personal details<textarea name="text" required maxLength={240} spellCheck={false}/></label>
    </Form>
    {!item.notes.length && <p>No private entries yet.</p>}
    {kinds.map(kind => {
      const rows = item.notes.filter(n => n.kind === kind);
      return rows.length > 0 && <section key={kind}>
        <h3>{kind} · unverified</h3>
        <ul>{rows.map((note, i) => <li key={i}>{note.date} · {note.text}{' '}
          <button type="button" aria-label={`Delete ${kind} ${i + 1}`} onClick={() => save({ ...item, notes: item.notes.filter(n => n !== note) })}>Delete</button>
        </li>)}</ul>
      </section>;
    })}
  </>;
}
