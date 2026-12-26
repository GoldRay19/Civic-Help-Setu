import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { can } from '../../services/accessControl';
import { destinationReasons, flagDestination } from '../../services/portalChangeMonitorService';
import { buildHistory, probe, readDraft, tasks } from './model';
import './review.css';

const loadEvidence = async () => (await import('./evidence')).evidence;
const blank = () => ({ checks: tasks.map(() => false), reason: '' });

function Sources({ history, print = false }) {
  return <ol className="destination-history">{history.map(item => <li key={item.version}>
    <strong>v{item.version} · {item.issuer} · {item.jurisdiction}</strong>
    <p><a href={item.citation} target="_blank" rel="noreferrer">{item.title} (official source, new tab)</a></p>
    {print && <p>{item.citation}</p>}
    <p>Source date {item.effective} · Checked {item.checked}</p>
    <p>Listed destination · {item.destination}</p>
    <strong>{item.label}</strong>
    <p>Reviewer note · {item.note}</p>
  </li>)}</ol>;
}

export default function DestinationReview({ portal, online, refresh, load = loadEvidence }) {
  const printRef = useRef(null);
  const [phase, setPhase] = useState('idle');
  const [history, setHistory] = useState([]);
  const [data, setData] = useState(blank);
  const [message, setMessage] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const key = 'destination/v1/' + portal.sourceId + '/' + history.map(h => h.version + h.checked).join('/');
  const label = destinationReasons[data.reason] || 'No observation selected';
  const advice = 'Stop at certificate warnings or unexpected sign-in screens. Use the cited department directory to confirm the destination. A redirect alone cannot establish an ownership change.';

  async function open() {
    setPhase('loading');
    try {
      const rows = buildHistory(portal.sourceId, await load());
      setHistory(rows);
      setPhase(rows.length ? 'ready' : 'empty');
    } catch { setPhase('error'); }
  }

  async function check() {
    setBusy(true);
    setResult(null);
    try {
      const outcome = await probe(portal.sourceId);
      setResult(outcome);
      if (outcome.reason !== 'reachable') setData(old => ({ ...old, reason: outcome.reason }));
      setMessage('Check finished. Review the observation before adding it to the local queue.');
    } catch { setMessage('Check unavailable. Confirm your permissions and retry.'); }
    finally { setBusy(false); }
  }

  function act(action) {
    try {
      if (action === 'queue') {
        const added = flagDestination(portal.sourceId, data.reason);
        refresh();
        setMessage(added ? 'Flagged on this device only. No report sent.' : 'Already pending on this device.');
      } else if (action === 'save') {
        sessionStorage.setItem(key, JSON.stringify(data));
        setMessage('Draft saved in this tab.');
      } else if (action === 'restore') {
        const raw = sessionStorage.getItem(key);
        if (!raw) return setMessage('No saved draft for this source version.');
        setData(readDraft(raw));
        setMessage('Draft restored.');
      } else {
        sessionStorage.removeItem(key);
        setData(blank());
        setResult(null);
        setMessage('Draft cleared. Queued flags are separate.');
      }
    } catch { setMessage('Storage unavailable or invalid draft. You can still print.'); }
  }

  function print() {
    printRef.current.classList.add('selected-destination');
    try { window.print(); }
    finally { printRef.current.classList.remove('selected-destination'); }
  }

  return <article className="civic-card destination-review" lang="en">
    <h3>{portal.sourceOwner} · {portal.jurisdiction}</h3>
    <p>Original service address · {portal.url}</p>
    <div role="status">
      {phase === 'loading' && 'Loading official references…'}
      {phase === 'empty' && 'No references available.'}
      {phase === 'error' && 'Sources unavailable or invalid. Check your connection and retry.'}
    </div>
    {phase !== 'ready' ? <button disabled={phase === 'loading'} onClick={open}>
      {phase === 'idle' || phase === 'loading' ? 'Review destination' : 'Retry sources'} · {portal.jurisdiction}
    </button> : <>
      <p>{advice}</p>
      <Sources history={history} />
      {can('links.check') && <button disabled={!online || busy} onClick={check}>
        {busy ? 'Checking…' : 'Run health check'}
      </button>}
      {result && <p role="status">Browser observation · {result.at} · {result.code && 'HTTP ' + result.code + ' · '}
        {result.reason === 'reachable' ? 'Responded. Ownership remains unconfirmed.' : destinationReasons[result.reason]}
        {result.reason === 'unverified' && ' Browser restrictions or network problems can prevent verification.'}
      </p>}
      <fieldset disabled={busy}>
        <legend>My review · unverified</legend>
        <label>Observed issue
          <select autoFocus value={data.reason} onChange={e => {
            setData({ ...data, reason: e.target.value });
            setMessage('');
          }}>
            <option value="">Choose an observation</option>
            {Object.entries(destinationReasons).map(([id, title]) => <option key={id} value={id}>{title}</option>)}
          </select>
        </label>
        {tasks.map((task, i) => <label key={task}>
          <input type="checkbox" checked={data.checks[i]} onChange={e => {
            setData({ ...data, checks: data.checks.map((c, j) => j === i ? e.target.checked : c) });
            setMessage('');
          }} />{i >= 2 && 'Optional · '}{task}
        </label>)}
        <p role="status">{data.checks.slice(0, 2).filter(Boolean).length} of 2 essential checks complete</p>
        <p>Save stores only choices in this tab. Flagging keeps the latest 200 queue entries and 500 audit events, including the issue category, public source and date
          in this browser for local review. Others using this browser may see the queue. Nothing is submitted.</p>
        <div className="destination-actions">
          <button disabled={!data.reason || !data.checks[0] || !data.checks[1]} onClick={() => act('queue')}>Flag for local review</button>
          <button onClick={() => act('save')}>Save draft</button>
          <button onClick={() => act('restore')}>Restore draft</button>
          <button onClick={() => act('clear')}>Clear draft</button>
          <button onClick={print}>Print review</button>
        </div>
      </fieldset>
      <p role="status">{message}</p>
      {createPortal(<div ref={printRef} className="destination-print">
        <h2>Destination review · {portal.url}</h2>
        <Sources history={history} print />
        <p>{advice}</p>
        {result && <p>Browser observation · {result.at} · {result.reason} {result.code}</p>}
        <h3>My unverified observation · {label}</h3>
        {tasks.map((task, i) => <p key={task}>{data.checks[i] ? '[x]' : '[ ]'} {i >= 2 && 'Optional · '}{task}</p>)}
      </div>, document.body)}
    </>}
  </article>;
}
