import { useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { devices, dossier, formats, guidance, outcomes, paths, preparation, reportReasons, sourceAge, sourceReport, sources, states, validEntry } from './lifecycle';
import './deviceLifecycle.css';

function saveFile(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Select({ label, value, options, onChange }) {
  return <label>{label}<select value={value} onChange={e => onChange(e.target.value)}>
    {Array.isArray(options) ? options.map(v => <option key={v}>{v}</option>) :
      Object.entries(options).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
  </select></label>;
}

const checklist = [
  'Locate the purchase receipt or distribution acknowledgement',
  'Check the warranty terms or service reference privately',
  'Note the device problem without including medical information',
  'Ask the service provider about appointment and document requirements',
];

export default function DeviceNavigator() {
  const auth = useOptionalAuth();
  const [context, setContext] = useState({ device: 'mobility', path: 'repair', state: 'Delhi', supplier: 'Unknown' });
  const [preference, setPreference] = useState(formats[0]);
  const [caregiver, setCaregiver] = useState(false);
  const [checked, setChecked] = useState([]);
  const [date, setDate] = useState('');
  const [outcome, setOutcome] = useState(outcomes[0]);
  const [history, setHistory] = useState([]);
  const [reviewed, setReviewed] = useState(false);
  const [message, setMessage] = useState('');
  const [reports, setReports] = useState([]);
  const [reportSource, setReportSource] = useState('adip');
  const [reportReason, setReportReason] = useState('Outdated information');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(null);
  const tasks = [...checklist, ...preparation(context.path)];
  const result = guidance(context);
  const today = new Date().toISOString().slice(0, 10);

  function change(key, value) {
    setContext(old => ({ ...old, [key]: value }));
    setHistory([]); setChecked([]); setReviewed(false); setMessage('Context changed. Local history and checklist cleared.');
  }
  function add(event) {
    event.preventDefault();
    if (!validEntry(date, outcome, today)) { setMessage('Choose a valid past or current date.'); return; }
    setHistory(old => [...old, { date, outcome }].sort((a, b) => a.date.localeCompare(b.date)));
    setDate(''); setReviewed(false); setMessage('Service event added locally.');
  }
  function exportSheet(type) {
    const data = dossier(context, history, preference, caregiver);
    if (type === 'history') saveFile('device-service-history.json', JSON.stringify(data, null, 2), 'application/json');
    else saveFile('device-appointment-preparation.txt', [
      'Appointment preparation', data.device, data.pathway, data.region,
      'Communication: ' + preference, 'Caregiver-assisted: ' + (caregiver ? 'Yes' : 'No'),
      ...tasks.map((item, i) => (checked.includes(i) ? '[x] ' : '[ ] ') + item),
      ...data.sources.map(s => s.title + ' · ' + s.url + ' · Checked ' + s.checked),
    ].join('\n'), 'text/plain');
    setReviewed(false); setMessage('Export prepared. Keep downloaded files private.');
  }

  async function reviewRequest(method, body) {
    setBusy(true); setMessage('');
    try {
      const token = method === 'POST' ? null : await auth?.getSessionToken?.();
      const response = await fetch('/api/device-source-review', {
        method, cache: 'no-store', credentials: 'omit',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      if (!response.ok) throw new Error(response.status === 401 || response.status === 403
        ? 'Editor access required.' : 'Review service unavailable. Export flags for manual handoff.');
      const data = await response.json();
      if (method === 'GET') setPending(data.items);
      if (method === 'PATCH') setPending(old => old.filter(item => item.id !== body.id));
      setMessage(method === 'POST' ? 'Source flag sent for review.' : 'Review updated.');
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  return <main className="device-lifecycle">
    <h1>Assistive device lifecycle navigator</h1>
    <p>Prepare for a service enquiry using broad choices. No medical records, serial numbers or personal identifiers are needed.</p>
    <Select label="Device category" value={context.device} options={devices} onChange={v => change('device', v)} />
    <Select label="Pathway" value={context.path} options={paths} onChange={v => change('path', v)} />
    <Select label="State or territory" value={context.state} options={states} onChange={v => change('state', v)} />
    <Select label="Supplier context" value={context.supplier} options={['Unknown', 'ALIMCO', 'Other supplier']} onChange={v => change('supplier', v)} />
    <Select label="Communication preference" value={preference} options={formats} onChange={v => { setPreference(v); setReviewed(false); }} />
    <label><input type="checkbox" checked={caregiver} onChange={e => { setCaregiver(e.target.checked); setReviewed(false); }} />
      Caregiver-assisted preparation</label>
    {caregiver && <p>Ask the device user how they want to participate. Keep their choices private and review the sheet together.</p>}
    <p role="status">{result.text || 'Confirm the applicable local support route with the device provider.'}</p>
    <p>If a device feels unsafe to use, contact a qualified service provider promptly. This guide cannot assess device safety.</p>
    <section>
      <h2>Sources and applicability</h2>
      {result.sources?.length ? result.sources.map(id => {
        const source = sources[id];
        return <p key={id}><a href={source.url} rel="noreferrer">{source.title}</a>
          <small>{source.period} · Checked {source.checked} · {sourceAge(source.checked)}</small></p>;
      }) : <p>Warranty terms come from your own manufacturer or seller. No universal coverage is assumed.</p>}
      <p>Public links describe national routes. Local availability and eligibility need confirmation.</p>
    </section>
    <section>
      <h2>Appointment preparation</h2>
      {tasks.map((item, i) => <label key={item}><input type="checkbox" checked={checked.includes(i)}
        onChange={() => { setChecked(old => old.includes(i) ? old.filter(n => n !== i) : [...old, i]); setReviewed(false); }} /> {item}</label>)}
    </section>
    <section>
      <h2>Service history</h2>
      <form onSubmit={add}>
        <label>Event date<input type="date" value={date} max={today} required onChange={e => setDate(e.target.value)} /></label>
        <Select label="Event" value={outcome} options={outcomes} onChange={setOutcome} />
        <button className="btn btn-secondary">Add event</button>
      </form>
      <ol>{history.map((entry, i) => <li key={i}>{entry.date} · {entry.outcome}
        <button onClick={() => { setHistory(old => old.filter((_, n) => n !== i)); setReviewed(false); }}>Remove</button></li>)}</ol>
    </section>
    <p>Data stays in this page until you leave. Exports contain the selected broad categories and dates only.</p>
    <label><input type="checkbox" checked={reviewed} onChange={e => setReviewed(e.target.checked)} /> I reviewed the information for private details.</label>
    <button className="btn btn-secondary" disabled={!reviewed} onClick={() => exportSheet('history')}>Export service history</button>
    <button className="btn btn-secondary" disabled={!reviewed} onClick={() => exportSheet('appointment')}>Export appointment sheet</button>
    <button className="btn btn-secondary" onClick={() => {
      setHistory([]); setChecked([]); setDate(''); setReviewed(false); setMessage('Local history and checklist cleared.');
    }}>Clear local history</button>
    <details>
      <summary>Report an outdated or broken source</summary>
      <p>Prepare a source-only report for a maintainer. No device history is included.</p>
      <Select label="Source to review" value={reportSource} options={Object.fromEntries(Object.entries(sources).map(([id, s]) => [id, s.title]))} onChange={setReportSource} />
      <Select label="Issue" value={reportReason} options={reportReasons} onChange={setReportReason} />
      <button className="btn btn-secondary" onClick={() => {
        setReports(old => [...old, { source: reportSource, url: sources[reportSource].url, reason: reportReason,
          status: 'Needs review', checked: sources[reportSource].checked }]);
        setMessage('Source flagged locally for reviewer handoff.');
      }}>Flag source for review</button>
      <button className="btn btn-secondary" disabled={busy} onClick={() => reviewRequest('POST', sourceReport(reportSource, reportReason))}>
        Send source flag to reviewers
      </button>
      {reports.length > 0 && <button className="btn btn-secondary" onClick={() =>
        saveFile('device-source-review.json', JSON.stringify(reports, null, 2), 'application/json')}>Export review flags</button>}
      {reports.length > 0 && <button onClick={() => setReports([])}>Clear flags</button>}
    </details>
    {auth?.user && <details>
      <summary>Source reviewer console</summary>
      <button className="btn btn-secondary" disabled={busy} onClick={() => reviewRequest('GET')}>Load pending flags</button>
      {pending?.map(item => <article key={item.id}>
        <p>{sources[item.source]?.title} · {item.reason}</p>
        {sources[item.source] && <a href={sources[item.source].url}>Original source</a>}
        {['Checked', 'Needs follow-up'].map(decision => <button key={decision} disabled={busy}
          onClick={() => reviewRequest('PATCH', { id: item.id, decision })}>{decision}</button>)}
      </article>)}
    </details>}
    <p role="status">{message}</p>
  </main>;
}
