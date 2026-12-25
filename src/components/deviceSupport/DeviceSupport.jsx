import { useState } from 'react';
import { Link } from 'react-router-dom';
import StandardPageHeader from '../common/StandardPageHeader';
import { addEntry, areas, devices, dossier, reviewDue, sources, stages, workflows } from './routes';
import './support.css';

function Choice({ label, options, value, change }) {
  return <label>{label}
    <select value={value} onChange={e => change(e.target.value)}>
      {Object.entries(options).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
    </select>
  </label>;
}

function Source({ id }) {
  const source = sources[id];
  if (source.broken) return <p><strong>Broken link flagged for review</strong> · {source.title} · Checked {source.checked}. Use the department portal above.</p>;
  return <p>
    <a href={source.url} target="_blank" rel="noreferrer">{source.title}</a> · Checked {source.checked}
    {reviewDue(source) && <strong> · Review due. {source.periodEnd && 'This approval period ended on ' + source.periodEnd + '. '}Confirm current guidance.</strong>}
  </p>;
}

function History({ device, path, rows, update }) {
  const [date, setDate] = useState('');
  const [stage, setStage] = useState(stages[0]);
  const [error, setError] = useState('');
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0,10);

  function save(event) {
    event.preventDefault();
    try {
      update(addEntry(rows, date, stage, path, today));
      setDate('');
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  function download() {
    try {
      const url = URL.createObjectURL(new Blob([dossier(device, rows)], { type: 'text/plain;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'service-history.txt';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError('Download unavailable. Copy the service history below.');
    }
  }

  return <section>
    <h2>Service history · {devices[device][0]}</h2>
    <p>Entries stay on this page until you leave. Download includes this device category and its dated stages across all four routes. Keep the file private.</p>
    <form onSubmit={save} autoComplete="off">
      <label>Service date<input type="date" max={today} required value={date} onChange={e => setDate(e.target.value)} /></label>
      <Choice label="Service stage" options={Object.fromEntries(stages.map(s => [s,s]))} value={stage} change={setStage} />
      <button className="btn btn-primary">Record event · {workflows[path].name}</button>
    </form>
    {error && <p role="alert">{error}</p>}
    <p role="status">{rows.length ? 'Events recorded · ' + rows.length : 'No events for this category.'}</p>
    <ol>{rows.map(row => {
      const text = [row.date, workflows[row.path].name, row.stage].join(' · ');
      return <li key={text}>{text} <button className="btn btn-secondary" aria-label={'Remove ' + text}
        onClick={() => { update(rows.filter(item => item !== row)); setError(''); }}>Remove</button></li>;
    })}</ol>
    <button className="btn btn-secondary" disabled={!rows.length} onClick={download}>Download repair dossier</button>
  </section>;
}

const names = items => Object.fromEntries(Object.entries(items).map(([key, value]) => [key, value.name || value[0]]));
export default function DeviceSupport() {
  const [device, choose] = useState('');
  const [area, locate] = useState('india');
  const [path, select] = useState('repair');
  const [helper, assist] = useState(false);
  const [format, prefer] = useState('plain language');
  const [history, setHistory] = useState({});
  const [progress, setProgress] = useState({});
  const route = workflows[path];
  const formats = ['plain language', 'accessible text by email', 'large print', 'sign language interpretation', 'audio instructions'];
  return <div className="container section device-support">
    <StandardPageHeader eyebrow="Public support" title="Assistive device repair and support"
      subtitle="Prepare for a service visit without uploading medical records. Device selection does not establish disability or eligibility." />
    <section>
      <Choice label="Device category" options={{ '': 'Choose a category', ...names(devices) }} value={device} change={choose} />
      <Choice label="Location" options={names(areas)} value={area} change={locate} />
      <Choice label="Support route" options={names(workflows)} value={path} change={select} />
      <Choice label="Communication preference" options={Object.fromEntries(formats.map(s => [s,s]))} value={format} change={prefer} />
      <label><input type="checkbox" checked={helper} onChange={e => assist(e.target.checked)} /> Caregiver-assisted mode</label>
      {helper && <p>Ask permission before recording or downloading anything. Read the checklist together and let the device user choose the next step.</p>}
      <p aria-live="polite">Suggested request · {helper ? 'I am helping with permission. Please address the device user directly.' : 'I am requesting support.'} Could you provide {format}?</p>
    </section>
    {!device ? <p role="status">Select a device to see support contacts and preparation steps.</p> : <>
      <section>
        <h2>{route.name} · {areas[area][0]}</h2>
        <p>{route.advice}</p>
        {route.sources.map(id => <Source key={id} id={id} />)}
        <h3>Referral options</h3>
        {[devices[device], areas[area]].map(([name, advice, id]) => <article key={name}><p>{advice}</p><Source id={id} /></article>)}
        {area === 'kerala' && <Source id="legacy" />}
        <p>These are starting points. Confirm available services, accessibility and charges directly.</p>
        <Link to="/service-feedback" target="_blank" rel="noreferrer">Report a broken link or outdated guidance</Link>
        <p>Include only the public page title and URL. Leave out personal details.</p>
        <h3>Preparation checklist</h3>
        {route.checklist.map(text => {
          const key = [device, path, text].join('/');
          return <label key={key}><input type="checkbox" checked={Boolean(progress[key])}
            onChange={e => setProgress({ ...progress, [key]: e.target.checked })} /> {text}</label>;
        })}
      </section>
      <History key={device} device={device} path={path} rows={history[device] || []}
        update={rows => setHistory({ ...history, [device]: rows })} />
    </>}
  </div>;
}
