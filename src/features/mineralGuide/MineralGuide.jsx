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
      {!r.problem && <p>{r.summary}</p>}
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
  const [finding, setFinding] = useState('');
  return (
    <>
      <h3>
        {district} · {tasks[task].title}
      </h3>
      <p role="status">
        {entries.length} references indexed.{' '}
        {!entries.some((r) => r.kind === task && !r.problem) &&
          'No current service reference. Confirm with the mining office.'}
        {!entries.some((r) => r.kind === 'office' && !r.problem) &&
          ' District contact unavailable. Check the state directory.'}
      </p>
      <p>
        <strong>Preparation tips · </strong>
        {tasks[task].tip}
      </p>
      {entries.map((entry, i) => (
        <Result key={i} record={entry} />
      ))}
      {task !== 'report' && (
        <label>
          Your comparison (optional)
          <select value={finding} onChange={(e) => setFinding(e.target.value)}>
            <option value="">Choose an observation</option>
            <option value="same">Details look consistent</option>
            <option value="different">Details differ</option>
            <option value="missing">Record missing or inaccessible</option>
          </select>
        </label>
      )}
      <p aria-live="polite">
        {finding &&
          (finding === 'same'
            ? 'Your observation only. Confirm authorization with the issuing office before transport.'
            : 'A mismatch or missing result does not prove wrongdoing. Ask the issuing office to reconcile the records or choose Report a concern above.')}
      </p>
    </>
  );
}
export default function MineralGuide({ load = fetchSources }) {
  const [records, store] = useState(null),
    [busy, wait] = useState(false);
  const [state, locate] = useState(''),
    [district, choose] = useState(''),
    [task, change] = useState('receipt');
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
      className="mineral-guide mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      aria-labelledby="mineral-heading"
    >
      <h2 id="mineral-heading" className="text-xl font-bold">
        Mining royalty receipts and mineral transport permits
      </h2>
      <p>
        Choose the mineral’s dispatch district. A royalty receipt records
        payment. Check the travel document separately. For cross-border trips,
        confirm each jurisdiction with its mining office. This guide cannot
        verify documents or submit reports. Use references only on official
        sites.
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
              No verified entry for this area. Ask the state mining department
              to identify the responsible office.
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
                <Results
                  key={[state, district, task].join('-')}
                  {...{ rows: records, state, district, task }}
                />
              </>
            )
          )}
        </>
      )}
    </section>
  );
}
