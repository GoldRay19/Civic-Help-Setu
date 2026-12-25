import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  append,
  blank,
  checklist,
  guidance,
  official,
  reportLink,
  safeNote,
  search,
  stage,
  status,
  steps,
  todayIndia,
  validate,
} from './workflow';
import './navigator.css';

const loadCatalogue = () => import('./catalog').then((module) => module.default);
function download(text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  a.download = 'family-checklist.txt';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function Plan({ r, d, update }) {
  const [event, setEvent] = useState('');
  const [date, setDate] = useState('');
  const [error, warn] = useState('');
  const [invalid, flag] = useState(false);
  const [review, approve] = useState('');
  const today = todayIndia();
  const state = status(r, today, d.flag);
  const checked = state === 'Source checked';
  const text = checklist(r, d, today);
  function edit(patch) {
    approve('');
    warn('');
    update({ ...d, ...patch });
  }
  function log() {
    try {
      edit(append(d, event, date, today));
      setDate('');
      setEvent('');
    } catch (e) {
      warn(e.message);
    }
  }
  return (
    <section className="ft-plan" aria-label="Selected procedure">
      <h2>{r.title}</h2>
      <p>
        <strong>
          {r.jurisdiction} · Guidance v{r.version}
        </strong>{' '}
        · {r.agency}
      </p>
      <h3>1. Check the official information</h3>
      <p role="status">
        {state}
        {!checked &&
          ' · Verify the current process directly with the office before relying on this record.'}
      </p>
      <p>
        {checked ? 'Published description' : 'Previously recorded description · unconfirmed'} —{' '}
        {r.disclosure}
      </p>
      <p>
        <strong>Responsible office</strong> · {r.office}
      </p>
      <p>
        {official(r.url) ? (
          <a href={r.url} target="_blank" rel="noopener noreferrer">
            {r.source} (external)
          </a>
        ) : (
          r.source
        )}
      </p>
      {official(r.url) && <small>{r.url}</small>}
      <p>
        Publication date · {r.published || 'Unavailable'} · Effective date ·{' '}
        {r.effective || 'Unavailable'} · Last checked · {r.checked || 'Unknown'}
      </p>
      {r.dateNote && <p>{r.dateNote}</p>}
      {r.notice && official(r.notice.url) && (
        <p>
          <a href={r.notice.url} target="_blank" rel="noopener noreferrer">
            {r.notice.title} (external)
          </a>
          {' · '}Department listing date {r.notice.listed} · {r.jurisdiction} · Checked {r.checked}
          <br />
          <small>{r.notice.url}</small>
        </p>
      )}
      {checked && official(r.destination) && (
        <a href={r.destination} target="_blank" rel="noopener noreferrer">
          {r.channel} (external)
        </a>
      )}
      <h3>2. Prepare your records</h3>
      <p>
        These are categories to discuss with the office. Confirm the current list and submit only
        through the authority’s verified channels.
      </p>
      <fieldset>
        <legend>Documents I have located</legend>
        {r.documents.map((doc) => (
          <label key={doc}>
            <input
              type="checkbox"
              checked={d.held.includes(doc)}
              onChange={(e) =>
                edit({
                  held: e.target.checked ? [...d.held, doc] : d.held.filter((item) => item !== doc),
                })
              }
            />{' '}
            {doc}
          </label>
        ))}
      </fieldset>
      <p role="status">
        {d.held.length} of {r.documents.length} categories located
      </p>
      <h3>3. Track notices and follow-up</h3>
      <p>
        Record only events that happened outside this tool. Your history is unverified. Dates use
        India Standard Time.
      </p>
      <p role="status">My stage · {stage(d)}</p>
      <p>
        <strong>Preparation tip</strong> ·{' '}
        {checked ? guidance(d, r) : 'Check current instructions with the issuing office.'}
      </p>
      {d.history.length ? (
        <ol>
          {d.history.map((e, i) => (
            <li key={i}>
              {e.date} · {e.label}
            </li>
          ))}
        </ol>
      ) : (
        <p>No events recorded yet.</p>
      )}
      <div className="ft-grid">
        <label>
          Event
          <select value={event} onChange={(e) => setEvent(e.target.value)}>
            <option value="">Choose an event</option>
            {steps[stage(d)].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Event date
          <input type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>
      <button onClick={log}>Record event</button>
      <button
        disabled={!d.history.length}
        onClick={() => {
          edit({ history: d.history.slice(0, -1) });
          setEvent('');
          setDate('');
        }}
      >
        Undo last event
      </button>
      {error && <p role="alert">{error}</p>}
      <label>
        Personal follow-up reminder (no notification or official deadline)
        <input
          type="date"
          value={d.reminder}
          onChange={(e) => edit({ reminder: e.target.value })}
        />
      </label>
      {d.reminder && d.reminder <= today && (
        <p role="status">Your chosen follow-up date has arrived. Check the latest communication.</p>
      )}
      <h3>4. My observations and corrections</h3>
      <p>These selections stay private and do not change the official guidance.</p>
      <label>
        Unverified observation
        <select value={d.observation} onChange={(e) => edit({ observation: e.target.value })}>
          <option value="">None recorded</option>
          <option>Office requested more records</option>
          <option>Office redirected me</option>
          <option>Waiting for a response</option>
        </select>
      </label>
      <label>
        Source problem
        <select value={d.flag} onChange={(e) => edit({ flag: e.target.value })}>
          <option value="">None reported</option>
          <option>Source unavailable</option>
          <option>Conflicting notice</option>
        </select>
      </label>
      <p>
        For a personal record correction, contact the responsible office privately. For a broken
        link or contradictory public notice,{' '}
        <a href={reportLink(r)} target="_blank" rel="noopener noreferrer">
          report a guidance correction on GitHub (public)
        </a>
        . Include only public source information.
      </p>
      <label>
        Private note · words only, no names or identifiers
        <textarea
          rows={3}
          maxLength={240}
          autoComplete="off"
          value={d.note}
          onChange={(e) => {
            const value = e.target.value;
            flag(!safeNote(value));
            if (safeNote(value)) edit({ note: value });
          }}
        />
      </label>
      {invalid && (
        <p role="alert">
          That edit was rejected. Leave out numbers, credentials and email addresses.
        </p>
      )}
      <h3>5. Review your checklist</h3>
      <p>
        Includes document selections, reported events and your reminder. Excludes private notes and
        observation text. Keep downloaded and printed copies private.
      </p>
      <label>
        Checklist preview
        <textarea readOnly rows={12} value={text} />
      </label>
      <label>
        <input
          type="checkbox"
          checked={review === text}
          onChange={(e) => approve(e.target.checked ? text : '')}
        />{' '}
        I reviewed the checklist and history.
      </label>
      <button disabled={review !== text} onClick={() => download(text)}>
        Download text
      </button>
      <button disabled={review !== text} onClick={() => window.print()}>
        Print checklist
      </button>
      {review === text &&
        createPortal(
          <div className="ft-print">
            <pre>{text}</pre>
          </div>,
          document.body,
        )}
    </section>
  );
}

export default function Navigator({ load = loadCatalogue }) {
  const [rows, setRows] = useState(null);
  const [error, fail] = useState(false);
  const [revision, retry] = useState(0);
  const [q, query] = useState('');
  const [area, place] = useState('');
  const [category, filter] = useState('');
  const [id, select] = useState('');
  const [drafts, store] = useState({});
  const [epoch, reset] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(load)
      .then(validate)
      .then((data) => {
        if (active) setRows(data);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [load, revision]);
  const matches = search(rows || [], area, category, q);
  const current = matches.find((row) => row.id === id);
  return (
    <section className="family-transition">
      <div className="container">
        <Link to="/learn">← Learn</Link>
        <h1>Family support after a death</h1>
        <p>
          Start with the office responsible for the benefit. You can take one step at a time. This
          tool cannot decide eligibility, transfer a benefit or file a claim.
        </p>
        <p>
          Use general search words only. Never enter names, identity or account numbers, OTPs,
          passwords or financial details. Nothing is uploaded. Drafts clear when you leave or reload
          this page.
        </p>
        {error ? (
          <div role="alert">
            Guidance could not load. Check your connection.{' '}
            <button
              onClick={() => {
                fail(false);
                retry((n) => n + 1);
              }}
            >
              Retry
            </button>
          </div>
        ) : rows === null ? (
          <p role="status">Loading official references…</p>
        ) : (
          <>
            <h2>Find a procedure</h2>
            <div className="ft-grid">
              <label>
                Search by benefit or office
                <input
                  type="search"
                  value={q}
                  maxLength={80}
                  autoComplete="off"
                  onChange={(e) => query(e.target.value)}
                />
              </label>
              <label>
                Jurisdiction
                <select value={area} onChange={(e) => place(e.target.value)}>
                  <option value="">All areas</option>
                  <option>Delhi</option>
                  <option>Maharashtra</option>
                  <option>Other state or UT</option>
                </select>
              </label>
              <label>
                Benefit type
                <select value={category} onChange={(e) => filter(e.target.value)}>
                  <option value="">All benefits</option>
                  {[...new Set(rows.map((r) => r.category))].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            </div>
            <button
              onClick={() => {
                query('');
                filter('');
                place('');
              }}
            >
              Reset filters
            </button>
            <button
              onClick={() => {
                if (window.confirm('Clear every local checklist, history and note?')) {
                  store({});
                  query('');
                  reset((n) => n + 1);
                }
              }}
            >
              Clear all private drafts
            </button>
            <p role="status">
              {matches.length} matching procedures · India-wide guidance is included across
              jurisdictions. Sources are marked stale after 90 days.
            </p>
            {area === 'Other state or UT' && (
              <p>
                Local programmes are unavailable here. Check your state welfare department for local
                procedures.
              </p>
            )}
            {!matches.length && <p>No matching guidance. Try another term or reset filters.</p>}
            <div className="ft-grid">
              {matches.map((r) => (
                <button key={r.id} aria-pressed={id === r.id} onClick={() => select(r.id)}>
                  {r.title} · {r.jurisdiction}
                  <br />
                  {stage(drafts[r.id] || blank())}
                </button>
              ))}
            </div>
            {current && (
              <Plan
                key={id + epoch}
                r={current}
                d={drafts[id] || blank()}
                update={(next) => store({ ...drafts, [id]: next })}
              />
            )}
          </>
        )}
      </div>
    </section>
  );
}
