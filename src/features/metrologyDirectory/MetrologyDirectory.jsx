import { useState } from 'react';
import { areas, tasks, directory } from './model';
import './directory.css';
const fetchSources = async () => (await import('./sources')).default;
function focus(node) {
  node?.focus();
}
function Result({ record: r }) {
  if (!r.title)
    return <p role="alert">{r.problem}. Confirm with the state department.</p>;
  return (
    <article>
      <h4>{r.title}</h4>
      <p>
        {r.authority} · {r.district || 'Statewide'}, {r.state} · Last checked{' '}
        {r.checked}
      </p>
      {r.problem && (
        <p role="alert">{r.problem}. Confirm directly with the department.</p>
      )}
      {!r.problem && (
        <>
          {r.date && (
            <p>
              <strong>
                {r.past ? 'Past notice' : 'Scheduled notice'} · {r.date} ·{' '}
                {r.time} IST
              </strong>{' '}
              · Published {r.published}
            </p>
          )}
          {r.expires && <p>Published licence expiry {r.expires}</p>}
          <p>{r.summary}</p>
        </>
      )}
      {r.status === 'unavailable' ? (
        <span>{r.url}</span>
      ) : (
        <a href={r.url} target="_blank" rel="noopener noreferrer">
          {r.url} (opens new tab)
        </a>
      )}
    </article>
  );
}
function Results({ rows, state, district, task }) {
  const entries = directory(rows, state, district, task);
  const available = (k) =>
    entries.some((r) => r.kind === k && !r.problem && !r.past);
  return (
    <>
      <h3>
        {district} · {tasks[task].title}
      </h3>
      <p role="status">
        {entries.length} references indexed.{' '}
        {task === 'camps' &&
          !available('camp') &&
          'No verified upcoming camp indexed. Check with the office for new dates.'}
        {task === 'repair' &&
          !available('provider') &&
          'No individual repairer verified here. Request the current licensed list from the Inspector.'}
        {!available('office') &&
          ' District office details unavailable. Check the state department directory.'}
      </p>
      <p>
        <strong>Preparation tips · </strong>
        {tasks[task].tip}
      </p>
      {entries.map((entry, i) => (
        <Result key={entry.kind + i} record={entry} />
      ))}
    </>
  );
}
export default function MetrologyDirectory({ load = fetchSources }) {
  const [records, store] = useState(null),
    [busy, wait] = useState(false);
  const [state, locate] = useState(''),
    [district, choose] = useState(''),
    [task, change] = useState('verification');
  async function open() {
    wait(true);
    try {
      const rows = await load();
      if (!Array.isArray(rows)) throw Error();
      store(rows);
    } catch {
      store(false);
    } finally {
      wait(false);
    }
  }
  return (
    <section
      className="metrology-directory mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      aria-labelledby="metrology-heading"
    >
      <h2 id="metrology-heading" className="text-xl font-bold">
        Weights and measures · repair, stamping and camp directory
      </h2>
      <p>
        Choose where the instrument is used. This guide does not book
        appointments, verify eligibility or file complaints. Keep licence
        numbers, certificates and private details off this page.
      </p>
      {!records?.length ? (
        <>
          <button disabled={busy} type="button" onClick={open}>
            {records === null ? 'Open district directory' : 'Retry directory'}
          </button>
          <p role="status">
            {busy
              ? 'Loading directory…'
              : records === false
                ? 'Directory unavailable. Check your connection and retry.'
                : records
                  ? 'No records available. Check with your state department or retry.'
                  : ''}
          </p>
        </>
      ) : (
        <>
          <label>
            State
            <select
              ref={focus}
              value={state}
              onChange={(e) => {
                locate(e.target.value);
                choose('');
              }}
            >
              <option value="">Choose a state</option>
              {Object.keys(areas).map((s) => (
                <option key={s}>{s}</option>
              ))}
              <option value="other">Other state</option>
            </select>
          </label>
          {areas[state] && (
            <label>
              District
              <select value={district} onChange={(e) => choose(e.target.value)}>
                <option value="">Choose a district</option>
                {areas[state].map((d) => (
                  <option key={d}>{d}</option>
                ))}
                <option value="other">Other district</option>
              </select>
            </label>
          )}
          {state === 'other' || district === 'other' ? (
            <p role="status">
              No verified entry for this area. Ask the state Legal Metrology
              department to identify the local Inspector.
            </p>
          ) : (
            district && (
              <>
                <label>
                  Service
                  <select value={task} onChange={(e) => change(e.target.value)}>
                    {Object.entries(tasks).map(([id, t]) => (
                      <option key={id} value={id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </label>
                <Results {...{ rows: records, state, district, task }} />
              </>
            )
          )}
        </>
      )}
    </section>
  );
}
