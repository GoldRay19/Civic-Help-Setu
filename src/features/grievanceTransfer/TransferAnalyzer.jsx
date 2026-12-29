import { useState } from 'react';
import { safeHttpUrl } from '../../utils/safeContent';
import {
  events,
  offices,
  reasons,
  validate,
  health,
  check,
  advice,
} from './model';
import './guide.css';
const loadSources = async () => (await import('./sources')).default;
function focus(node) {
  node?.focus();
}
function Timeline({ portal, log, update }) {
  const [type, setType] = useState('registered');
  const [office, setOffice] = useState('');
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const ready = portal.sources.every((s) => health(s) === 'checked');
  function add(e) {
    e.preventDefault();
    const entry = { type, office, date, reason };
    const problem = check(entry, log);
    setError(problem);
    if (!problem)
      update([...log, entry].sort((a, b) => a.date.localeCompare(b.date)));
  }
  return (
    <article>
      <h3>{portal.name}</h3>
      {ready ? (
        <p>{portal.route}</p>
      ) : (
        <p role="alert">
          Portal guidance paused. Confirm current instructions with the issuing
          department.
        </p>
      )}
      <h4>Record your observation</h4>
      <p>
        Use the receiving office for transfers. Group the remark by meaning.
        Keep the actual text, case number and evidence private. Same-day events
        appear in entry order.
      </p>
      <form onSubmit={add} noValidate>
        <label>
          Event date
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label>
          Portal event
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setReason('');
              setError('');
            }}
          >
            {Object.entries(events).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Handling office
          <select
            required
            value={office}
            onChange={(e) => setOffice(e.target.value)}
          >
            <option value="">Choose an office category</option>
            {offices.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
        {reasons[type] && (
          <label>
            Reason or outcome
            <select
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            >
              <option value="">Choose the closest description</option>
              {reasons[type].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
        )}
        <button type="submit">Add to my timeline</button>
        {error && <p role="alert">{error}</p>}
      </form>
      <h4>My timeline · unverified</h4>
      <p role="status">
        {log.length
          ? log.length + ' recorded events'
          : 'No events recorded for this portal.'}{' '}
        {ready && advice(portal, log)}
      </p>
      <ol>
        {log.map((entry, i) => (
          <li key={i}>
            <p>
              {entry.date} · {events[entry.type]} · {entry.office}{' '}
              {entry.reason}
            </p>
            <button
              type="button"
              aria-label={'Remove event ' + (i + 1) + ' on ' + entry.date}
              onClick={() => {
                update(log.filter((_, index) => index !== i));
                setError('');
              }}
            >
              Remove
            </button>
          </li>
        ))}
      </ol>
      {log.length > 0 && (
        <button
          type="button"
          onClick={() => {
            update([]);
            setError('');
          }}
        >
          Clear this timeline
        </button>
      )}
      <h4>Official references</h4>
      {portal.sources.map((s) => (
        <div key={s.url}>
          <p>
            {s.title} · Last checked {s.checked} · {health(s)}
          </p>
          {s.status === 'verified' ? (
            <a
              href={safeHttpUrl(s.url)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {s.url} (opens new tab)
            </a>
          ) : (
            <span>{s.url}</span>
          )}
        </div>
      ))}
    </article>
  );
}
export default function TransferAnalyzer({ load = loadSources }) {
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(false);
  const [id, select] = useState('');
  const [logs, setLogs] = useState({});
  async function open() {
    setBusy(true);
    try {
      setRows(validate(await load()));
    } catch {
      setRows(false);
    } finally {
      setBusy(false);
    }
  }
  const portal = rows && rows.find((r) => r.id === id);
  return (
    <section
      lang="en"
      className="grievance-transfer mb-6 rounded-2xl border p-5"
      aria-labelledby="transfer-title"
    >
      <h2 id="transfer-title" className="text-xl font-bold">
        Department transfers and reopening reasons
      </h2>
      <p>
        Portal status cannot guarantee resolution. This tool sends nothing. Each
        portal has one temporary timeline. Clear it before switching cases.
        Leaving this page discards these events.
      </p>
      {rows?.length ? (
        <>
          <label>
            Grievance portal
            <select
              ref={focus}
              value={id}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">Choose the original portal</option>
              {rows.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
              <option value="other">Other portal</option>
            </select>
          </label>
          {portal ? (
            <Timeline
              key={id}
              portal={portal}
              log={logs[id] || []}
              update={(entries) => setLogs({ ...logs, [id]: entries })}
            />
          ) : (
            id && (
              <p role="status">
                No verified route here. Check the issuing office on your
                receipt.
              </p>
            )
          )}
        </>
      ) : (
        <>
          <button type="button" disabled={busy} onClick={open}>
            {rows === null ? 'Analyze grievance history' : 'Retry sources'}
          </button>
          <p role="status">
            {busy
              ? 'Loading official references…'
              : rows === false
                ? 'Sources unavailable or invalid. Retry or consult your receipt.'
                : rows
                  ? 'No portals listed. Retry later.'
                  : ''}
          </p>
        </>
      )}
    </section>
  );
}
