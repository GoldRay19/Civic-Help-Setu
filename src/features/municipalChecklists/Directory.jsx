import { useEffect, useRef, useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { VERIFICATION_REMINDER } from '../../services/documentChecklistPrintService';
import { catalog } from './catalog';
import { loadReviews, sendCommand } from './client';
import { pageOf, reasons, safeLink, sourceStatus, today, usableRecords } from './model';
import './directory.css';

const defaults = { city: '', type: '', query: '', sort: 'title', reviewOnly: false };
const types = { new: 'New application', renewal: 'Renewal', copy: 'Extra copy' };
const records = usableRecords(catalog);

function useReviewer() {
  const auth = useOptionalAuth();
  return auth?.user?.isClerk && auth.user.role === 'admin' ? auth : null;
}

function Source({ record, review }) {
  const url = safeLink(record);
  const source = record.source;
  return (
    <div className="mcl-source">
      <strong>{sourceStatus(record, review, today())}</strong>
      <p>{record.authority} · {record.jurisdiction}, {record.state}</p>
      {url ? <a href={url} target="_blank" rel="noopener noreferrer">{source.title} ↗</a> : 'Official link unavailable'}
      <p>Last checked {review?.checked || source?.checked || 'unknown'} · Checklist v{record.version}</p>
      <p>Published {source?.published || 'date unknown'} · Effective {source?.effective || 'date unknown'} · Expires {source?.expires || 'date unknown'}</p>
    </div>
  );
}

function Correction({ record, review, onChange, reload, online }) {
  const admin = useReviewer();
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  async function submit(action) {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const next = await sendCommand(record, {
        id: record.id, version: record.version, revision: review.revision, action,
        reason: action === 'publish' ? 'verified' : reason,
      }, admin?.getSessionToken);
      onChange(next);
      setReason('');
      setConfirmed(false);
      setMessage(action === 'submit' ? 'Correction submitted for site review. No municipal application was sent.'
        : 'Review decision recorded.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="mcl-controls">
      <h3>Report a checklist issue</h3>
      <p>Only the listing, version and selected reason go to site reviewers. A report is an unverified observation.</p>
      <label>Correction reason
        <select value={reason} disabled={busy} onChange={e => {
          setReason(e.target.value); setError(''); setMessage('');
        }}>
          <option value="">Choose a reason</option>
          {Object.entries(reasons).map(([key, text]) => <option value={key} key={key}>{text}</option>)}
        </select>
      </label>
      {reason && <p>Draft correction · {reasons[reason]}</p>}
      <button disabled={busy || !review || !online} onClick={() => submit('submit')}>Submit correction</button>
      {admin && review && <fieldset>
        <legend>Administrator source review</legend>
        <p>Pending reasons · {review.pending.map(key => reasons[key]).join(', ') || 'None'}</p>
        <label><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />
          I checked every item against the linked authority source today.</label>
        <button disabled={!confirmed || busy || !online} onClick={() => submit('publish')}>Confirm and publish</button>
        <button disabled={!reason || busy || !online || review.publication === 'withheld'} onClick={() => submit('withhold')}>Withhold for selected reason</button>
      </fieldset>}
      <p role="status">{busy ? 'Saving…' : message}</p>
      {error && <p role="alert">{error} <button onClick={reload}>Refresh reviews</button></p>}
    </section>
  );
}

function Application({ record, review, checked, change, ...actions }) {
  const admin = useReviewer();
  const withheld = review?.publication === 'withheld';
  return (
    <article>
      <h2>{record.title}</h2>
      <Source record={record} review={review} />
      {withheld && <p>These instructions are under review. Confirm directly with the authority.</p>}
      {(!withheld || admin) && <>
        {withheld && <strong>Administrator preview • unpublished</strong>}
        <p>{record.note}</p>
        <p role="status">Private preparation · {checked.length} of {record.items.length} marked ready</p>
        <ul className="mcl-items">
          {record.items.map(item => (
            <li key={item.id}>
              <label>
                <input type="checkbox" checked={checked.includes(item.id)}
                  onChange={e => change(e.target.checked ? [...checked, item.id] : checked.filter(id => id !== item.id))} />
                {item.title}
              </label>
              <p>Format · {item.format}</p>
              <p>{item.expiry}</p>
            </li>
          ))}
        </ul>
        <p>{VERIFICATION_REMINDER}</p>
        <button className="mcl-controls" onClick={() => window.print()}>Print checklist</button>
        <button className="mcl-controls" onClick={() => change([])}>Clear check marks</button>
      </>}
      <Correction record={record} review={review} {...actions} />
    </article>
  );
}

export default function Directory() {
  const admin = useReviewer();
  const [filters, setFilters] = useState(defaults);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState('');
  const [progress, setProgress] = useState({});
  const [reviews, setReviews] = useState({});
  const [status, setStatus] = useState('Loading review status…');
  const [refresh, setRefresh] = useState(0);
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false);
  const heading = useRef(null);
  const reload = () => {
    setStatus('Loading review status…');
    setRefresh(n => n + 1);
  };
  useEffect(() => {
    const connect = () => { setOnline(true); reload(); };
    const disconnect = () => setOnline(false);
    window.addEventListener('online', connect);
    window.addEventListener('offline', disconnect);
    return () => {
      window.removeEventListener('online', connect);
      window.removeEventListener('offline', disconnect);
    };
  }, []);
  useEffect(() => {
    if (!online) return;
    const controller = new AbortController();
    loadReviews(records, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setReviews(result);
      setStatus(Object.keys(result).length !== records.length || records.length !== catalog.length
        ? 'Some review records are missing or invalid.' : '');
    }).catch(err => {
      if (!controller.signal.aborted) setStatus(err.message);
    });
    return () => controller.abort();
  }, [refresh, online]);

  const active = records.find(r => r.id === selected);
  const queue = admin && filters.reviewOnly
    ? records.filter(r => sourceStatus(r, reviews[r.id], today()) !== 'Official source checked')
    : records;
  const { current, pages, count, rows } = pageOf(queue, filters, page);
  const filter = patch => { setFilters({ ...filters, ...patch }); setPage(1); };
  function select(id) {
    setSelected(id);
    heading.current.focus();
  }
  const loading = status === 'Loading review status…';
  return (
    <main className="mcl-directory">
      <h1 tabIndex={-1} ref={heading}>Municipal document checklists</h1>
      <p>Prepare for a local application. Check marks stay in this page until you leave or reload. No uploads, document numbers or applications are accepted here.</p>
      <div role="status">
        {!online ? 'Offline. Use the loaded checklist as a reference and reconnect to check for updates.' : status}
        {online && status && !loading && <button onClick={reload}>Retry</button>}
      </div>
      {active ? <>
        <button className="mcl-controls" onClick={() => select('')}>Back to results</button>
        <Application key={active.id} record={active} review={reviews[active.id]}
          checked={progress[active.id] || []} change={ids => setProgress({ ...progress, [active.id]: ids })}
          online={online && !loading} reload={reload}
          onChange={review => setReviews(prev => ({ ...prev, [active.id]: review }))} />
      </> : <>
        <div className="mcl-filters">
          <label>Search service or document
            <input type="search" autoComplete="off" maxLength={80} value={filters.query}
              onChange={e => filter({ query: e.target.value })} />
          </label>
          <label>Municipality
            <select value={filters.city} onChange={e => filter({ city: e.target.value })}>
              <option value="">All municipalities</option>
              {[...new Set(records.map(r => r.jurisdiction))].sort().map(city => <option key={city}>{city}</option>)}
            </select>
          </label>
          <label>Application type
            <select value={filters.type} onChange={e => filter({ type: e.target.value })}>
              <option value="">All types</option>
              {Object.entries(types).map(([id, title]) => <option key={id} value={id}>{title}</option>)}
            </select>
          </label>
          <label>Sort by
            <select value={filters.sort} onChange={e => filter({ sort: e.target.value })}>
              <option value="title">Service name</option>
              <option value="city">Municipality</option>
            </select>
          </label>
        </div>
        {admin && <label><input type="checkbox" checked={filters.reviewOnly}
          onChange={e => filter({ reviewOnly: e.target.checked })} />Show only listings needing review</label>}
        <button onClick={() => filter(defaults)}>Reset filters</button>
        <p role="status">{count ? count + ' checklists · Page ' + current + ' of ' + pages :
          'No matching checklist. Reset the filters or check with your municipality.'}</p>
        <ul className="mcl-results">
          {rows.map(record => <li key={record.id}>
            <button onClick={() => select(record.id)}>{record.title}</button>
            <p>{record.jurisdiction} · {types[record.type]}</p>
            <strong>{sourceStatus(record, reviews[record.id], today())}</strong>
          </li>)}
        </ul>
        {pages > 1 && <nav aria-label="Checklist pages">
          <button disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</button>
          <button disabled={current === pages} onClick={() => setPage(current + 1)}>Next</button>
        </nav>}
      </>}
    </main>
  );
}
