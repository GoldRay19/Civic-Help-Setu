import { useState } from 'react';
import { analyse, build, chronology, draft, matrix, offices, outcomes, stages } from './records';
import './disclosure.css';

function Office({ value, change, label }) {
  return <label>{label}
    <select value={value} onChange={e => change(e.target.value)}>
      {Object.entries(offices).map(([id, entry]) => <option key={id} value={id}>{entry.category} · {entry.name}</option>)}
    </select>
  </label>;
}

function Review({ version, events, log }) {
  const [reply, setReply] = useState('');
  const [id, select] = useState(version.items[0].id);
  const [stage, setStage] = useState(stages[0]);
  const [office, setOffice] = useState(version.items[0].office);
  const [date, setDate] = useState('');
  const [status, setStatus] = useState('');
  const [target, setTarget] = useState('unknown');
  const rows = matrix(version, events);
  const response = stage === 'Response';
  const transfer = stage === 'Transfer';

  function record(e) {
    e.preventDefault();
    const outcome = transfer ? 'Transferred' : stage === 'Partial response' ? 'Partial' : response ? status : '';
    log({ date, stage, id, office, status: outcome, ...(transfer && { target }) });
    setDate('');
  }

  return <>
    <h3>Response matrix · version {version.number}</h3>
    <label>Redacted reply text for local comparison
      <textarea autoComplete="off" spellCheck={false} value={reply} maxLength={30000} onChange={e => setReply(e.target.value)} />
    </label>
    <p>Suggestions use item IDs or shared words and English reply phrases. A mention may still leave a question unanswered. Review the original and record your assessment below.</p>
    {rows.map(row => <article key={row.id}>
      <strong>{row.id} · {row.text}</strong>
      <p>{offices[row.office].name} · Recorded status · {row.status}</p>
      {reply.trim() && <p>Text suggestion · {analyse(row, reply)}</p>}
    </article>)}
    <form onSubmit={record} autoComplete="off">
      <label>Record item<select value={id} onChange={e => {
        select(e.target.value);
        setOffice(rows.find(row => row.id === e.target.value).office);
        setStatus('');
      }}>{rows.map(row => <option key={row.id}>{row.id}</option>)}</select></label>
      <Office label="Office handling this event" value={office} change={setOffice} />
      <label>Event<select value={stage} onChange={e => { setStage(e.target.value); setStatus(''); }}>
        {stages.map(value => <option key={value}>{value}</option>)}
      </select></label>
      {transfer && <Office label="Transferred to" value={target} change={setTarget} />}
      {response && <label>My assessment<select required value={status} onChange={e => setStatus(e.target.value)}>
        <option value="">Choose status</option>{outcomes.map(value => <option key={value}>{value}</option>)}
      </select></label>}
      <label>Event date<input required type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      <button className="btn btn-secondary">Record event</button>
    </form>
  </>;
}

export default function Disclosure() {
  const [original, write] = useState('');
  const [period, setPeriod] = useState('');
  const [office, setOffice] = useState('unknown');
  const [versions, save] = useState([]);
  const [index, select] = useState(0);
  const [events, setEvents] = useState([]);
  const [error, warn] = useState('');
  const [assignments, assign] = useState({});
  const current = versions[index];
  let preview;
  let problem;
  try {
    preview = build(original, office, period, versions.length + 1);
  } catch (error) {
    problem = error.message;
  }

  function generate() {
    const items = preview.items.map(item => ({ ...item, office: Object.hasOwn(assignments, item.text) ? assignments[item.text] : office }));
    save([...versions, { ...preview, items }]);
    select(versions.length);
  }

  function download() {
    if (!window.confirm('Review all versions for third-party or personal details. Export original wording, drafts and events to this device?')) return;
    try {
      const data = { offices, chronology: chronology(events), versions: versions.map(v => ({
        ...v, draft: draft(v), matrix: matrix(v, events),
      })) };
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'records-review.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      warn('Download unavailable. Copy the draft and timeline manually.');
    }
  }

  return <details className="disclosure">
    <summary>Public records request builder and multi-office tracker</summary>
    <p>Personal planning only. Nothing is filed and disclosure is not guaranteed. Redact names, contact details and third-party information before pasting or sharing. Work clears on leaving. Exports include original requests but exclude reply text.</p>
    <h2>Likely record holders</h2>
    <p>Check jurisdiction and ownership before applying. These departmental sources describe responsibilities, not confirmed custody. Checked 2026-12-24.</p>
    {Object.values(offices).filter(item => item.url).map(item => <p key={item.url}>
      <a href={item.url} target="_blank" rel="noreferrer">{item.name}</a> · {item.area} · {item.category}
    </p>)}
    <Office label="Default category and office" value={office} change={value => { setOffice(value); assign({}); }} />
    <label>Period or financial year<input autoComplete="off" maxLength={80} value={period} onChange={e => setPeriod(e.target.value)} /></label>
    <label>Original request · separate each record with a new line or semicolon
      <textarea spellCheck={false} autoComplete="off" maxLength={6000} placeholder="Road A repair work order; Road A inspection report" value={original} onChange={e => write(e.target.value)} />
    </label>
    {problem && <p>{problem}</p>}
    {preview?.items.map(item => <Office key={item.id} label={item.text} value={Object.hasOwn(assignments, item.text) ? assignments[item.text] : office}
      change={value => assign({ ...assignments, [item.text]: value })} />)}
    <button type="button" className="btn btn-primary" disabled={!preview} onClick={generate}>Save new draft version</button>
    {current && <>
      <label>Review version<select value={index} onChange={e => select(Number(e.target.value))}>
        {versions.map((v, i) => <option key={v.number} value={i}>Version {v.number}</option>)}
      </select></label>
      <h3>Saved original</h3><pre>{current.original}</pre>
      <h3>Draft for review</h3><pre>{draft(current)}</pre>
      <p>Each version tracks its own items. Switching versions clears pasted replies. Record events first.</p>
      <Review key={index} version={current} events={events} log={entry => setEvents([...events, entry])} />
      <h3>Chronology · all versions</h3>
      <p role="status">{events.length} recorded events</p>
      <ol>{chronology(events).map((entry, i) => <li key={i}>
        {entry.date} · {entry.id} · {entry.stage} · {offices[entry.office].name}
        {entry.target && ' → ' + offices[entry.target].name} {entry.status}
        <button type="button" className="btn btn-secondary" onClick={() => setEvents(events.filter(value => value !== entry))}>Remove {entry.id} event {i + 1}</button>
      </li>)}</ol>
      <p>For unresolved items, compare the reply with each original request and organise acknowledgements, transfer notices and missing pages for review.</p>
      <button type="button" className="btn btn-secondary" onClick={download}>Export drafts and chronology (JSON)</button>
      {error && <p role="alert">{error}</p>}
    </>}
  </details>;
}
