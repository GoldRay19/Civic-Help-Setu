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
      <h4>My feedback · unverified</h4>
      <p>
        These private reminders stay in memory per building until you leave.
        They cannot change the public record.
      </p>
      <form onSubmit={add} noValidate>
        <label>
          Facility
          <select
            required
            value={feature}
            onChange={(e) => setFeature(e.target.value)}
          >
            <option value="">Choose a facility</option>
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
function Record({ building: r, reporting, entries, update }) {
  return (
    <article>
      <h3>
        {r.name} · {r.area}
      </h3>
      <p>
        {r.kind} · {r.period}
      </p>
      <Reference source={r.report} />
      {health(r.report) === 'checked' ? (
        <>
          <h4>Historical evidence</h4>
          <dl>
            {Object.entries(features).map(([id, title]) => (
              <div key={id}>
                <dt>{title}</dt>
                <dd>
                  {r.findings[id] || 'No feature finding in this record.'}
                </dd>
              </div>
            ))}
          </dl>
          <h4>{r.action}</h4>
          <p>{r.detail}</p>
        </>
      ) : (
        <p role="alert">
          Findings paused. Ask the building office for the latest audit and
          action report.
        </p>
      )}
      <Feedback entries={entries} update={update} />
      <h4>Report a barrier or check progress</h4>
      <p>
        Confirm the site with the office below. Ask for the latest audit, work
        order, target date and follow-up inspection. Keep the building name,
        facility, date, barrier description and any acknowledgement privately.
      </p>
      <Reference source={r.contact} />
      {reporting.every((s) => health(s) === 'checked') ? (
        <p>
          For an accessibility complaint, follow Sugamya Bharat’s registration
          steps, identify the location and describe the barrier. Photos are
          optional. Exclude faces and personal records. Keep the reference to
          follow status updates.
        </p>
      ) : (
        <p role="alert">
          Reporting instructions need review. Confirm the current complaint
          route with the office.
        </p>
      )}
      {reporting.map((s) => (
        <Reference key={s.url} source={s} />
      ))}
    </article>
  );
}
export default function BuildingAudit({ load = loadDirectory }) {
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
  const building = data && data.buildings.find((r) => r.id === id);
  return (
    <section
      lang="en"
      className="building-audit mb-6 rounded-2xl border p-5"
      aria-labelledby="building-audit-title"
    >
      <h2 id="building-audit-title" className="text-xl font-bold">
        Public building accessibility audits and repairs
      </h2>
      <p>
        Source checks confirm published records only. Verify present access
        before travelling. This guide does not file complaints or decide
        eligibility.
      </p>
      {data?.buildings?.length ? (
        <>
          <label>
            District and building
            <select
              ref={focus}
              value={id}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">Choose a building</option>
              {data.buildings.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.area} · {r.name}
                </option>
              ))}
              <option value="other">Other building</option>
            </select>
          </label>
          {building ? (
            <Record
              key={id}
              building={building}
              reporting={data.reporting}
              entries={logs[id] || []}
              update={(entries) => setLogs({ ...logs, [id]: entries })}
            />
          ) : (
            id && (
              <p role="status">
                No record indexed. Ask the managing department for its access
                audit and repair plan.
              </p>
            )
          )}
        </>
      ) : (
        <>
          <button type="button" disabled={busy} onClick={open}>
            {data === null ? 'Explore audits and repairs' : 'Retry directory'}
          </button>
          <p role="status">
            {busy
              ? 'Loading records…'
              : data === false
                ? 'Directory unavailable or invalid. Retry or contact the building office.'
                : data
                  ? 'No buildings indexed. Retry later.'
                  : ''}
          </p>
        </>
      )}
    </section>
  );
}
