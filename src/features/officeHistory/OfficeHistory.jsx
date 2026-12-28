import { useState } from 'react';
import { safeHttpUrl } from '../../utils/safeContent';
import { search, status, validate } from './model';
import './history.css';
const loadSources = async () => (await import('./sources')).default;
function Reference({ entry }) {
  const health = status(entry);
  return (
    <div>
      <strong>{entry.title}</strong>{' '}
      {entry.date && <time dateTime={entry.date}>{entry.date}</time>}
      <p>
        Last checked {entry.checked} · {health}
      </p>
      {health !== 'checked' && (
        <p>Confirm directly with the district before relying on this entry.</p>
      )}
      {entry.status === 'verified' ? (
        <a
          href={safeHttpUrl(entry.url)}
          target="_blank"
          rel="noopener noreferrer"
        >
          {entry.url} (opens new tab)
        </a>
      ) : (
        <span>{entry.url}</span>
      )}
    </div>
  );
}
function District({ record: r }) {
  const conflict = new Set(r.history.map((h) => h.date)).size > 1;
  return (
    <article>
      <h3>
        {r.district}, {r.state} · formerly part of {r.previous}
      </h3>
      <h4>Boundary history</h4>
      {r.history.map((h) => (
        <Reference key={h.url} entry={h} />
      ))}
      {conflict && (
        <p>
          <strong>Dates differ.</strong> The gazette and district history give
          different dates. Ask the Collector which applies to your file.
        </p>
      )}
      <h4>Service contacts to confirm</h4>
      {r.offices.map((o) => (
        <div key={o.url}>
          <p>
            {o.place} · {o.service}
          </p>
          <Reference entry={o} />
          {status(o) === 'checked' && <p>{o.tip}</p>}
        </div>
      ))}
      <h4>If directories disagree</h4>
      <p>
        Keep both listings and their dates. Ask the Collector for written
        confirmation of the responsible office and any file transfer before
        applying.
      </p>
      <Reference entry={r.fallback} />
    </article>
  );
}
function focus(node) {
  node?.focus();
}
function Explorer({ rows }) {
  const [query, setQuery] = useState('');
  const [state, setState] = useState('');
  const [service, setService] = useState('');
  const results = search(rows, query, state, service);
  const states = [...new Set(rows.map((r) => r.state))];
  const services = [
    ...new Set(rows.flatMap((r) => r.offices.map((o) => o.service))),
  ];
  return (
    <>
      <label>
        Place, previous district or office
        <input
          type="search"
          ref={focus}
          autoComplete="off"
          maxLength={80}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <label>
        Filter by state
        <select value={state} onChange={(e) => setState(e.target.value)}>
          <option value="">All states</option>
          {states.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label>
        Filter by department
        <select value={service} onChange={(e) => setService(e.target.value)}>
          <option value="">All departments</option>
          {services.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <button
        type="button"
        onClick={() => {
          setQuery('');
          setState('');
          setService('');
        }}
      >
        Reset office search
      </button>
      <p role="status">
        {results.length
          ? results.reduce((n, r) => n + r.offices.length, 0) +
            ' matching offices'
          : 'No matching office indexed. Try the former district name or reset filters.'}
      </p>
      {results.map((r) => (
        <District key={r.state + r.district} record={r} />
      ))}
    </>
  );
}
export default function OfficeHistory({ load = loadSources }) {
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(false);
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
  return (
    <section
      lang="en"
      className="office-history mb-6 rounded-2xl border p-5"
      aria-labelledby="office-history-title"
    >
      <h2 id="office-history-title" className="text-xl font-bold">
        District boundary changes and office finder
      </h2>
      <p>
        Search selected areas in Tamil Nadu and Maharashtra. Use public place
        names only. Keep addresses, identity numbers and case references
        private.
      </p>
      {rows?.length ? (
        <>
          <p>
            Check the old and new district, then confirm the service office.
            Have the earlier notice, service receipt and any transfer letter
            ready privately. Ask the office which documents it requires. This
            guide cannot submit applications or determine eligibility.
          </p>
          <Explorer rows={rows} />
        </>
      ) : (
        <>
          <button type="button" disabled={busy} onClick={open}>
            {rows === null ? 'Explore boundary history' : 'Retry directory'}
          </button>
          <p role="status">
            {busy
              ? 'Loading directory…'
              : rows === false
                ? 'Directory unavailable or invalid. Retry or contact the district office.'
                : rows
                  ? 'No offices listed. Retry later.'
                  : ''}
          </p>
        </>
      )}
    </section>
  );
}
