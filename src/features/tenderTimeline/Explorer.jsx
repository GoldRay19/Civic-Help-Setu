import { useEffect, useRef, useState } from 'react';
import { istDay } from '../../services/issue2356ScholarshipAlertService';
import { agencies, tenders } from './records';
import { buildTimeline, emptyFilters, exportReport, kinds, labels, methodology, search } from './timeline';
import FollowUp, { Moderation } from './FollowUp.jsx';
import './timeline.css';

const loadCatalog = async () => tenders;

function Filters({ value, change }) {
  const select = (key, label, choices) => <label>{label}
    <select value={value[key]} onChange={e => change({ ...value, [key]: e.target.value })}>
      {key !== 'sort' && <option value="">All</option>}
      {Object.entries(choices).map(([id, title]) => <option key={id} value={id}>{title}</option>)}
    </select>
  </label>;
  const options = items => Object.fromEntries(items.map(item => [item, item]));
  return <section>
    <h2>Find a public record</h2>
    <div className="pt-filters">
      <label>Reference, subject or term
        <input type="search" autoComplete="off" placeholder="e.g. blackout, extra time, NIT"
          maxLength={100} value={value.query} onChange={e => change({ ...value, query: e.target.value })} />
      </label>
      {select('area', 'Jurisdiction', options(Object.values(agencies).map(a => a.area)))}
      {select('locality', 'Locality', options(Object.values(agencies).map(a => a.locality)))}
      {select('agency', 'Authority', Object.fromEntries(Object.entries(agencies).map(([id, a]) => [id, a.name])))}
      {select('type', 'Record type', kinds)}
      {select('status', 'Index status', options(['Award notice', 'Cancellation', 'Outcome unknown', 'Needs review']))}
      <label>Published or issued from
        <input type="date" value={value.from} onChange={e => change({ ...value, from: e.target.value })} />
      </label>
      <label>Through
        <input type="date" value={value.until} onChange={e => change({ ...value, until: e.target.value })} />
      </label>
      {select('sort', 'Order by', { recent: 'Latest event first', oldest: 'Oldest last event first', title: 'Title' })}
    </div>
    <button onClick={() => change(emptyFilters)}>Reset filters</button>
  </section>;
}

function Notice({ event, match }) {
  const rule = event.blackout;
  return <li id={event.id} tabIndex={-1}>
    <p className="pt-caption">v{event.version} · {kinds[event.type]} {match && '· Matches filters'}</p>
    <h4>{event.title}</h4>
    {event.revisedBy && <p>Earlier schedule · see version {event.revisedBy} for changes.</p>}
    <p>{event.published ? 'Published ' + event.published : 'Issued ' + event.issued + ' · Publication timestamp unavailable'}</p>
    {event.linked && <a href={'#' + event.linked}>{event.parent ? 'Revises ' : 'Related to '}{event.linked}</a>}
    <dl>
      {Object.entries(event.fields).map(([key, value]) => {
        const diff = event.changes.find(c => c.key === key);
        return <div key={key}>
          <dt>{labels[key]}</dt>
          <dd>{diff ? <><span>Previously {diff.before}</span> <mark>Changed to {value}</mark></> : value}</dd>
        </div>;
      })}
    </dl>
    {rule && <div className="pt-callout">
      <h4>Bidder contact blackout · {rule.clause}</h4>
      <p>{rule.from} → {rule.until}</p>
      <p>{rule.scope}</p>
      <p>{rule.caveat} Current restriction status unknown.</p>
    </div>}
    {event.flags.map(flag => <p key={flag}><strong>{flag}</strong></p>)}
    <a href={event.url} target="_blank" rel="noreferrer">Official source for version {event.version} ↗</a>
    <p>Checked {event.checked}</p>
  </li>;
}

function Detail({ record, offline, back }) {
  const [failed, setFailed] = useState(false);
  function download() {
    try {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([exportReport(record, istDay(new Date()))], { type: 'text/plain;charset=utf-8' }));
      link.download = record.id + '-timeline.txt';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch {
      setFailed(true);
    }
  }
  return <>
    <button onClick={back}>Back to results</button>
    <section>
      <h2>{record.title}</h2>
      <p>{record.reference} · {record.office.name}</p>
      <p>{record.office.locality} · {record.office.area}</p>
      <strong>Index status · {record.status}</strong>
      {record.warnings.map(w => <p key={w}>{w}</p>)}
      {!record.events.some(e => e.blackout) && <p>No contact restriction verified in these extracts. Check the full terms before contacting anyone.</p>}
      <p>Check for later updates by reference at the <a href={record.office.directory} target="_blank" rel="noreferrer">authority or procurement portal ↗</a>. Use only the channels the tender allows.</p>
      <h3>Full timeline</h3>
      <p>Times follow the source clock. Each change compares the linked earlier notice. All indexed versions remain visible.</p>
      <ol className="pt-trail">{record.events.map(e => <Notice key={e.id} event={e} match={record.hits.includes(e.id)} />)}</ol>
      <details>
        <summary>How this timeline was built</summary>
        {methodology.map(line => <p key={line}>{line}</p>)}
      </details>
      <button onClick={download}>Download timeline and methodology</button>
      {failed && <><p role="alert">Download unavailable. Copy the public text below.</p>
        <pre>{exportReport(record, istDay(new Date()))}</pre></>}
    </section>
    <FollowUp record={record} offline={offline} />
  </>;
}

export default function Explorer({ load = loadCatalog }) {
  const [state, setState] = useState({ loading: true });
  const [attempt, setAttempt] = useState(0);
  const [filters, setFilters] = useState(emptyFilters);
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false);
  const [active, setActive] = useState('');
  const heading = useRef(null);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener('offline', update);
    window.addEventListener('online', update);
    return () => {
      window.removeEventListener('offline', update);
      window.removeEventListener('online', update);
    };
  }, []);
  useEffect(() => {
    let cancelled = false;
    async function read() {
      try {
        const data = await load();
        const rows = [];
        const day = istDay(new Date());
        for (const item of data) {
          try {
            const row = buildTimeline(item, day);
            if (row.events.length && !rows.some(r => r.id === row.id)) rows.push(row);
          } catch { /* Skip malformed records without exposing source contents. */ }
        }
        if (!cancelled) setState({ rows, partial: rows.length !== data.length });
      } catch {
        if (!cancelled) setState({ error: true });
      }
    }
    read();
    return () => { cancelled = true; };
  }, [attempt, load]);
  function select(id) {
    setActive(id);
    heading.current.focus();
  }
  const invalid = filters.from && filters.until && filters.from > filters.until;
  const results = invalid ? [] : search(state.rows || [], filters);
  const record = results.find(r => r.id === active);
  return <main className="pt-timeline">
    <h1 tabIndex={-1} ref={heading}>Tender changes and blackout periods</h1>
    <p>Historical public records for residents and bidders. A blackout is a restriction on specific communication or activity. This site cannot confirm live bid status, file a bid or decide eligibility.</p>
    <div role="status">
      {offline && 'Offline. The loaded index remains available. Reconnect to check sources or send reports.'}
      {state.loading && 'Loading tender records…'}
      {state.partial && 'Some records were unavailable or invalid.'}
    </div>
    {state.error && <div role="alert">Cannot load the index. <button onClick={() => {
      setState({ loading: true }); setAttempt(attempt + 1);
    }}>Retry</button></div>}
    {state.rows && (record ? <Detail record={record} offline={offline} back={() => select('')} /> : <>
      <Filters value={filters} change={setFilters} />
      {invalid && <p role="alert">The end date precedes the start date. Check the range.</p>}
      <p role="status">{results.length} tenders · {results.reduce((sum, r) => sum + r.hits.length, 0)} matching records</p>
      {!invalid && !results.length && <p>No matching records. Reset filters or check the authority portal.</p>}
      <p>All filters apply together. All search words must occur in the tender details or the same dated entry. Open a tender to see its complete history.</p>
      {results.map(r => <article key={r.id}>
        <h2>{r.title}</h2>
        <p>{r.office.name} · {r.office.locality} · {r.office.area}</p>
        <p>{r.reference} · {r.status} · Latest entry {r.latest}</p>
        <p>Matching versions · {r.events.filter(e => r.hits.includes(e.id)).map(e => 'v' + e.version).join(', ')}</p>
        <button onClick={() => select(r.id)}>Explore {r.reference}</button>
      </article>)}
      <Moderation />
    </>)}
  </main>;
}
