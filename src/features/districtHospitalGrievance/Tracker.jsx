import { useEffect, useRef, useState } from 'react';
import { areas, citation, routesFor } from './routes.js';
import { buildExport, checklist, stages, startCase, topics } from './case.js';
import { Form, History, Notes, Select } from './Entries.jsx';
import './tracker.css';

function Directory({ item, today, save }) {
  const sources = routesFor(item.area, today, item.blocked);
  function flag(id, checked) {
    save({ ...item, blocked: checked ? [...item.blocked, id] : item.blocked.filter(key => key !== id) });
  }
  return <>
    <div className="dhg-callout">
      <strong>Question for the office</strong>
      <p>{topics[item.topic][2]}</p>
    </div>
    {!sources.length ? <p role="status">No verified local reporting route for this selection. Confirm the hospital’s managing authority and ask its office where to send a written enquiry. You can still prepare a checklist and timeline.</p> : <>
      <p>Check that the hospital and service match. These are possible contacts, with no required order implied. Official pages open in a new tab. Check the office’s current instructions before disclosing anything.</p>
      <p>Mark a disputed or unreachable page to hide its guidance for this record. This sends no report. We also hide guidance after 90 days without review.</p>
      <ul className="dhg-sources">{sources.map(source =>
        <li key={source.id}>
          <h3>{source.role}</h3>
          {source.guidance && <p>{source.guidance}</p>}
          {source.url && <a href={source.url} target="_blank" rel="noreferrer">{source.title}</a>}
          <div className="dhg-citation">{citation({ ...source, warning: '' })}</div>
          <div role="status">{source.warning && <strong>{source.warning} Confirm the current route with the office.</strong>}</div>
          {source.url && <label className="dhg-check"><input type="checkbox" checked={item.blocked.includes(source.id)}
            onChange={e => flag(source.id, e.target.checked)}/>Unavailable or disputed · {source.title}</label>}
        </li>)}</ul>
    </>}
  </>;
}

function Preparation({ item, today, save }) {
  const text = buildExport(item, today);
  const [reviewed, setReviewed] = useState('');
  const [error, setError] = useState(false);
  function toggle(row, checked) {
    setReviewed('');
    save({ ...item, checks: checked ? [...item.checks, row] : item.checks.filter(r => r !== row) });
  }
  function download() {
    try {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
      link.download = 'administrative-enquiry.txt';
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      link.click();
      setError(false);
    } catch {
      setError(true);
    }
  }
  return <>
    <p>Use this list to prepare. The receiving office confirms which documents are required. Keep originals private.</p>
    <fieldset><legend>Suggested checks</legend>
      {checklist(item).map(row => <label className="dhg-check" key={row}>
        <input type="checkbox" checked={item.checks.includes(row)} onChange={e => toggle(row, e.target.checked)}/>{row}
      </label>)}
    </fieldset>
    <h3>Enquiry and download preview</h3>
    <p>The file includes the hospital selection, topic, dates, status history and source flags. It excludes notes and community observations. Save it only on a private device.</p>
    <div className="dhg-preview">{text}</div>
    <label className="dhg-check"><input type="checkbox" checked={reviewed === text} onChange={e => setReviewed(e.target.checked ? text : '')}/>I reviewed the preview for sensitive information.</label>
    <button type="button" disabled={reviewed !== text} onClick={download}>Download text checklist and history</button>
    {error && <p role="alert">Download unavailable. Copy the reviewed preview or try again.</p>}
  </>;
}

const views = {
  'Official routes': Directory,
  'Response history': History,
  'Private notes': Notes,
  'Checklist and enquiry': Preparation,
};
const firstView = 'Official routes';

export default function Tracker() {
  const [item, save] = useState(null);
  const [view, setView] = useState(firstView);
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false);
  const title = item ? view : 'Choose a hospital and concern';
  const heading = useRef(null);
  const previous = useRef(title);
  const Panel = views[view];
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener('offline', update);
    window.addEventListener('online', update);
    return () => {
      window.removeEventListener('offline', update);
      window.removeEventListener('online', update);
    };
  }, []);

  useEffect(() => {
    if (previous.current !== title) heading.current.focus();
    previous.current = title;
  }, [title]);

  function clear() {
    if (window.confirm('Clear this history, checklist and all private notes?')) {
      save(null);
      setView(firstView);
    }
  }

  return <div className="dhg ng-panel">
    <p><strong>Administrative help only.</strong> For immediate danger, contact local emergency services. This guide cannot provide medical care, submit a grievance or decide the outcome.</p>
    <p><strong>Private to this page.</strong> Leaving or refreshing clears your entries. Do not enter patient names, health details, document numbers, login information or codes.</p>
    <div role="status">{offline && 'Offline. Continue here and check official links when reconnected.'}</div>
    {item && <>
      <div className="dhg-callout">
        <strong>{areas[item.area].label}</strong>
        <p>{topics[item.topic][0]}</p>
        <div role="status">Latest user entry · {stages[item.history.at(-1)?.type] || 'No events recorded'}</div>
      </div>
      <nav aria-label="Grievance tracker">{Object.keys(views).map(name =>
        <button key={name} type="button" aria-current={view === name ? 'page' : undefined} onClick={() => setView(name)}>{name}</button>)}</nav>
    </>}
    <section aria-label={title}>
      <h2 tabIndex={-1} ref={heading}>{title}</h2>
      {item ? <Panel item={item} save={save} today={today}/> :
        <Form action="Prepare enquiry" submit={data => save(startCase(data))}>
          <Select name="area" label="District and hospital" options={Object.entries(areas).map(([id, area]) => [id, area.label])}/>
          <Select name="topic" label="Administrative concern" options={Object.entries(topics).map(([id, [label]]) => [id, label])}/>
        </Form>}
    </section>
    {item && <button type="button" className="dhg-clear" onClick={clear}>Clear record and start over</button>}
  </div>;
}
