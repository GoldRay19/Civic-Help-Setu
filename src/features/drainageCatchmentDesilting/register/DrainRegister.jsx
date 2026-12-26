import { useState } from 'react';
import { Link } from 'react-router-dom';
import { clearExplorerState, loadExplorerState, saveExplorerState } from '../storage.js';
import { tender, wards } from './assets.js';
import { append, restore, wardRows, wardSummary } from './register.js';
import Segment from './Segment.jsx';
import '../workspace.css';
import './register.css';

const storageKey = 'ward-drains-3137-v1';

function Snapshot({ records, setRecords, today }) {
  const [notice, setNotice] = useState('');
  function save() {
    const saved = saveExplorerState(storageKey, { version: 1, records });
    setNotice(saved.ok && saved.storageMode === 'localStorage' ? 'Snapshot saved on this browser.' :
      'Persistent storage unavailable. Keep this page open or download a summary.');
  }
  function load() {
    if (records.length && !window.confirm('Replace the current entries with the saved snapshot?')) return;
    const { state } = loadExplorerState(storageKey);
    if (!state) return setNotice('No readable snapshot found in this browser.');
    try {
      setRecords(restore(state, today));
      setNotice('Loaded the saved entries. Select the corresponding ward and year.');
    } catch {
      setNotice('Invalid or outdated snapshot. Current entries were preserved.');
    }
  }
  function clear() {
    if (!window.confirm('Remove all private entries and the saved snapshot across all wards and years?')) return;
    clearExplorerState(storageKey);
    setRecords([]);
    setNotice(loadExplorerState(storageKey).state ? 'Saved copy could not be removed. Check browser storage.' : 'Register entries cleared.');
  }
  return <details>
    <summary>Optional local snapshot and deletion</summary>
    <p>Saving replaces the snapshot of all wards and years in this browser. Anyone using it can load the copy until cleared. Edits and removals affect the open page only until you save again.</p>
    <div className="dcd-btn-row">
      <button className="dcd-btn" onClick={save} disabled={!records.length}>Save snapshot</button>
      <button className="dcd-btn dcd-btn--secondary" onClick={load}>Load snapshot</button>
      <button className="dcd-btn dcd-btn--secondary" onClick={clear}>Clear entries and snapshot</button>
    </div>
    <p role="status">{notice}</p>
  </details>;
}

function Export({ ward, year, records, today }) {
  const text = wardSummary(ward, records, year, today);
  const [error, setError] = useState(false);
  function download() {
    try {
      const anchor = document.createElement('a');
      anchor.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
      anchor.download = `ward-${ward}-${year}-unresolved.txt`;
      setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
      anchor.click();
      setError(false);
    } catch {
      setError(true);
    }
  }
  return <section className="dcd-card">
    <h2>Ward follow-up · {wards[ward]} · {year}</h2>
    <p>Includes all listed stretches for this ward and year needing confirmation, regardless of search. A reported completion needs a clear post-work inspection with no outstanding conflicts or stale order to leave this list. This rule only organizes enquiries.</p>
    <p>Resident dates are reduced to month, order references are masked and contractor codes are omitted.</p>
    <details><summary>Review unresolved work summary</summary><div className="dr-summary">{text}</div></details>
    <button className="dcd-btn" onClick={download}>Download unresolved work</button>
    {error && <p role="alert">Download unavailable. Copy the summary above.</p>}
  </section>;
}

export default function DrainRegister({ today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' }) }) {
  const current = today.slice(0, 4);
  const [year, setYear] = useState(current);
  const [ward, setWard] = useState('ME');
  const [records, setRecords] = useState([]);
  const [query, setQuery] = useState('');
  const [selected, select] = useState('');
  const [showMap, setShowMap] = useState(false);
  const items = wardRows(ward, records, year, today);
  const visible = items.filter(({ asset, status }) =>
    [asset.name, asset.id, status].join(' ').toLowerCase().includes(query.toLowerCase().trim()));
  const active = visible.find(row => row.asset.id === selected) || visible[0];

  return <main className="dcd-shell drain-register">
    <header className="dcd-hero">
      <Link className="dcd-link" to="/learn/drainage-catchment-desilting-explorer">Drainage catchment explorer</Link>
      <h1>Ward drain inspections and pre-monsoon desilting</h1>
      <p className="dcd-hero-lead">Selected Mumbai stretches from the <a className="dcd-link" href={tender.url} target="_blank" rel="noreferrer">{tender.title} · {tender.id} (10 MB PDF)</a>. Checked {tender.checked}. The historical tender identifies planned work only. No award or completion is inferred.</p>
    </header>
    <div className="dcd-panel">
      <section className="dcd-card">
        <h2>Find a stretch</h2>
        <p>No live feed. Entries are unverified and private to this page unless you save a local copy. No information is sent to an authority. IDs identify approximate stretches in this register.</p>
        <div className="dr-grid">
          <label className="dcd-field">Mumbai ward
            <select value={ward} onChange={e => { setWard(e.target.value); setQuery(''); select(''); }}>
              {Object.entries(wards).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <label className="dcd-field">Calendar year
            <select value={year} onChange={e => setYear(e.target.value)}>
              {Array.from({ length: Number(current) - 2023 }, (_, i) => <option key={i}>{current - i}</option>)}
            </select>
          </label>
          <label className="dcd-field">Search by drain, ID or status
            <input type="search" value={query} onChange={e => setQuery(e.target.value)}/>
          </label>
        </div>
        <p role="status">{visible.length ? `Showing ${visible.length} of ${items.length} mapped stretches` : 'No matching stretch. Clear the search or choose another ward.'}</p>
        <div className="dr-grid">
          {visible.map(({ asset, status, stale }) => <button type="button" key={asset.id}
            className="dcd-btn dcd-btn--secondary" aria-pressed={active.asset.id === asset.id}
            onClick={() => select(asset.id)}>
            <strong>{asset.name}</strong> · {asset.id}<br/>{status}{stale && ' · Stale order'}
          </button>)}
        </div>
        <label className="dcd-checklist-item"><input type="checkbox" checked={showMap} onChange={e => setShowMap(e.target.checked)}/>Show schematic map of selected stretch (no external tiles)</label>
        <Snapshot today={today} records={records} setRecords={setRecords}/>
      </section>
      {active && <Segment key={active.asset.id + year} item={active} year={year} today={today} showMap={showMap}
        add={data => setRecords(append(records, data, today))}
        remove={row => setRecords(records.filter(entry => entry !== row))}/>}
      <Export records={records} ward={ward} year={year} today={today}/>
    </div>
  </main>;
}
