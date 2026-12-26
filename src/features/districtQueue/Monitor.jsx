import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  addVisit,
  barriers,
  blank,
  citation,
  describe,
  emptyVisit,
  log,
  metrics,
  nowIST,
  official,
  outcomes,
  safeWords,
  search,
  sourceState,
  stage,
  steps,
  summary,
  tasks,
  validate,
} from './monitor';
import './monitor.css';

const loadRecords = () => import('./catalog');
function download(text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  a.download = 'district-visit-checklist.txt';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function Pick({ label, choices, value, set, placeholder }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => set(e.target.value)}>
        {placeholder && <option value="">{placeholder}</option>}
        {choices.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
}
function Source({ row, today, flag }) {
  const state = sourceState(row, today, flag);
  return (
    <article>
      <h3>{row.title}</h3>
      <p role="status">
        {state}
        {state !== 'Source checked' && ' · Verify directly before travelling.'}
      </p>
      <p>
        {row.description ||
          'The state directory lists centre locations, district managers and appointment resources.'}
      </p>
      <small>{citation(row, today, flag)}</small>
      {official(row.url) && flag !== 'Unavailable' && (
        <p>
          <a href={row.url} target="_blank" rel="noopener noreferrer">
            Check {row.title} (external)
          </a>
        </p>
      )}
    </article>
  );
}

function Visits({ d, edit, today }) {
  const [form, set] = useState(emptyVisit);
  const [error, warn] = useState('');
  function change(patch) {
    set({ ...form, ...patch });
    warn('');
  }
  function time(key, label) {
    return (
      <label>
        {label}
        <input type="time" value={form[key]} onChange={(e) => change({ [key]: e.target.value })} />
      </label>
    );
  }
  function record(e) {
    e.preventDefault();
    try {
      edit(addVisit(d, form, nowIST()));
      set(emptyVisit());
      warn('');
    } catch (err) {
      warn(err.message);
    }
  }
  return (
    <>
      <h2>My visits · unverified</h2>
      <p>
        Use a separate record for each centre. Log each visit separately in India Standard Time. For
        cancellations or rescheduling, use the original slot date and time. Leave the slot blank for
        a walk-in.
      </p>
      <form onSubmit={record}>
        <div className="dq-grid">
          <label>
            Visit or slot date
            <input
              type="date"
              max={today}
              value={form.date}
              onChange={(e) => change({ date: e.target.value })}
            />
          </label>
          <Pick
            label="Outcome"
            value={form.outcome}
            set={(outcome) => change({ outcome, served: '' })}
            choices={outcomes}
          />
          {time('slot', 'Booked time')}
          {time('arrived', 'Arrival time')}
          {form.outcome === 'Served' && time('served', 'Counter start time')}
          <Pick
            label="Access observation"
            value={form.barrier}
            set={(barrier) => change({ barrier })}
            choices={barriers}
          />
        </div>
        {error && <p role="alert">{error}</p>}
        <button type="submit">Record visit</button>
      </form>
      <div role="status">
        {metrics(d.visits).map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      <p>
        Wait runs from arrival to counter start. The start comparison counts only served
        appointments where you arrived by the booked time. Your sample cannot predict current queues
        or establish a service failure.
      </p>
      <ol>
        {d.visits.map((v, i) => (
          <li key={i}>
            {describe(v)}{' '}
            <button
              onClick={() => {
                const next = { ...d, visits: d.visits.filter((_, n) => n !== i) };
                edit({ ...next, held: d.held.filter((item) => tasks(next).includes(item)) });
              }}
            >
              Remove visit {i + 1}
            </button>
          </li>
        ))}
      </ol>
    </>
  );
}

function Record({ r, shared, d, save }) {
  const [event, pick] = useState('');
  const [date, changeDate] = useState('');
  const [error, warn] = useState('');
  const [invalid, block] = useState(false);
  const [review, approve] = useState('');
  const today = nowIST().slice(0, 10);
  const text = summary(r, d, shared, today);
  function edit(patch) {
    approve('');
    save({ ...d, ...patch });
  }
  function record() {
    try {
      edit(log(d, event, date, today));
      warn('');
      pick('');
      changeDate('');
    } catch (err) {
      warn(err.message);
    }
  }
  const issue = new URL('https://github.com/GoldRay19/Civic-Help-Setu/issues/new');
  issue.searchParams.set(
    'title',
    'District queue guidance correction · ' + r.id + ' v' + r.version,
  );
  issue.searchParams.set(
    'body',
    'Please describe the public directory error and link the corrected notice. Do not include personal records.',
  );
  return (
    <section aria-label="District visit record">
      <h2>{r.district} · official references</h2>
      <p>
        Responsible office · {r.office}. Verify your centre, service and latest notices before
        travelling. Confirm access arrangements directly. Only the responsible office can accept
        submissions or decide requests.
      </p>
      <div className="dq-grid">
        <Source row={r} flag={d.flag} today={today} />
        <Source row={shared} today={today} />
      </div>
      <p>Planning tip · {r.tip}</p>
      <Pick
        label="My district source check"
        value={d.flag}
        choices={['Unavailable', 'Conflicting instructions']}
        placeholder="No issue marked"
        set={(flag) => edit({ flag })}
      />
      <p>
        Flags stay local. Ask the district office privately about your appointment. For incorrect
        public guidance,{' '}
        <a href={issue.href} target="_blank" rel="noopener noreferrer">
          report a correction on GitHub (public)
        </a>
        . Share public links only.
      </p>
      <Visits d={d} edit={edit} today={today} />
      <h2>Follow-up history</h2>
      <p>Log actions already taken outside this tool. This is your own account.</p>
      <p role="status">Personal stage · {stage(d)}</p>
      <ol>
        {d.events.map((item, i) => (
          <li key={i}>
            {item.date} · {item.label}
          </li>
        ))}
      </ol>
      <div className="dq-grid">
        <Pick
          label="Follow-up event"
          choices={steps[stage(d)]}
          placeholder="Choose an event"
          set={pick}
          value={event}
        />
        <label>
          Event date
          <input
            type="date"
            max={today}
            value={date}
            onChange={(e) => changeDate(e.target.value)}
          />
        </label>
        <label>
          Personal reminder date (no alerts)
          <input
            type="date"
            value={d.reminder}
            onChange={(e) => edit({ reminder: e.target.value })}
          />
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      <button onClick={record}>Record event</button>
      <button
        disabled={!d.events.length}
        onClick={() => {
          const next = { ...d, events: d.events.slice(0, -1) };
          edit({ ...next, held: d.held.filter((item) => tasks(next).includes(item)) });
          pick('');
          warn('');
          changeDate('');
        }}
      >
        Undo last event
      </button>
      {d.reminder && d.reminder <= today && (
        <p role="status">Your reminder date has arrived. Check for an update from the centre.</p>
      )}
      <label>
        Private note · general words only, excluded from exports
        <textarea
          autoComplete="off"
          maxLength={180}
          rows={2}
          value={d.note}
          onChange={(e) => {
            const note = e.target.value;
            const valid = safeWords(note);
            block(!valid);
            if (valid) edit({ note });
          }}
        />
      </label>
      {invalid && (
        <p role="alert">That edit was rejected. Leave out numbers, contacts and credentials.</p>
      )}
      <h2>Prepare your checklist</h2>
      <fieldset>
        <legend>Personal preparation steps</legend>
        {tasks(d).map((t) => (
          <label key={t}>
            <input
              type="checkbox"
              checked={d.held.includes(t)}
              onChange={(e) =>
                edit({ held: e.target.checked ? [...d.held, t] : d.held.filter((x) => x !== t) })
              }
            />{' '}
            {t}
          </label>
        ))}
      </fieldset>
      <label>
        Checklist with personal visit dates and history
        <textarea readOnly rows={12} value={text} />
      </label>
      <label>
        <input
          type="checkbox"
          checked={review === text}
          onChange={(e) => approve(e.target.checked ? text : '')}
        />{' '}
        I reviewed this record and will keep the copy private.
      </label>
      <button disabled={review !== text} onClick={() => download(text)}>
        Download text
      </button>
      <button disabled={review !== text} onClick={() => window.print()}>
        Print checklist
      </button>
      {review === text &&
        createPortal(
          <div className="dq-print">
            <pre>{text}</pre>
          </div>,
          document.body,
        )}
    </section>
  );
}

export default function Monitor({ load = loadRecords }) {
  const [data, set] = useState(null);
  const [error, fail] = useState(false);
  const [attempt, retry] = useState(0);
  const [q, query] = useState('');
  const [district, place] = useState('');
  const [access, filter] = useState('');
  const [id, select] = useState('');
  const [drafts, store] = useState({});
  const [centres, setCentres] = useState({});
  const [flags, setFlags] = useState({});
  const centre = centres[id] || 0;
  const list = drafts[id] || [blank()];
  function chooseCentre(index) {
    setCentres({ ...centres, [id]: index });
  }
  function saveCentre(next) {
    setFlags({ ...flags, [id]: next.flag });
    store({ ...drafts, [id]: list.map((item, i) => (i === centre ? next : item)) });
  }
  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(load)
      .then((module) => {
        const rows = validate(module.default);
        if (!module.directory?.title) throw Error();
        if (active) set({ rows, shared: module.directory });
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [load, attempt]);
  const rows = data?.rows || [];
  const results = search(rows, q, district, access);
  const current = results.find((r) => r.id === id);
  function reset() {
    query('');
    place('');
    filter('');
  }
  return (
    <section className="district-queue">
      <div className="container">
        <Link to="/office-queue-observatory">← Queue observatory</Link>
        <h1>District service centre visits</h1>
        <p>
          Compare your own appointments and queue access at Punjab Sewa Kendras. This is a private
          visit log. It does not show live availability, book a slot or submit complaints.
        </p>
        <p>
          Use only general search terms and notes. Never enter names, token numbers, phone numbers,
          passwords, OTPs, identity or financial details. Records stay in memory until you leave,
          reload or clear them.
        </p>
        {error ? (
          <div role="alert">
            Directory could not load. Check your connection.{' '}
            <button
              onClick={() => {
                fail(false);
                retry((n) => n + 1);
              }}
            >
              Retry
            </button>
          </div>
        ) : !data ? (
          <p role="status">Loading district guidance…</p>
        ) : (
          <>
            <h2>Find district instructions</h2>
            <p>
              Coverage is limited to the districts listed here. Source checks expire after 90 days.
              Pages last updated a year or more ago are also flagged.
            </p>
            <div className="dq-grid">
              <label>
                Search district, office or booking method
                <input
                  type="search"
                  maxLength={80}
                  autoComplete="off"
                  value={q}
                  onChange={(e) => query(e.target.value)}
                />
              </label>
              <Pick
                label="District"
                choices={rows.map((r) => r.district)}
                value={district}
                set={place}
                placeholder="All districts"
              />
              <Pick
                label="Access guidance"
                choices={[...new Set(rows.map((r) => r.access))]}
                value={access}
                set={filter}
                placeholder="All methods"
              />
            </div>
            <button onClick={reset}>Reset filters</button>
            <button
              onClick={() => {
                if (window.confirm('Clear all visit histories and private notes?')) {
                  store({});
                  setCentres({});
                  setFlags({});
                  select('');
                  reset();
                }
              }}
            >
              Clear all records
            </button>
            <p role="status">
              {results.length} district results.{' '}
              {results.length
                ? 'Select a district to open its visit log.'
                : 'Try another search or reset filters.'}
            </p>
            <div className="dq-grid">
              {results.map((r) => (
                <button key={r.id} aria-pressed={r.id === id} onClick={() => select(r.id)}>
                  {r.district} ·{' '}
                  {drafts[r.id]?.reduce((n, entry) => n + entry.visits.length, 0) || 0} visits
                  <br />
                  {sourceState(r, nowIST().slice(0, 10), flags[r.id])}
                </button>
              ))}
            </div>
            {current && (
              <>
                <p>Centre numbers are private labels. Keep a separate log for each location.</p>
                <label>
                  Active centre in {current.district}
                  <select value={centre} onChange={(e) => chooseCentre(Number(e.target.value))}>
                    {list.map((item, i) => (
                      <option key={i} value={i}>
                        Centre {i + 1} · {item.visits.length} visits
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  onClick={() => {
                    store({ ...drafts, [id]: [...list, blank()] });
                    chooseCentre(list.length);
                  }}
                >
                  Add another centre
                </button>
                <Record
                  key={id + '-' + centre}
                  r={current}
                  shared={data.shared}
                  d={{ ...list[centre], centre: centre + 1, flag: flags[id] || '' }}
                  save={saveCentre}
                />
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}
