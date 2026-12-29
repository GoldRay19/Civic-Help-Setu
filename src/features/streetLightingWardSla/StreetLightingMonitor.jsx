import { useEffect, useState } from 'react';
import { areas } from './catalog.js';
import {
  blank, cells, faults, kinds, evidence, istTime, validateLocation, validateEvent,
  getGuidance, timeline, plan,
} from './monitor.js';
import './monitor.css';

const loadCatalog = () => Promise.resolve(areas);
const steps = ['Locate', 'Record', 'Review'];
const emptyEvent = { date: '', kind: '', proof: '' };

export default function StreetLightingMonitor({ loader = loadCatalog, clock = Date.now }) {
  const [catalogState, setCatalogState] = useState({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState(blank);
  const [saved, setSaved] = useState([]);
  const [event, setEvent] = useState(emptyEvent);
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [now, setNow] = useState(() => clock());
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(loader).then((catalog) => {
      if (!catalog || typeof catalog !== 'object' || Array.isArray(catalog)) throw Error('Invalid catalogue');
      if (active) setCatalogState({ state: Object.keys(catalog).length ? 'ready' : 'empty', catalog });
    }).catch(() => { if (active) setCatalogState({ state: 'error' }); });
    return () => { active = false; };
  }, [loader, attempt]);

  useEffect(() => {
    const refresh = () => { setNow(clock()); setOffline(!navigator.onLine); };
    const events = ['online', 'offline', 'focus'];
    events.forEach((name) => window.addEventListener(name, refresh));
    const timer = window.setInterval(refresh, 60000);
    return () => {
      events.forEach((name) => window.removeEventListener(name, refresh));
      window.clearInterval(timer);
    };
  }, [clock]);

  const catalog = catalogState.catalog || {};
  const guidance = getGuidance(draft.area, now, catalog);
  const info = timeline(draft, now, catalog);
  const update = (field, value) => {
    setError(''); setMessage('');
    if (field === 'area' || field === 'ward') setSaved([]);
    setDraft((previous) => field === 'area' ? { ...blank, area: value } : { ...previous, [field]: value, events: [] });
    setEvent(emptyEvent);
  };
  function go(next) {
    setError(''); setMessage(''); setStep(next);
    requestAnimationFrame(() => document.getElementById('slw-step')?.focus());
  }
  function showError(issue) {
    setError(issue);
    requestAnimationFrame(() => document.getElementById('slw-error')?.focus());
  }
  function addEvent(e) {
    e.preventDefault();
    const issue = validateEvent(event, draft.events, now);
    if (issue) { showError(issue); return; }
    setDraft((previous) => ({ ...previous, events: [...previous.events, event] }));
    setEvent(emptyEvent); setError(''); setMessage('Event added to this private timeline.');
  }
  function download() {
    const content = [...saved, draft].map((cell) => plan(cell, now, catalog)).filter(Boolean).join('\n\n');
    if (!content) return;
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url; link.download = 'street-lighting-follow-up.txt'; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage('Preparation plan downloaded.');
  }
  const sourceList = guidance && (
    <aside className="slw-sources" aria-label="Official sources">
      <h3>Official sources</h3>
      <p>{guidance.authority} · {guidance.scope}</p>
      {guidance.sources.map((source) => (
        <section key={source.title}>
          <strong>{source.title}</strong>
          <p>Issued by {source.issuer}</p>
          <p>{source.version}</p>
          <p>Last checked {source.checked} · {source.state}</p>
          {source.state === 'Checked' && <p>{source.note}</p>}
          {source.state === 'Checked' && <a href={source.url} target="_blank" rel="noopener noreferrer">Open official source ↗</a>}
        </section>
      ))}
      {!guidance.ready && <p role="status">Confirm current information with the authority before relying on a target.</p>}
    </aside>
  );

  return (
    <section className="slw" aria-label="Street lighting ward monitor">
      <header>
        <p className="slw-eyebrow">Public utilities · India</p>
        <h2>Street lighting failure and repair monitor</h2>
        <p>Map observations by ward, prepare a complaint and compare the acknowledgement time with a published repair target where available.</p>
        <p className="slw-alert">Keep away from damaged poles and wires. For immediate danger contact local emergency services. This guide cannot dispatch help or submit a complaint.</p>
      </header>
      <p>Selections stay in this page until reset or reload. No location coordinates, photographs or personal details are collected. The map is a schematic of your chosen ward.</p>
      {offline && <p role="status">Offline. Loaded guidance remains available. Reconnect to check official sources.</p>}
      {catalogState.state === 'loading' && <p role="status">Loading source catalogue…</p>}
      {['empty', 'error'].includes(catalogState.state) && <div role="alert">
        <p>{catalogState.state === 'empty' ? 'No sources available.' : 'Could not load the source catalogue.'}</p>
        <button onClick={() => { setCatalogState({ state: 'loading' }); setAttempt((n) => n + 1); }}>Retry</button>
      </div>}
      {catalogState.state === 'ready' && <>
        <ol className="slw-steps">{steps.map((label, i) => <li key={label} aria-current={step === i ? 'step' : undefined}>{label}</li>)}</ol>
        <div className="slw-layout">
          <section className="slw-panel">
            <h3 id="slw-step" tabIndex={-1}>{steps[step]}</h3>
            {step === 0 && <form onSubmit={(e) => {
              e.preventDefault();
              const issue = validateLocation(draft);
              if (issue) showError(issue); else go(1);
            }} noValidate>
              <label>Maintaining authority area
                <select value={draft.area} onChange={(e) => update('area', e.target.value)}>
                  <option value="">Choose an area</option>
                  {Object.entries(areas).map(([id, area]) => <option key={id} value={id}>{area.label}</option>)}
                </select>
              </label>
              <p>Check the asset belongs to this authority. For other areas, ask the local body or utility who maintains it.</p>
              <label>Public ward or zone code
                <input value={draft.ward} maxLength={8} onChange={(e) => update('ward', e.target.value.toUpperCase())} />
              </label>
              <fieldset><legend>Approximate position within ward</legend>
                <div className="slw-map">{cells.map((cell) => <label key={cell}>
                  <input type="radio" name="slw-cell" disabled={saved.some((s) => s.cell === cell)} checked={draft.cell === cell} onChange={() => update('cell', cell)} />
                  {cell}{saved.some((s) => s.cell === cell) && ' · recorded'}
                </label>)}</div>
              </fieldset>
              <label>Observed fault
                <select value={draft.fault} onChange={(e) => update('fault', e.target.value)}>
                  <option value="">Choose a fault</option>
                  {faults.map((fault) => <option key={fault}>{fault}</option>)}
                </select>
              </label>
              <button type="submit">Continue to events</button>
            </form>}
            {step === 1 && <>
              <p>Record events in Indian Standard Time. For an acknowledgement, use the complaint registration time shown on the receipt. Changing the location or fault clears its events.</p>
              <form onSubmit={addEvent} noValidate>
                <label>Event
                  <select value={event.kind} onChange={(e) => setEvent({ ...event, kind: e.target.value })}>
                    <option value="">Choose event</option>{kinds.map((kind) => <option key={kind}>{kind}</option>)}
                  </select>
                </label>
                <label>Date and time (IST)
                  <input type="datetime-local" max={istTime(now)} value={event.date} onChange={(e) => setEvent({ ...event, date: e.target.value })} />
                </label>
                <label>Evidence type
                  <select value={event.proof} onChange={(e) => setEvent({ ...event, proof: e.target.value })}>
                    <option value="">Choose evidence</option>{evidence.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <button type="submit">Add event</button>
              </form>
              <p role="status">{message}</p>
              <ol>{info.events.map((item) => <li key={item.date + item.kind}>
                {item.date} IST · {item.kind} · {item.proof}
                <button type="button" onClick={() => {
                  const remaining = draft.events.filter((e) => e !== item);
                  if (item.kind === kinds[1] && remaining.some((e) => [kinds[2], kinds[3]].includes(e.kind)) &&
                    remaining.some((e) => e.kind === kinds[1]) === false) {
                    showError('Remove dependent inspection and repair events before removing the acknowledgement.');
                    return;
                  }
                  setDraft({ ...draft, events: remaining }); setError(''); setMessage('Event removed.');
                }}>Remove</button>
              </li>)}</ol>
              <button onClick={() => { if (!info.events.length) showError('Add at least one dated event.'); else go(2); }}>Review monitor</button>
            </>}
            {step === 2 && <>
              <p>Ward {draft.ward} · {draft.cell} · {draft.fault}</p>
              <div className="slw-map" aria-label="Ward observation map">{cells.map((cell) => <span key={cell} className={cell === draft.cell || saved.some((s) => s.cell === cell) ? 'slw-selected' : ''}>{cell}{(cell === draft.cell || saved.some((s) => s.cell === cell)) && ' · recorded'}</span>)}</div>
              {saved.map((cell) => <section key={cell.cell}>
                <h4>{cell.cell} · {cell.fault}</h4>
                <p>{timeline(cell, now, catalog).clock}</p>
                <ol>{timeline(cell, now, catalog).events.map((item) => <li key={item.date + item.kind}>{item.date} IST · {item.kind} · {item.proof}</li>)}</ol>
                <button onClick={() => setSaved((previous) => previous.filter((item) => item.cell !== cell.cell))}>Remove {cell.cell} from map</button>
              </section>)}
              <h4>Latest recorded event</h4><p>{info.last}</p>
              <h4>Repair target comparison</h4><p role="status">{info.clock}</p>
              {info.deadline && <p>Estimated target time {istTime(info.deadline)} IST. Confirm applicability with the authority.</p>}
              <ol>{info.events.map((item) => <li key={item.date + item.kind}>{item.date} IST · {item.kind} · {item.proof}</li>)}</ol>
              <p>Keep the ward, landmark, receipt and any official response privately. If the light remains out, ask the responsible office to review the complaint.</p>
              <button onClick={download}>Download private plan</button>
              <button disabled={new Set([...saved.map((s) => s.cell), draft.cell]).size >= cells.length} onClick={() => {
                const nextSaved = [...saved.filter((s) => s.cell !== draft.cell), structuredClone(draft)];
                setSaved(nextSaved);
                setDraft({ ...draft, cell: '', fault: '', events: [] });
                setEvent(emptyEvent);
                go(0);
              }}>Add another ward cell</button>
              <p role="status">{message}</p>
            </>}
            {error && <p id="slw-error" tabIndex={-1} role="alert" className="slw-alert">{error}</p>}
          </section>
          {sourceList || <aside className="slw-sources">Choose an area to see its official sources.</aside>}
        </div>
        <div className="slw-actions">
          {step > 0 && <button onClick={() => go(step - 1)}>Back</button>}
          <button onClick={() => { setDraft(blank); setSaved([]); setEvent(emptyEvent); go(0); }}>Start over</button>
        </div>
      </>}
      <footer>
        <p>For incorrect guidance, use the public project issue tracker and omit personal details.</p>
        <a href="https://github.com/GoldRay19/Civic-Help-Setu/issues/new?template=incorrect_information.md" target="_blank" rel="noopener noreferrer">Report incorrect information ↗</a>
      </footer>
    </section>
  );
}
