import { useState } from 'react';
import { areas, offices, works } from './sources';
import { append, availability, createRegister, documents, evidence, optionsFor, restore, types } from './register';

function Select({ label, name, items, onChange, optional = false }) {
  return <label>{label}
    <select name={name} required={!optional} defaultValue="" onChange={onChange}>
      <option value="">{optional ? 'No link' : 'Choose…'}</option>
      {items.map(item => typeof item === 'string'
        ? <option key={item}>{item}</option>
        : <option key={item.id} value={item.id}>{item.label}</option>)}
    </select>
  </label>;
}

function RecordForm({ children, save, button }) {
  const [error, setError] = useState('');
  function submit(event) {
    event.preventDefault();
    try {
      save(Object.fromEntries(new FormData(event.currentTarget)));
    } catch (err) {
      setError(err.message);
    }
  }
  return <form onSubmit={submit} autoComplete="off">
    <div className="wr-fields">{children}</div>
    {error && <p role="alert">{error}</p>}
    <button type="submit">{button}</button>
  </form>;
}

export function Start({ open, today }) {
  const [other, setOther] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  async function resume(event) {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = '';
    setError('');
    setLoading(true);
    try {
      if (!/\.json$/i.test(file.name) || file.size > 2000000) {
        setError('Choose a register JSON file up to 2 MB.');
        return;
      }
      open(restore(await file.text(), today));
    } catch {
      setError('Unable to read this file. Try an unchanged register JSON copy or start a new register.');
    } finally {
      setLoading(false);
    }
  }
  return <>
    <h2>Start a register</h2>
    <p>Use one register per worksite. Look for the issuing or executing office on the board or work order. The contractor listed there may have a different role.</p>
    <fieldset disabled={loading}>
      <legend>Public site details</legend>
      <RecordForm button="Start register" save={input => open(createRegister(input))}>
        <label>Public project or worksite label<input name="site" required maxLength={120} /></label>
        <Select label="Work type" name="work" items={works} />
        <Select label="State or UT" name="area" items={areas} onChange={e => setOther(e.target.value === areas.at(-1))} />
        {other && <label>State or UT name<input name="state" required maxLength={60} /></label>}
        <label>District<input name="district" required maxLength={80} /></label>
        <Select label="Responsible authority level" name="office" items={offices} />
        <label>Question for the office (optional)<textarea name="question" maxLength={300} placeholder="Which notice describes the revised work?" /></label>
      </RecordForm>
    </fieldset>
    <h2>Resume a register</h2>
    <label>Open a register JSON copy on this device (up to 2 MB)
      <input type="file" accept=".json" disabled={loading} onChange={resume} />
    </label>
    {loading && <p role="status">Checking the register…</p>}
    {error && <p role="alert">{error}</p>}
  </>;
}

function NoticeFields({ today }) {
  return <>
    <Select label="Document type" name="category" items={documents} />
    <label>Official title<input name="title" required maxLength={120} /></label>
    <label>Issuing office<input name="authority" required maxLength={120} /></label>
    <Select label="Source availability" name="availability" items={availability} />
    <label>Government URL (optional if unavailable)<input type="url" name="url" placeholder="https://…" maxLength={500} /></label>
    <label>Publication date (if known)<input type="date" name="published" max={today} /></label>
    <label>Effective date (if known)<input type="date" name="effective" /></label>
    <label>Last checked by you (if known)<input type="date" name="checked" max={today} /></label>
  </>;
}

export function AddEntry({ data, today, open }) {
  const [kind, setKind] = useState('notice');
  const notices = data.entries.filter(item => item.kind === 'notice').map(item => ({ id: item.id, label: item.id + ' · ' + item.title }));
  const observation = kind === 'visit' || kind === 'community';
  const correspondence = !observation && kind !== 'notice' && kind !== 'private';
  return <>
    <h2>Add a record</h2>
    <label>Record type<select value={kind} onChange={e => setKind(e.target.value)}>
      {optionsFor(data).map(key => <option key={key} value={key}>{types[key]}</option>)}
    </select></label>
    {kind === 'notice' && <p>Copy a published title and scope. If the board has no public link, select Unavailable. A government domain alone cannot verify a notice.</p>}
    {observation && <p>Record what was visible from a public place. Keep images and names out of the register. Use a short evidence label or page reference.</p>}
    {kind === 'private' && <p>This note will disappear when you leave the page. Both downloads exclude it.</p>}
    {correspondence && <p>Log only events that have already happened outside this tool. Keep the original receipt separately.</p>}
    <RecordForm key={kind} save={input => open(append(data, { ...input, kind }, today))} button="Add to register">
      <label>Record date<input name="date" type="date" required max={today} /></label>
      {kind === 'notice' && <NoticeFields today={today} />}
      {observation && <Select label="Evidence category" name="category" items={evidence} />}
      {correspondence && <>
        <label>Office handling the enquiry<input name="office" required maxLength={120} /></label>
        <label>Receipt alias (optional)<input name="reference" placeholder="e.g. First reply" maxLength={32} /></label>
      </>}
      {kind !== 'private' && notices.length > 0 && <Select label="Related notice (optional)" name="notice" items={notices} optional />}
      <label>{kind === 'notice' ? 'Published scope or change' : 'Short factual note'}<textarea name="note" required maxLength={400} /></label>
    </RecordForm>
  </>;
}
