import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { city, indiaDay, parse, select, validity, day } from './model';
import './hoardings.css';

const loadRecords = async () => (await import('./records')).default;
function Source({ item }) {
  return (
    <div className="board-source">
      {item.url ? (
        <a href={item.url} target="_blank" rel="noreferrer">
          {item.title} ↗
        </a>
      ) : (
        <strong>{item.title} · Source unavailable</strong>
      )}
      <p>
        Published {item.published || 'date unconfirmed'} · Effective{' '}
        {item.effective || 'date unconfirmed'} · Checked {item.checked}
      </p>
      {item.stale && <strong>Stale reference — check for updates.</strong>}
    </div>
  );
}
function Site({ record: r, sources, today }) {
  function notice(n) {
    return (
      <>
        <h4>
          {n.kind} · v{n.version} · {n.date || 'Notice date unconfirmed'}
        </h4>
        <p>
          {r.reference} · Row {n.row} · Listed size {n.size} (unit unconfirmed)
        </p>
        <p>
          Start {n.start || 'unknown'} · End {n.end || 'unknown'} ·{' '}
          {validity(n, today)}
        </p>
        <p>{n.note}</p>
        <Source item={sources[n.source]} />
      </>
    );
  }
  return (
    <article className="card">
      <h3>
        Permit {r.id} · Ward {r.wards.join(' / ')}
      </h3>
      <p>
        {r.location} · {r.agencies.join(' · ')}
      </p>
      <a
        href={
          'https://www.openstreetmap.org/search?query=' +
          encodeURIComponent(r.location)
        }
        target="_blank"
        rel="noreferrer"
      >
        View approximate area on OpenStreetMap ↗
      </a>
      {(r.wards.length > 1 || r.agencies.length > 1) && (
        <p>
          Shared jurisdiction possible. Ask BMC to confirm the responsible ward
          and road authority.
        </p>
      )}
      {notice(r.notices[0])}
      {r.notices.slice(1).map((n) => (
        <details key={n.version}>
          <summary>Earlier record · v{n.version}</summary>
          {notice(n)}
        </details>
      ))}
    </article>
  );
}
function Report({ sources, today, records }) {
  const [draft, setDraft] = useState('');
  return (
    <section id="unsafe-board">
      <h2>Report a damaged or unsafe board</h2>
      <p>
        Immediate danger in India? Move away and call <a href="tel:112">112</a>.
        Do not approach to collect evidence.
      </p>
      <Source item={sources.emergency} />
      <form
        onChange={() => setDraft('')}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const date = data.get('date');
          if (day(date) && date <= today)
            setDraft([date, data.get('area'), data.get('concern')].join(' · '));
        }}
      >
        <p>
          Prepare a private observation. No personal details, uploads or
          automatic submission. Changing a field clears the preview.
        </p>
        <label>
          Public location
          <select name="area">
            {records.map((r) => (
              <option key={r.id}>
                {r.location} · Listing {r.id}
              </option>
            ))}
            <option>
              Other Mumbai site or uncertain ward — describe the landmark to BMC
            </option>
          </select>
        </label>
        <label>
          Concern
          <select name="concern">
            <option>Visible damage</option>
            <option>Leaning or loose board</option>
            <option>Permission unclear — request verification</option>
          </select>
        </label>
        <label>
          Observed on
          <input type="date" name="date" max={today} required />
        </label>
        <button className="btn">Prepare observation</button>
      </form>
      <div role="status">
        {draft && (
          <p>
            Unverified resident observation · {draft}. Please inspect and
            confirm the responsible authority. Nothing has been submitted.
          </p>
        )}
      </div>
      <p>
        For a Mumbai civic complaint, call <a href="tel:1916">1916</a> or follow
        the municipal instructions below. Give the public landmark and mention
        any boundary uncertainty.
      </p>
      <Source item={sources.civic} />
    </section>
  );
}
function Directory({ data }) {
  const { sources, records } = data;
  const [ward, setWard] = useState('');
  const [query, setQuery] = useState('');
  const [today, setToday] = useState(() => indiaDay(Date.now()));
  useEffect(() => {
    const timer = setInterval(() => setToday(indiaDay(Date.now())), 60000);
    return () => clearInterval(timer);
  }, []);
  const rows = select(records, ward, query);
  const summary = (
    <>
      <h2>
        {city} · {ward ? 'Ward ' + ward : 'All indexed wards'}
      </h2>
      <p>
        Mumbai, Maharashtra · {rows.length} selected historical listings · Date
        check {today} (India). Missing records do not establish unauthorised
        advertising.
      </p>
      {rows.map((r) => (
        <Site key={r.id} record={r} sources={sources} today={today} />
      ))}
      <Source item={sources.index} />
      <h3>Fees and structural inspections</h3>
      <p>
        Section 4.6 covers monthly advertising fees and security deposits.
        Section 4.20 describes the structural audit procedure. Check the current
        schedule with BMC. No site-specific fee, inspection outcome or
        enforcement action is confirmed here.
      </p>
      <Source item={sources.rules} />
      <p>
        A tender invites bids. This historical example concerns public awareness
        displays and does not grant any listed permit.
      </p>
      <Source item={sources.tender} />
    </>
  );
  function print() {
    document.body.classList.add('printing-boards');
    try {
      window.print();
    } finally {
      document.body.classList.remove('printing-boards');
    }
  }
  return (
    <>
      <label>
        Ward
        <select value={ward} onChange={(e) => setWard(e.target.value)}>
          <option value="">All wards</option>
          {[...new Set(records.flatMap((r) => r.wards))].map((w) => (
            <option key={w}>{w}</option>
          ))}
        </select>
      </label>
      <label>
        Local body, permit, public notice reference or road
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <button
        className="btn"
        onClick={() => {
          setWard('');
          setQuery('');
        }}
      >
        Reset filters
      </button>
      <button className="btn" disabled={!rows.length} onClick={print}>
        Print selected listings
      </button>
      <p role="status">
        {rows.length
          ? rows.length + ' matching listings'
          : 'No matching records. Try another ward or reference.'}
      </p>
      <a href="#unsafe-board">Report damage or immediate danger</a>
      {summary}
      <details>
        <summary>Permission terminology</summary>
        <p>
          A hoarding is an outdoor advertising board. A permit records
          permission for a specified display. Renewal extends a term. Suspension
          pauses permission. A removal notice directs action and cannot confirm
          physical removal. A structural audit checks the supporting structure.
        </p>
      </details>
      {createPortal(
        <div className="board-print">{summary}</div>,
        document.body,
      )}
      <Report
        key={rows.map((r) => r.id).join(',')}
        sources={sources}
        today={today}
        records={rows}
      />
    </>
  );
}
export default function Explorer({ load = loadRecords }) {
  const [attempt, retry] = useState(0);
  const [state, setState] = useState({ phase: 'loading' });
  useEffect(() => {
    let active = true;
    async function start() {
      setState({ phase: 'loading' });
      try {
        const data = parse(await load());
        if (active)
          setState({ phase: data.records.length ? 'ready' : 'empty', data });
      } catch {
        if (active) setState({ phase: 'error' });
      }
    }
    start();
    return () => {
      active = false;
    };
  }, [attempt, load]);
  return (
    <section className="section board-index" aria-labelledby="board-heading">
      <div className="container">
        <Link to="/learn">All learning tools</Link>
        <h1 id="board-heading">
          Mumbai hoarding permissions and inspection notices
        </h1>
        <p>
          Independent guide to published lists. External links open in new tabs.
          Maps show general locations only.
        </p>
        {state.phase === 'ready' ? (
          <Directory data={state.data} />
        ) : (
          <>
            <p role="status">
              {
                {
                  loading: 'Loading notices…',
                  empty: 'No listings available.',
                  error:
                    'Unable to load notices or resolve conflicting records.',
                }[state.phase]
              }
            </p>
            {state.phase !== 'loading' && (
              <button className="btn" onClick={() => retry(attempt + 1)}>
                Retry
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}
