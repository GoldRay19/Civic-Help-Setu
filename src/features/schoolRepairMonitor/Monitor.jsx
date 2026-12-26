import { useEffect, useRef, useState } from 'react';
import { checklist, events, facilities, facilityName, newCase, summary } from './monitor.js';
import { citation, jurisdictions, sourcesFor } from './sources.js';
import { Choice, EntryForm, History, Notes, Notices } from './Register.jsx';
import './monitor.css';

function Sources({ item, today }) {
  return <>
    <p>Check who manages the school. Ask its office for the latest public inspection record, who handles repairs and how to request a correction. Keep any acknowledgement for follow-up.</p>
    {item.area === 'unknown' && <p className="srm-warning">Local reporting route unavailable. Confirm the responsible office directly with the school.</p>}
    <p>Official links open in a new tab. This guide sends nothing to the authority. Sources checked more than 90 days ago need review.</p>
    <ul>{sourcesFor(item.area, today).map(source =>
      <li key={source.key}>
        <h3>{source.url ? <a href={source.url} target="_blank" rel="noreferrer">{source.title}</a> : source.title}</h3>
        {source.guidance && <p>{source.guidance}</p>}
        <div>{citation({ ...source, warning: '' })}</div>
        {source.warning && <strong className="srm-warning">{source.warning}</strong>}
      </li>)}</ul>
  </>;
}

function Enquiry({ item, today, save }) {
  const [reviewed, setReviewed] = useState(false);
  const [error, setError] = useState(false);
  const text = summary(item, today);
  function toggle(row, checked) {
    setReviewed(false);
    save({ ...item, checks: checked ? [...item.checks, row] : item.checks.filter(r => r !== row) });
  }
  function download() {
    try {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
      link.download = 'school-repair-enquiry.txt';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      setError(false);
    } catch {
      setError(true);
    }
  }
  return <>
    <fieldset>
      <legend>Preparation checklist</legend>
      {checklist(item).map(row => <label className="srm-check" key={row}>
        <input type="checkbox" checked={item.checks.includes(row)} onChange={e => toggle(row, e.target.checked)}/>{row}
      </label>)}
    </fieldset>
    <h3>Download preview</h3>
    <p>This includes your school label, notice references and history. Private notes and observations are excluded. Keep the downloaded file somewhere private.</p>
    <div className="srm-preview">{text}</div>
    <label className="srm-check"><input type="checkbox" checked={reviewed} onChange={e => setReviewed(e.target.checked)}/>I checked the preview for personal details.</label>
    <button type="button" disabled={!reviewed} onClick={download}>Download enquiry and checklist</button>
    {error && <p role="alert">Download unavailable. Copy the reviewed preview or try again.</p>}
  </>;
}

const panels = {
  'Authority and sources': Sources,
  'Notices': Notices,
  'Repair history': History,
  'Private notes': Notes,
  'Enquiry and checklist': Enquiry,
};
const firstPanel = Object.keys(panels)[0];

export default function Monitor() {
  const [item, save] = useState(null);
  const [panel, setPanel] = useState(firstPanel);
  const [offline, setOffline] = useState(() => !navigator.onLine);
  const heading = useRef(null);
  const active = item ? panel : 'Start a school record';
  const previous = useRef(active);
  const Panel = panels[panel];
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  useEffect(() => {
    if (previous.current !== active) heading.current.focus();
    previous.current = active;
  }, [active]);

  function clear() {
    if (window.confirm('Erase this record, including all notices, updates and notes?')) {
      save(null);
      setPanel(firstPanel);
    }
  }

  return <div className="srm ng-panel">
    <p><strong>Private to this page.</strong> Leaving or reloading clears the record. Use a school alias. Leave out names of people, identity numbers, credentials and personal documents.</p>
    <p>Only the responsible authority can make a safety finding or confirm a repair. This guide cannot file a complaint.</p>
    <div role="status">{offline && 'Offline. Continue on this page and check official links when connected.'}</div>
    {item && <>
      <div className="srm-overview">
        <strong>{item.school} · {facilityName(item.facility)}</strong>
        <div>{jurisdictions[item.area].label}</div>
        <div role="status">Latest user entry · {events[item.history.at(-1)?.type] || 'No updates recorded'}</div>
      </div>
      <nav aria-label="School repair record">{Object.keys(panels).map(name =>
        <button type="button" key={name} aria-current={panel === name ? 'step' : undefined}
          onClick={() => setPanel(name)}>{name}</button>)}</nav>
    </>}
    <section aria-label={active}>
      <h2 ref={heading} tabIndex={-1}>{active}</h2>
      {item ? <Panel item={item} save={save} today={today}/> :
        <EntryForm action="Start record" onSave={data => save(newCase(data))}>
          <label>School alias<input name="school" required maxLength={70} placeholder="Example School"/></label>
          <Choice name="area" label="School authority" options={Object.entries(jurisdictions).map(([id, j]) => [id, j.label])}/>
          <Choice name="facility" label="Facility to follow up" options={facilities.map(id => [id, facilityName(id)])}/>
        </EntryForm>}
    </section>
    {item && <button type="button" className="srm-clear" onClick={clear}>Clear private record</button>}
  </div>;
}
