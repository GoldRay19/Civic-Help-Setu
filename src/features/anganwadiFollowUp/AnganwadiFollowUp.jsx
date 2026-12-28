import { useState } from 'react';
import { safeHttpUrl } from '../../utils/safeContent';
import { validate, features, observations, health, check } from './model';
import './guide.css';
const loadDirectory = () => import('./sources');
function focus(node) {
  node?.focus();
}
function Reference({ source: s }) {
  return (
    <div>
      <p>
        {s.title} · Last verified {s.checked} · {health(s)}
      </p>
      {s.status === 'verified' ? (
        <a href={safeHttpUrl(s.url)} target="_blank" rel="noopener noreferrer">
          {s.url} (opens new tab)
        </a>
      ) : (
        <span>{s.url}</span>
      )}
    </div>
  );
}
function Feedback({ entries, update }) {
  const [feature, setFeature] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState('');
  const [error, setError] = useState('');
  function add(e) {
    e.preventDefault();
    const entry = { feature, note, date };
    const problem = check(entry, entries);
    setError(problem);
    if (!problem)
      update([...entries, entry].sort((a, b) => a.date.localeCompare(b.date)));
  }
  return (
    <>
      <h4>My interruption log · unverified</h4>
      <p>
        These private reminders stay in memory per district until you leave.
        They cannot change the public record.
      </p>
      <form onSubmit={add} noValidate>
        <label>
          Service affected
          <select
            required
            value={feature}
            onChange={(e) => setFeature(e.target.value)}
          >
            <option value="">Choose a service</option>
            {Object.entries(features).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Observation or follow-up
          <select
            required
            value={note}
            onChange={(e) => setNote(e.target.value)}
          >
            <option value="">Choose an update</option>
            {observations.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Observation date
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <button type="submit">Add private update</button>
        {error && <p role="alert">{error}</p>}
      </form>
      <p role="status">
        {entries.length
          ? entries.length + ' private updates'
          : 'No private updates yet.'}
      </p>
      <ol>
        {entries.map((e, i) => (
          <li key={i}>
            <p>
              {e.date} · {features[e.feature]} · {e.note}
            </p>
            <button
              type="button"
              aria-label={'Remove update ' + (i + 1)}
              onClick={() => {
                update(entries.filter((_, index) => index !== i));
                setError('');
              }}
            >
              Remove
            </button>
          </li>
        ))}
      </ol>
    </>
  );
}
function Guidance({ source }) {
  return (
    <div>
      {health(source) === 'checked' ? (
        <p>{source.summary}</p>
      ) : (
        <p role="alert">
          Guidance paused. Confirm this information with the issuing office.
        </p>
      )}
      <Reference source={source} />
    </div>
  );
}
function Record({ district: r, national, entries, update }) {
  const missed = entries
    .filter((e) =>
      ['Service missed', 'Supply interrupted', 'Schedule changed'].includes(
        e.note,
      ),
    )
    .at(-1);
  return (
    <article>
      <h3>
        {r.name} · {r.area}
      </h3>
      <h4>India · services and published schedule</h4>
      {national.map((s) => (
        <Guidance key={s.url} source={s} />
      ))}
      <h4>Local calendar and contacts</h4>
      <p>
        Opening hours, ration dates and preschool sessions at individual centres
        are unconfirmed. Ask the Anganwadi worker for the current notice,
        holiday changes and any replacement session. Check what documents the
        centre needs before visiting.
      </p>
      {r.local.map((s) => (
        <Guidance key={s.url} source={s} />
      ))}
      <Feedback entries={entries} update={update} />
      <h4>Report an interruption</h4>
      <p>
        Ask the worker or supervisor when service will resume. For unresolved
        gaps, use the district contact above to identify the Child Development
        Project Officer responsible for the centre. Keep a copy of the public
        schedule, missed date and prior replies. Use the official portal below
        and retain its acknowledgement privately for tracking.
      </p>
      <p>
        Suggested wording for the official channel — I am following up about{' '}
        {missed
          ? features[missed.feature] + ' on ' + missed.date
          : 'the scheduled service on the date indicated'}{' '}
        in {r.name}. Please confirm what changed, when it will resume and the
        office handling follow-up.
      </p>
      {r.channels.map((s) => (
        <Guidance key={s.url} source={s} />
      ))}
    </article>
  );
}
export default function AnganwadiFollowUp({ load = loadDirectory }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [id, select] = useState('');
  const [logs, setLogs] = useState({});
  async function open() {
    setBusy(true);
    try {
      setData(validate(await load()));
    } catch {
      setData(false);
    } finally {
      setBusy(false);
    }
  }
  const district = data && data.districts.find((r) => r.id === id);
  return (
    <section
      lang="en"
      className="anganwadi-followup mb-6 rounded-2xl border p-5"
      aria-labelledby="anganwadi-followup-title"
    >
      <h2 id="anganwadi-followup-title" className="text-xl font-bold">
        Anganwadi entitlements and interruption tracker
      </h2>
      <p>
        Use public location names only. Keep names, health details and complaint
        numbers off this page. This guide cannot file complaints or decide
        eligibility.
      </p>
      {data?.districts?.length ? (
        <>
          <label>
            State and district
            <select
              ref={focus}
              value={id}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">Choose a district</option>
              {data.districts.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.area} · {r.name}
                </option>
              ))}
              <option value="other">Other district</option>
            </select>
          </label>
          {district ? (
            <Record
              key={id}
              district={district}
              national={data.national}
              entries={logs[id] || []}
              update={(entries) => setLogs({ ...logs, [id]: entries })}
            />
          ) : (
            id && (
              <p role="status">
                No local route indexed. Ask the centre supervisor for the
                district child development office.
              </p>
            )
          )}
        </>
      ) : (
        <>
          <button type="button" disabled={busy} onClick={open}>
            {data === null
              ? 'Check services and report options'
              : 'Retry directory'}
          </button>
          <p role="status">
            {busy
              ? 'Loading records…'
              : data === false
                ? 'Directory unavailable or invalid. Retry or contact the district office.'
                : data
                  ? 'No districts indexed. Retry later.'
                  : ''}
          </p>
        </>
      )}
    </section>
  );
}
