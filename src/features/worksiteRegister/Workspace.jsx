import { useRef, useState } from 'react';
import { AddEntry, Start } from './Forms';
import { checklist, describe, portable, stageOf, summary, types } from './register';
import { offices, routesFor, sourceDetails } from './sources';
import './workspace.css';

function RegisterList({ data, today }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const results = data.entries.filter(entry => (!filter || entry.kind === filter)
    && describe(entry, today).toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <h2>Worksite register</h2>
    <div className="wr-fields">
      <label>Search records<input type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <label>Filter records<select value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="">All records</option>
        {Object.entries(types).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
      </select></label>
    </div>
    <p role="status">{!data.entries.length ? 'No entries yet. Add a notice or observation to begin.'
      : !results.length ? 'No matching records. Clear the search or change the filter.' : results.length + ' records in entry order'}</p>
    <ol className="wr-list">{results.map(entry => <li key={entry.id}>
      <h3>{entry.id} · {types[entry.kind]} · <time dateTime={entry.date}>{entry.date}</time></h3>
      {entry.kind === 'notice' ? <>
        <p>{entry.category} · User-entered reference, verify independently</p>
        <strong>{entry.url ? <a href={entry.url} target="_blank" rel="noreferrer">{entry.title}</a> : entry.title}</strong>
        <p>{sourceDetails(entry, today)}</p>
      </> : <p>{entry.category || entry.office} {entry.reference} · {entry.kind === 'private' ? 'Excluded from exports' : 'User-reported, unverified'}</p>}
      <p>{entry.note}</p>
      {entry.notice && <p>Related notice {entry.notice}</p>}
    </li>)}</ol>
  </>;
}

function History({ data, today, update }) {
  const routes = routesFor(data);
  const events = data.entries.filter(e => e.office);
  return <>
    <h2>Find the responsible office</h2>
    <p>Compare the site board with the latest public work order. Ask the issuing office to confirm responsibility and check any conflicting details before requesting a correction.</p>
    <label>Responsible authority level
      <select value={data.office} onChange={event => update({ ...data, office: event.target.value })}>
        {offices.map(office => <option key={office}>{office}</option>)}
      </select>
    </label>
    <p role="status">{routes.length} official references for this selection</p>
    {routes.length ? routes.map(route => <article key={route.url}>
      <h3><a href={route.url} target="_blank" rel="noreferrer">{route.title}</a></h3>
      <p>{route.guidance}</p><p>{sourceDetails(route, today)}</p>
    </article>) : <p>No verified route listed for this combination. Confirm the channel directly with the office named on the notice.</p>}
    <h2>Enquiry history</h2>
    <p>Prepare your question under Review and export. If you send it separately, add “Enquiry sent” to unlock acknowledgement, response and follow-up entries. Record closure only after a response.</p>
    {events.length ? <ol aria-label="User-reported enquiry history">{events.map(entry =>
      <li key={entry.id}><time dateTime={entry.date}>{entry.date}</time> · {types[entry.kind]} · {entry.office} · {entry.reference} {entry.note}</li>
    )}</ol> : <p>No correspondence recorded.</p>}
  </>;
}

function Review({ data, today, update }) {
  const [reviewed, setReviewed] = useState(false);
  const [error, setError] = useState(false);
  const text = summary(data, today);
  function download(json) {
    try {
      const content = json ? JSON.stringify(portable(data, today)) : text;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([content], { type: json ? 'application/json' : 'text/plain;charset=utf-8' }));
      link.download = 'worksite-register.' + (json ? 'json' : 'txt');
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      setError(false);
    } catch { setError(true); }
  }
  return <>
    <h2>Preparation checklist</h2>
    <p>Use this list to organise evidence. Check any required documents with the office.</p>
    {checklist.map(label => <label className="wr-check" key={label}>
      <input type="checkbox" checked={data.checks.includes(label)} onChange={e => {
        setReviewed(false);
        update({ ...data, checks: e.target.checked ? [...data.checks, label] : data.checks.filter(item => item !== label) });
      }} />{label}
    </label>)}
    <h2>Enquiry and evidence index</h2>
    <pre>{text}</pre>
    <p>Both files include site details and all non-private entries, even when filtered. The JSON copy lets you resume later. Store it on a trusted device.</p>
    <label className="wr-check"><input type="checkbox" checked={reviewed} onChange={e => setReviewed(e.target.checked)} />I reviewed the entries for accuracy and personal details.</label>
    <div className="wr-actions">
      <button disabled={!reviewed} onClick={() => download(false)}>Download enquiry and checklist</button>
      <button disabled={!reviewed} onClick={() => download(true)}>Download register JSON</button>
    </div>
    {error && <p role="alert">Download failed. Try again or copy the reviewed preview.</p>}
  </>;
}

const pages = ['Register', 'Add record', 'Office and history', 'Review and export'];

export default function Workspace() {
  const [data, setData] = useState(null);
  const [page, setPage] = useState('Register');
  const [message, setMessage] = useState('');
  const [confirm, setConfirm] = useState(false);
  const panel = useRef(null);
  const today = new Date().toISOString().slice(0, 10);
  function navigate(next, status = '') {
    setPage(next);
    setMessage(status);
    setConfirm(false);
    panel.current.focus();
  }
  function open(next) {
    setData(next);
    navigate('Register', data ? 'Record added to this page.' : 'Register opened.');
  }
  return <section className="wr ng-panel" aria-label="Worksite evidence">
    <p>Only the competent authority can confirm findings. Nothing is filed or saved automatically. Leaving this page clears your entries.</p>
    <p>Keep names, contact details, identity numbers, passwords and OTPs out of every field.</p>
    {data && <>
      <header>
        <h2>{data.site}</h2>
        <p>{data.district}, {data.state} · {data.work} · {data.office}</p>
        <strong>User-reported status · {types[stageOf(data)] || 'Preparing an enquiry'}</strong>
      </header>
      <nav className="wr-actions" aria-label="Register sections">{pages.map(title =>
        <button key={title} aria-current={page === title ? 'page' : undefined} onClick={() => navigate(title)}>{title}</button>
      )}</nav>
    </>}
    <p role="status">{message}</p>
    <div className="wr-panel" ref={panel} tabIndex={-1} role="region" aria-label={data ? page : 'Open register'}>
      {!data ? <Start open={open} today={today} /> : <>
        {page === 'Register' && <RegisterList data={data} today={today} />}
        {page === 'Add record' && <AddEntry data={data} today={today} open={open} />}
        {page === 'Office and history' && <History data={data} today={today} update={setData} />}
        {page === 'Review and export' && <Review data={data} today={today} update={setData} />}
      </>}
    </div>
    {data && <div className="wr-actions">{confirm ? <>
      <p>Clear all entries on this page? Downloaded files will remain.</p>
      <button onClick={() => { setData(null); navigate('Register', 'Page cleared.'); }}>Confirm clear</button>
      <button onClick={() => setConfirm(false)}>Cancel</button>
    </> : <button onClick={() => setConfirm(true)}>Clear register</button>}</div>}
  </section>;
}
