import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useOptionalAuth } from '../../context/AuthContext.jsx';
import { withCsrfHeaders } from '../../utils/csrf.js';
import { AUTHORITIES, JURISDICTIONS, KINDS, REVIEW_REASONS, filterRows, formatRupees, freshness, indexCatalog, officialSourceUrl } from './catalog.js';
import { advanceDraft, createDraft, exportSummary, isDisputed, OPTIONAL, REQUIRED, STAGES, STAGE_LABELS } from './workflow.js';
import './dashboard.css';

const ENDPOINT = '/api/road-blackspot-budget-review';
const REASONS = { 'broken-source': 'Source unavailable', 'conflicting-value': 'Figures appear to conflict',
  'wrong-jurisdiction': 'Jurisdiction may be wrong', 'outdated-record': 'Record may be outdated' };
const REVIEW_LABELS = { unreviewed: 'Not reviewed', pending: 'Correction awaiting review',
  'needs-clarification': 'Clarification requested', reviewed: 'Editorial review recorded', dismissed: 'Correction dismissed' };
const today = () => new Date().toISOString().slice(0, 10);

async function api(body, token, signal, historyId) {
  const res = await fetch(ENDPOINT + (historyId ? '?history=' + encodeURIComponent(historyId) : ''), { method: body ? 'POST' : 'GET', signal, cache: 'no-store', credentials: 'same-origin',
    headers: withCsrfHeaders({ ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: 'Bearer ' + token }) }),
    ...(body && { body: JSON.stringify(body) }) });
  if (!res.ok) throw Error(res.status === 409 ? 'Review changed. Refresh and retry.' : 'Review service unavailable or request rejected. Retry later.');
  return res.json();
}

function download(data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'blackspot-follow-up.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Preparation({ row, review }) {
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const [draft, setDraft] = useState(createDraft);
  const [date, setDate] = useState(today);
  const [message, setMessage] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const next = STAGES[STAGES.indexOf(draft.stage) + 1];
  function advance() {
    const result = advanceDraft(draft, next, date, today());
    if (result.error) { setMessage(result.error); return; }
    setDraft(result.draft); setConfirmed(false); setMessage('Preparation step recorded locally.');
  }
  function toggle(item) {
    setDraft(old => ({ ...old, checked: old.checked.includes(item) ? old.checked.filter(x => x !== item) : [...old.checked, item] }));
    setConfirmed(false);
  }
  return <section className="rbb-panel" aria-labelledby="rbb-prep">
    <h2 id="rbb-prep" ref={heading} tabIndex={-1}>Private preparation · {row.project.name}</h2>
    <p>These checks and dates stay in this page session. They are not an official application or proof of completed work. Do not enter personal or crash-victim details.</p>
    <fieldset><legend>Preparation checks</legend>
      {[...REQUIRED, ...OPTIONAL].map((item, i) => <label key={item} className="rbb-check">
        <input type="checkbox" checked={draft.checked.includes(item)}
          disabled={i < REQUIRED.length && STAGES.indexOf(draft.stage) >= STAGES.indexOf('checklist-ready')}
          onChange={() => toggle(item)} /> {item} {i < REQUIRED.length ? '(needed for this checklist)' : '(optional)'}
      </label>)}
    </fieldset>
    <p>Current preparation step <strong>{STAGE_LABELS[draft.stage]}</strong></p>
    {next && <div className="rbb-controls"><label>Preparation date<input type="date" value={date} max={today()} onChange={e => setDate(e.target.value)} /></label>
      <button type="button" onClick={advance}>Record {STAGE_LABELS[next]}</button></div>}
    <ol aria-label="Local preparation history">{draft.history.map(event => <li key={event.stage}>{event.date} · {STAGE_LABELS[event.stage]} (self-reported)</li>)}</ol>
    <label className="rbb-check"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /> I have reviewed this summary for sharing.</label>
    <div className="rbb-controls"><button type="button" disabled={!confirmed} onClick={() => {
      download(exportSummary(row, draft, review)); setMessage('Summary downloaded with source references.');
    }}>Download summary</button><button type="button" onClick={() => {
      setDraft(createDraft()); setConfirmed(false); setMessage('Local preparation cleared.');
    }}>Clear local preparation</button></div>
    <p role="status">{message}</p>
  </section>;
}

function RecordCard({ row, review, auth, onReview, onPrepare }) {
  const [reason, setReason] = useState(REVIEW_REASONS[0]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState(null);
  const disputed = isDisputed(row, review);
  const age = freshness(row.source.checked, today());
  const editor = auth?.user?.role === 'admin' && typeof auth.getSessionToken === 'function';
  async function loadHistory() {
    setMessage('');
    try {
      const token = await auth?.getSessionToken?.();
      if (!token) throw Error('Editor sign-in required.');
      const data = await api(null, token, undefined, row.id);
      if (!Array.isArray(data.events)) throw Error('Review history unavailable.');
      setHistory(data.events);
    } catch (error) { setMessage(error.message); }
  }
  async function submit(action) {
    if (!review || busy) return;
    setBusy(true); setMessage('');
    try {
      const token = action === 'report' ? null : await auth?.getSessionToken?.();
      if (action !== 'report' && !token) throw Error('Editor sign-in required.');
      const data = await api({ id: row.id, revision: review.revision, action, ...(action === 'report' && { reason }) }, token);
      if (!data.review) throw Error('Review response unavailable. Refresh and retry.');
      onReview(row.id, data.review); setHistory(null); setMessage('Editorial review status recorded. Official records remain unchanged.');
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }
  return <article className="rbb-panel" aria-labelledby={'rbb-' + row.id}>
    <h2 id={'rbb-' + row.id}>{row.project.name}</h2>
    <p>{JURISDICTIONS[row.jurisdiction]} · {row.project.locality} · {KINDS[row.kind]} · Version {row.version}{row.superseded && ' · Superseded'}</p>
    {disputed ? <p className="rbb-warning" role="status">Conflicting information. Figures withheld pending review.</p> : row.kind === 'outcome'
      ? row.counts.physicalPercent != null
        ? <p>Reported physical achievement <strong>{row.counts.physicalPercent}%</strong></p>
        : <p>Identified <strong>{row.counts.identified}</strong> · Long-term rectification reported <strong>{row.counts.longTermRectified}</strong></p>
      : <p>{KINDS[row.kind]} <strong>{formatRupees(row.rupees)}</strong></p>}
    <p>Record date {row.date || 'not published'}. {row.source.period && `Reporting period ${row.source.period}. `}
      {row.kind === 'estimate' && 'An estimate does not establish a sanction, payment or completed work.'}
      {row.kind === 'outcome' && (row.counts.physicalPercent != null ? 'Physical progress does not establish a change in road safety.' : 'National counts do not establish the outcome of any individual project.')}</p>
    <p>{row.kind === 'financial-progress' ? 'Reported financial progress is not independently verified expenditure.' : 'Other budget stages are listed separately when sourced.'}</p>
    <p><a href={officialSourceUrl(row.source)} target="_blank" rel="noopener noreferrer">{row.source.title} (official source, new tab)</a></p>
    <p>{AUTHORITIES[row.source.authority]} · {row.source.locator}<br />Published {row.source.published || 'date unavailable'} · Last checked {row.source.checked}</p>
    {age !== 'dated' && <p className="rbb-warning">{age === 'stale' ? 'Source review is overdue. Confirm with the authority.' : 'Verification date unavailable or invalid.'}</p>}
    <p>Editorial status {review ? REVIEW_LABELS[review.state] || 'Unknown' : 'Unavailable'}</p>
    <button type="button" onClick={onPrepare}>Prepare local follow-up</button>
    {review && <details><summary>Report a source concern</summary>
      <label>Concern category<select value={reason} onChange={e => setReason(e.target.value)}>{REVIEW_REASONS.map(r => <option key={r} value={r}>{REASONS[r]}</option>)}</select></label>
      <button type="button" disabled={busy} onClick={() => submit('report')}>Send for editorial review</button>
    </details>}
    {editor && review && ['pending', 'needs-clarification'].includes(review.state) && <div className="rbb-controls" aria-label="Editor decisions">
      {['needs-clarification', 'reviewed', 'dismissed'].filter(action => action !== review.state).map(action =>
        <button key={action} type="button" disabled={busy} onClick={() => submit(action)}>{REVIEW_LABELS[action]}</button>)}
    </div>}
    {editor && review && <details><summary>Editorial audit history</summary><button type="button" onClick={loadHistory}>Load review events</button>
      {history?.length === 0 && <p>No review events.</p>}
      <ol>{history?.map(event => <li key={event.revision}>Revision {event.revision} · {event.state} · {event.at}</li>)}</ol>
    </details>}
    <p role="status">{message}</p>
  </article>;
}

export default function Dashboard() {
  const auth = useOptionalAuth();
  const catalog = useMemo(() => indexCatalog(), []);
  const [filters, setFilters] = useState({ jurisdiction: '', locality: '', kind: '', query: '' });
  const [reviews, setReviews] = useState(null);
  const [state, setState] = useState('loading');
  const [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState('');
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false);
  useEffect(() => {
    const on = () => { setOnline(true); setState('loading'); setRetry(n => n + 1); };
    const off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  useEffect(() => {
    if (!online) return;
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), 8000);
    api(null, null, controller.signal).then(data => {
      if (!data.reviews || typeof data.reviews !== 'object') throw Error('Invalid response');
      if (active) { setReviews(data.reviews); setState('ready'); }
    }).catch(() => { if (active) { setReviews(null); setState('unavailable'); } }).finally(() => clearTimeout(timer));
    return () => { active = false; controller.abort(); clearTimeout(timer); };
  }, [retry, online]);
  const rows = filterRows(catalog.rows, filters);
  const selectedRow = catalog.rows.find(r => r.id === selected);
  function change(key, value) { setFilters(old => ({ ...old, [key]: value, ...(key === 'jurisdiction' && { locality: '' }) })); }
  function refresh() { setState('loading'); setRetry(n => n + 1); }
  return <main className="rbb-shell">
    <h1>Road blackspot budget and outcome monitor</h1>
    <p>Explore published road-safety estimates and outcome reports, then prepare questions for the responsible authority.</p>
    <aside className="rbb-note">These are historical published records. Check the issuing authority for later updates. Civic Help Setu cannot certify safety, confirm spending or submit an enquiry. For an immediate hazard, contact local emergency or road authorities.</aside>
    <section className="rbb-panel" aria-labelledby="rbb-find"><h2 id="rbb-find">Find published records</h2>
      <div className="rbb-controls"><label>Search<input value={filters.query} onChange={e => change('query', e.target.value)} /></label>
        <label>Jurisdiction<select value={filters.jurisdiction} onChange={e => change('jurisdiction', e.target.value)}>
          <option value="">All jurisdictions</option>{Object.entries(JURISDICTIONS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select></label><label>Locality or office<select value={filters.locality} onChange={e => change('locality', e.target.value)}>
          <option value="">All published localities</option>{[...new Set(catalog.rows.filter(r => !filters.jurisdiction || r.jurisdiction === filters.jurisdiction).map(r => r.project.locality))].sort().map(label => <option key={label}>{label}</option>)}
        </select></label><label>Record type<select value={filters.kind} onChange={e => change('kind', e.target.value)}>
          <option value="">All types</option>{Object.entries(KINDS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select></label><button type="button" onClick={() => setFilters({ jurisdiction: '', locality: '', kind: '', query: '' })}>Reset filters</button></div>
      <p role="status">{rows.length} matching records. Results match the selected jurisdiction and record type.</p>
    </section>
    <p role="status" className="rbb-note">{!online ? 'Offline. Published catalog remains available; review updates require a connection.' :
      state === 'loading' ? 'Loading editorial status…' : state === 'unavailable' ? 'Review service unavailable. Confirm sources directly or retry.' : 'Editorial status loaded.'}</p>
    {state === 'unavailable' && online && <button type="button" onClick={refresh}>Retry review service</button>}
    {state === 'ready' && online && <button type="button" onClick={refresh}>Refresh editorial status</button>}
    {catalog.issues.length > 0 && <p role="alert" className="rbb-warning">Some catalog records need review and may be unavailable.</p>}
    {rows.length === 0 && <p>No matching records. Reset filters or choose another jurisdiction.</p>}
    {rows.map(row => <RecordCard key={row.id} row={row} review={online ? reviews?.[row.id] : null} auth={auth}
      onReview={(id, review) => setReviews(old => ({ ...old, [id]: review }))} onPrepare={() => setSelected(row.id)} />)}
    {selectedRow && <Preparation key={selectedRow.id} row={selectedRow} review={reviews?.[selectedRow.id]} />}
    <p><Link to="/learn/road-safety-audit">Explore the road safety audit follow-up guide</Link></p>
  </main>;
}
