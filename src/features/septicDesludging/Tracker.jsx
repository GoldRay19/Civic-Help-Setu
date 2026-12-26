import { useEffect, useRef, useState } from 'react';
import { cities, listingStatus, preparation, safety } from './directory';
import {
  authorizations, authorizationWarning, disposalStates, duplicate, emptyVisit, flags, lookup, problem, summary, todayInIndia,
} from './tracker';
import { clearSnapshot, lifetime, readSnapshot, saveSnapshot } from './storage';
import './tracker.css';

function Source({ source, today }) {
  const stale = listingStatus({ source }, today, today).includes('stale');
  return (
    <p className="sd-source">
      <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title} ↗</a>
      {' · Checked '}{source.checked}
      {stale && <strong> • Source needs review</strong>}
    </p>
  );
}

function Listing({ label, entries, selected, alias, day, today, change, rename }) {
  const entry = entries.find(item => item.id === selected);
  return (
    <div>
      <label>{label}
        <select value={selected} onChange={e => change(e.target.value)}>
          <option value="">Select a listing</option>
          {entries.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          <option value="other">Unlisted or unknown</option>
        </select>
      </label>
      {(selected === 'other' || entry?.bookingOnly) && (
        <label>{label} organization label (optional, no personal names)
          <input maxLength={40} value={alias} onChange={e => rename(e.target.value)} />
        </label>
      )}
      {entry && <>
        <p>{entry.description}</p>
        <Source source={entry.source} today={today} />
      </>}
      <p role="status">{selected && listingStatus(entry, day, today)}</p>
    </div>
  );
}

function Record({ visit, today, edit }) {
  const { city, operator, facility } = lookup(visit);
  const concerns = flags(visit, today);
  const report = summary(visit, today);
  const [failed, setFailed] = useState(false);
  function download() {
    try {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([report], { type: 'text/plain;charset=utf-8' }));
      link.download = 'desludging-' + visit.serviceDate + '.txt';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  return (
    <article>
      <h3>{city.label} · {visit.serviceDate}</h3>
      <p>Household record · unverified</p>
      <p>{visit.operatorAlias || operator?.name || 'Unknown operator'} → {visit.facilityAlias || facility?.name || 'Unknown facility'}</p>
      <p>{disposalStates[visit.disposal]}</p>
      {concerns.length > 0 && <div className="sd-warning">
        <strong>Flagged for {city.authority} review</strong>
        <ul>{concerns.map(issue => <li key={issue}>{issue}</li>)}</ul>
        <p>Nothing has been sent. Ask the municipality to check the receipts and receiving site. Use its grievance channel yourself.</p>
      </div>}
      <Source source={city.route} today={today} />
      <button type="button" onClick={edit}>Update visit or add disposal receipt</button>
      <details>
        <summary>Review masked follow-up and export</summary>
        <pre>{report}</pre>
        <button type="button" onClick={download}>Download text summary</button>
        {failed && <p role="alert">Download unavailable. Copy the reviewed text above.</p>}
      </details>
    </article>
  );
}

export default function Tracker() {
  const [visit, setVisit] = useState(emptyVisit);
  const [history, setHistory] = useState([]);
  const [editing, setEditing] = useState(-1);
  const [expiry, setExpiry] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [erase, setErase] = useState(false);
  const feedback = useRef(null);
  const today = todayInIndia();
  const { city } = lookup(visit);
  const day = visit.serviceDate || visit.planned || today;
  const update = patch => {
    setVisit({ ...visit, ...patch });
    setError('');
    setMessage('');
  };

  useEffect(() => {
    function check() {
      try {
        const data = readSnapshot();
        setExpiry(data ? data.savedAt + lifetime : null);
      } catch {
        setError('Cannot read saved data. Clear it or continue in memory.');
      }
    }
    check();
    window.addEventListener('storage', check);
    const timer = expiry && setTimeout(check, Math.max(0, expiry - Date.now()));
    return () => {
      window.removeEventListener('storage', check);
      clearTimeout(timer);
    };
  }, [expiry]);

  function save() {
    const issue = visit.city && problem(visit, today, true);
    if (issue) return setError(issue);
    try {
      setExpiry(saveSnapshot({ visit, history, editing }));
      setMessage('Current form and history saved on this browser. Save again after changes.');
      setError('');
    } catch {
      setError('Cannot save locally. Check your inputs and browser storage. Your work remains in this tab.');
    }
  }

  function restore() {
    try {
      const data = readSnapshot();
      if (!data) {
        setExpiry(null);
        return setError('No saved draft remains. Start a new visit.');
      }
      setHistory(data.history);
      setVisit(data.visit);
      setEditing(data.editing);
      setMessage('Saved form and history restored.');
      setError('');
    } catch {
      setError('Saved data unavailable or invalid. Clear it or continue in memory.');
    }
  }

  function clear() {
    try {
      clearSnapshot();
      setExpiry(null);
      setHistory([]);
      setVisit(emptyVisit);
      setEditing(-1);
      setMessage('This tracker and its browser snapshot were cleared.');
      setError('');
      setErase(false);
    } catch {
      setError('Unable to remove saved data. Check browser permissions and clear site data on this device.');
    }
  }

  function record(event) {
    event.preventDefault();
    const issue = problem(visit, today);
    const match = history.findIndex((item, i) => i !== editing && duplicate(item, visit));
    if (issue || match !== -1) {
      setError(issue || ('Possible duplicate receipt or visit. Review visit ' + (match + 1) + ' below.'));
      setMessage('');
    } else {
      setHistory(editing === -1 ? [...history, visit] : history.map((v, i) => i === editing ? visit : v));
      setEditing(-1);
      setVisit(emptyVisit);
      setMessage('Visit recorded in this tab. Review it below. Save a snapshot to keep changes.');
      setError('');
    }
    feedback.current.focus();
  }

  return (
    <main className="sd-tracker">
      <h1>Septic-tank service tracker</h1>
      <p>Plan a visit and check what happened to the collected waste. Only the municipality can confirm authorization and receipt at a facility. This page does not book vehicles or send complaints.</p>
      <section>
        <h2>Private workspace</h2>
        <p>Use short codes only. Leave out addresses, names, phone numbers and personal IDs. No uploads. Changes stay in this tab unless you save.</p>
        <p>A saved snapshot is readable by anyone using this browser. It replaces the previous copy and expires after seven days. Expired copies are removed while open or next time you visit.</p>
        {expiry && <p>Saved until {new Date(expiry).toLocaleString()}. Restoring replaces this tab’s changes.</p>}
        <div className="sd-actions">
          <button type="button" disabled={!visit.city && !history.length} onClick={save}>Save snapshot</button>
          {expiry && <button type="button" onClick={restore}>Restore snapshot</button>}
          {!erase ? <button type="button" onClick={() => setErase(true)}>Clear all</button> : <>
            <button type="button" onClick={clear}>Delete form, history and snapshot</button>
            <button type="button" onClick={() => setErase(false)}>Cancel</button>
          </>}
        </div>
      </section>
      <div ref={feedback} tabIndex={-1}>
        <p role="alert">{error}</p>
        <p role="status">{message}</p>
      </div>
      <form autoComplete="off" onSubmit={record}>
        <section>
          <h2>{editing === -1 ? '1. Prepare a visit' : 'Editing visit ' + (editing + 1)}</h2>
          <label>Municipality
            <select value={visit.city} disabled={editing !== -1}
              onChange={e => update({ ...emptyVisit, city: e.target.value })}>
              <option value="">Select your municipality</option>
              {cities.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </label>
          <p>Changing city clears this form. Outside these areas, contact your local sanitation office.</p>
          {city && <>
            <Source source={city.route} today={today} />
            <label>Planned visit (optional)
              <input type="date" value={visit.planned} onChange={e => update({
                planned: e.target.value, time: '', authorization: '',
              })} />
            </label>
            {visit.planned && <label>Agreed time in India (optional)
              <input type="time" value={visit.time} onChange={e => update({ time: e.target.value })} />
            </label>}
            <div className="sd-columns">
              <Listing label="Operator or booking channel" entries={city.operators} selected={visit.operator}
                alias={visit.operatorAlias} day={day} today={today}
                change={operator => update({ operator, operatorAlias: '', authorization: '', licenceEnd: '', checks: [] })}
                rename={operatorAlias => update({ operatorAlias, authorization: '', licenceEnd: '' })} />
              <Listing label="Declared facility" entries={city.facilities} selected={visit.facility}
                alias={visit.facilityAlias} day={visit.disposalDate || day} today={today}
                change={facility => update({ facility, facilityAlias: '' })}
                rename={facilityAlias => update({ facilityAlias })} />
            </div>
            <label>Operator authorization check for {day}
              <select value={visit.authorization} onChange={e => update({ authorization: e.target.value })}>
                {Object.entries(authorizations).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <label>Authorization valid through (only if supplied by the municipality)
              <input type="date" value={visit.licenceEnd} onChange={e => update({ licenceEnd: e.target.value })} />
            </label>
            <p role="status"><strong>{authorizationWarning(visit, today)}</strong></p>
          </>}
        </section>
        {city && <>
          <section>
            <h2>2. Household safety and preparation</h2>
            {preparation.map((text, i) => <label key={text} className="sd-check">
              <input type="checkbox" checked={visit.checks.includes(i)}
                onChange={e => update({ checks: e.target.checked ? [...visit.checks, i] : visit.checks.filter(n => n !== i) })} />
              {text}
            </label>)}
            <Source source={safety} today={today} />
          </section>
          <section>
            <h2>3. Record completed service</h2>
            <p>Use receipt codes or short aliases with up to eight digits. A collection receipt alone cannot establish where waste went.</p>
            <label>Actual service date
              <input type="date" max={today} value={visit.serviceDate} onChange={e => update({
                serviceDate: e.target.value,
                authorization: (e.target.value || visit.planned || today) === day ? visit.authorization : '',
              })} />
            </label>
            <label className="sd-check">
              <input type="checkbox" checked={visit.serviceMissing} onChange={e => update({ serviceMissing: e.target.checked, serviceRef: '' })} />
              Flag missing service receipt
            </label>
            {!visit.serviceMissing && <label>Service receipt reference
              <input maxLength={20} value={visit.serviceRef} onChange={e => update({ serviceRef: e.target.value })} />
            </label>}
            <label>Disposal evidence
              <select value={visit.disposal} onChange={e => update({ disposal: e.target.value, disposalRef: '', disposalDate: '' })}>
                {Object.entries(disposalStates).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            {visit.disposal === 'received' && <div className="sd-columns">
              <label>Disposal receipt reference
                <input maxLength={20} value={visit.disposalRef} onChange={e => update({ disposalRef: e.target.value })} />
              </label>
              <label>Disposal receipt date
                <input type="date" min={visit.serviceDate} max={today} value={visit.disposalDate} onChange={e => update({ disposalDate: e.target.value })} />
              </label>
            </div>}
            <label className="sd-check">
              <input type="checkbox" checked={visit.unsafe} onChange={e => update({ unsafe: e.target.checked })} />
              Flag suspected unsafe disposal for municipal follow-up
            </label>
            <button type="submit">{editing === -1 ? 'Record visit' : 'Update visit'}</button>
            {editing !== -1 && <button type="button" onClick={() => { setEditing(-1); update(emptyVisit); }}>Cancel edit</button>}
          </section>
        </>}
      </form>
      <section>
        <h2>4. Visit history and follow-up</h2>
        {!history.length && <p>No visits recorded in this tab.</p>}
        {history.map((item, i) => <Record key={i} visit={item} today={today} edit={() => {
          setVisit(item);
          setEditing(i);
          setError('');
          setMessage('Editing visit ' + (i + 1));
          feedback.current.focus();
        }} />)}
      </section>
    </main>
  );
}
