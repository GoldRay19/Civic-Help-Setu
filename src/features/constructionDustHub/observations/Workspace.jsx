import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { areas, citation, referral } from './sources.js';
import { complaint, indicators, observation, visibility } from './log.js';
import Evidence from './Evidence.jsx';
import '../hub.css';
import './observations.css';

function Sources({ area, date, today }) {
  const { recipient, references } = referral(area, date, today);
  return <section aria-label="Authority and guidance">
    <h3>Where to ask for review · {areas[area].name}</h3>
    <p role="status">{recipient || 'Route unconfirmed. Confirm the municipal boundary and pollution authority before sending anything.'}</p>
    <p>Only the authority can decide which requirements apply. A hidden exit, obstructed view or missing sign cannot establish a breach.</p>
    <ul className="dust-list">{references.map(row => <li key={row.id}>
      {row.url && <a target="_blank" rel="noreferrer" href={row.url}>{row.title} (PDF)</a>}
      {row.usable && <p>{row.explanation}</p>}
      {row.warning && <p className="dust-alert">{row.warning}</p>}
      <small>{citation({ ...row, warning: '' })}</small>
    </li>)}</ul>
  </section>;
}

function EntryForm({ entries, add, today }) {
  const [area, setArea] = useState('');
  const [date, setDate] = useState(today);
  const [indicator, setIndicator] = useState('');
  const [error, setError] = useState('');
  function save(event) {
    event.preventDefault();
    try {
      add(observation(Object.fromEntries(new FormData(event.currentTarget)), entries, today));
      setError('');
      setIndicator('');
      event.currentTarget.elements.result.value = '';
    } catch (err) {
      setError(err.message);
    }
  }
  return <section className="dust-panel" aria-labelledby="entry-title">
    <h2 id="entry-title">1. Record one visible control</h2>
    <p>Stay in a safe public place. Never enter the site or confront workers. Skip anything you cannot see. Leave out addresses, names, plates and identifying landmarks.</p>
    <form onSubmit={save} autoComplete="off">
      <div className="dust-grid">
        <label className="dust-field">Jurisdiction
          <select name="area" required value={area} onChange={e => setArea(e.target.value)}>
            <option value="">Choose the site boundary</option>
            {Object.entries(areas).map(([id, row]) => <option key={id} value={id}>{row.name}</option>)}
          </select>
        </label>
        <label className="dust-field">Broad locality or district
          <input name="locality" required maxLength={50} placeholder="Area name only" spellCheck={false}/>
        </label>
        <label className="dust-field">Observation date
          <input name="date" required type="date" max={today} value={date} onChange={e => setDate(e.target.value)}/>
        </label>
        <label className="dust-field">Control
          <select name="indicator" required value={indicator} onChange={e => setIndicator(e.target.value)} aria-describedby="control-cue">
            <option value="">Choose a control</option>
            {Object.entries(indicators).map(([id, row]) => <option key={id} value={id}>{row.label}</option>)}
          </select>
        </label>
        <label className="dust-field">What could you see?
          <select name="result" required>
            <option value="">Choose a result</option>
            {Object.entries(visibility).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
      </div>
      <p id="control-cue" aria-live="polite">{indicators[indicator]?.cue || 'Record what was visible, without guessing how equipment works.'}</p>
      {error && <p role="alert" className="dust-alert">{error}</p>}
      <button className="dust-btn dust-btn--primary">Add to private log</button>
    </form>
    {area && <Sources area={area} date={date} today={today}/>}
  </section>;
}

function Draft({ entry, today }) {
  const [details, setDetails] = useState(false);
  const [review, setReview] = useState('');
  const [failed, setFailed] = useState(false);
  const text = complaint(entry, today, details);
  function download() {
    try {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
      link.download = 'review-request.txt';
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      link.click();
    } catch {
      setFailed(true);
    }
  }
  return <section className="dust-panel" aria-labelledby="draft-title">
    <h2 id="draft-title">3. Review the complaint draft</h2>
    <p>Only the selected observation is included. This file excludes photos and uses the month by default. If identification could put you at risk, keep the draft private. An external service may request identifying details.</p>
    <label className="dust-check"><input type="checkbox" checked={details} onChange={e => { setDetails(e.target.checked); setReview(''); }}/>
      Include the exact day and broad locality in this draft</label>
    <div className="site-draft">{text}</div>
    <label className="dust-check"><input type="checkbox" checked={review === text} onChange={e => setReview(e.target.checked ? text : '')}/>
      I reviewed the wording and location for accuracy and privacy.</label>
    <button className="dust-btn dust-btn--primary" disabled={review !== text} onClick={download}>Download text draft</button>
    {failed && <p role="alert">Download unavailable. You can copy the reviewed draft.</p>}
  </section>;
}

export default function Workspace({ today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' }) }) {
  const [entries, setEntries] = useState([]);
  const [selected, setSelected] = useState(null);
  const [message, setMessage] = useState('');
  const counter = useRef(0);
  const log = useRef(null);
  const active = entries.find(e => e.id === selected);

  function add(data) {
    const id = ++counter.current;
    setEntries(previous => [...previous, { ...data, id }]);
    setSelected(id);
    setMessage('Observation added. Review the selected entry below.');
    log.current.focus();
  }
  function remove() {
    const rest = entries.filter(e => e.id !== selected);
    setEntries(rest);
    setSelected(rest.at(-1)?.id ?? null);
    setMessage('Observation and any attached copy removed.');
    log.current.focus();
  }
  function attach(photo) {
    setEntries(previous => previous.map(e => e.id === selected ? { ...e, photo } : e));
  }
  return <main className="dust-hub site-observations">
    <header className="dust-panel dust-hero">
      <Link to="/learn/construction-dust-control-hub">Construction dust and follow-up hub</Link>
      <h1>Construction-site dust observations</h1>
      <p>Compare what you see with published guidance and prepare a request for review. This page makes no legal finding, measures no pollution and sends no complaint.</p>
      <strong>Private to this page. Leaving or reloading clears your log. Downloaded copies remain on your device.</strong>
    </header>
    <EntryForm entries={entries} add={add} today={today}/>
    <section className="dust-panel" aria-labelledby="log-title">
      <h2 id="log-title" ref={log} tabIndex={-1}>2. Private observation log ({entries.length})</h2>
      <div role="status">{message}</div>
      {!active ? <p>No entries yet. Add an observation above to prepare a draft.</p> : <>
        <label className="dust-field">Selected observation
          <select value={selected} onChange={e => { setSelected(Number(e.target.value)); setMessage('Selection changed.'); }}>
            {entries.map(e => <option value={e.id} key={e.id}>#{e.id} · {e.date} · {e.locality} · {indicators[e.indicator].label} · {visibility[e.result]}</option>)}
          </select>
        </label>
        <p>{areas[active.area].name} · {active.locality} · {active.date}</p>
        <p><strong>{indicators[active.indicator].label}</strong> · {visibility[active.result]}</p>
        <Evidence key={selected} photo={active.photo} onChange={attach}/>
        <div className="dust-btn-row"><button className="dust-btn" onClick={remove}>Delete selected observation</button></div>
      </>}
    </section>
    {active && <Draft key={selected} entry={active} today={today}/>}
  </main>;
}
