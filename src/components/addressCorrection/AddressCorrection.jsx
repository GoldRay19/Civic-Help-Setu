import { useState } from 'react';
import StandardPageHeader from '../common/StandardPageHeader';
import { addEvent, compare, fields, freshness, jurisdictions, records, routes } from './routes';
import './worksheet.css';

function Choice({ label, options, value, change }) {
  return <label>{label}<select value={value} onChange={e => change(e.target.value)}>
    {Object.entries(options).map(([key,title]) => <option key={key} value={key}>{title}</option>)}
  </select></label>;
}

function Worksheet({ clear }) {
  const [area, locate] = useState('other');
  const [target, select] = useState('tax');
  const [worksheets, setWorksheets] = useState({});
  const rows = worksheets[area] || {};
  const setRows = value => setWorksheets({ ...worksheets, [area]: value });
  const [proposals, setProposals] = useState({});
  const proposal = proposals[area + target] || '';
  const propose = value => setProposals({ ...proposals, [area + target]: value });
  const [history, update] = useState([]);
  const [error, warn] = useState('');
  const route = routes[area]?.[target];
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0,10);
  const matches = compare(rows);

  function input(id, field, label, type = 'text') {
    return <label key={field}>{label}<input type={type} max={type === 'date' ? today : undefined}
      maxLength={field === 'reference' ? 4 : 160} autoComplete="off" spellCheck={false}
      value={rows[id]?.[field] || ''} onChange={e => setRows({ ...rows, [id]: { ...rows[id], [field]: e.target.value } })} /></label>;
  }

  function save(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      update(addEvent(history, { ...values, area, target }, today));
      event.currentTarget.reset();
      warn('');
    } catch (err) { warn(err.message); }
  }

  return <div className="address-sheet container section">
    <StandardPageHeader eyebrow="Municipal services" title="Address correction worksheet"
      subtitle="Compare records for one property. Differences cannot establish title, ownership or boundaries. Resolve disputes separately with qualified help." />
    <div className="sheet-private">
      <p>Use abbreviated details. Never enter credentials, OTPs or identity numbers. Nothing is filed, saved to your account or sent to an authority. Leaving clears this page.</p>
      <Choice label="Municipality" options={jurisdictions} value={area} change={locate} />
      <Choice label="Record to correct" options={records} value={target} change={select} />
      <h2>Compare existing records</h2>
      <div className="sheet-grid">
        {Object.entries(records).map(([id,title]) => <fieldset key={id}><legend>{title}</legend>
          {id !== 'ward' && input(id, 'reference', id === 'tax' ? 'Property ID (last 4 only)' : 'Utility reference (last 4 only)')}
          {Object.entries(fields).map(([key,name]) => input(id,key,name))}
          {input(id,'checked','Ward / locality last checked','date')}
        </fieldset>)}
      </div>
    </div>
    <section aria-live="polite">
      <h2>{jurisdictions[area]} · {records[target]}</h2>
      {route ? <article key={area + target}>
        <h3>Likely contact · {route.authority}</h3>
        <p>{route.guidance}</p>
        <a href={route.url} target="_blank" rel="noreferrer">Official source and instructions · checked {route.checked}</a>
        {freshness(route.checked,today) !== 'Recently checked' && <strong> · Recheck this source</strong>}
        <h3>Evidence checklist</h3>
        {route.evidence?.map(text => <label key={text}><input type="checkbox" /> {text}</label>) ||
          <p>Correction evidence requirements unverified. Ask the linked office which documents it accepts.</p>}
      </article> : <p>No verified local route here. Confirm the issuing authority on your record before sharing information.</p>}
      <h3>Comparison of entered text</h3>
      <p>Case and repeated spaces are ignored. Blank entries and unrelated identifiers are excluded.</p>
      {matches.map(row => <p key={row.key}>{row.title} · <strong>{row.status}</strong></p>)}
      <h3>Ward and locality checks</h3>
      <p>Review reminder after 90 days, a planning interval only. A recent check does not confirm an official mapping.</p>
      {Object.entries(records).map(([id,title]) => <p key={id}>{title} · {rows[id]?.checked || 'Undated'} · {freshness(rows[id]?.checked,today)}</p>)}
    </section>
    <label className="sheet-private">Requested wording for review (included in print)
      <textarea value={proposal} onChange={e => propose(e.target.value)} autoComplete="off" spellCheck={false} maxLength={400} />
    </label>
    <h2>Request summary</h2>
    <p>Please review the address on my {records[target].toLowerCase()} record and confirm the correction process and evidence needed.</p>
    <p className="sheet-proposal">{proposal || 'Requested wording to be supplied privately.'}</p>
    <h2>Handoffs and replies</h2>
    <form key={area + target} className="sheet-private" autoComplete="off" onSubmit={save}>
      <label>Event date<input required type="date" name="date" max={today} /></label>
      <label>Responsible office<input required name="office" maxLength={100} /></label>
      <label>Next office (optional)<input name="next" maxLength={100} /></label>
      <label>Response or handoff note (private)<textarea required name="response" spellCheck={false} maxLength={500} /></label>
      <button className="btn btn-secondary">Add event</button>
      {error && <p role="alert">{error}</p>}
    </form>
    <p role="status">{history.length} events across all records</p>
    <ol className="sheet-private">{history.map((item,i) => <li key={i}>{item.date} · {jurisdictions[item.area]} · {records[item.target]} · {item.office}
      {item.next && ' → ' + item.next} · {item.response}
      <button type="button" className="btn btn-secondary" onClick={() => update(history.filter(entry => entry !== item))}>Remove event {i+1}</button>
    </li>)}</ol>
    <div className="sheet-private">
      <p>Print includes your requested wording, comparison statuses and review dates. Existing addresses, references and reply notes are hidden. Check for personal details before sharing.</p>
      <button className="btn btn-primary" onClick={() => window.print()}>Print request summary</button>
      <button className="btn btn-secondary" onClick={() => { if (window.confirm('Clear the entire worksheet and history?')) clear(); }}>Clear worksheet</button>
    </div>
  </div>;
}

export default function AddressCorrection() {
  const [version, reset] = useState(0);
  return <Worksheet key={version} clear={() => reset(version + 1)} />;
}
