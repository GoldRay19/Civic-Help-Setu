import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { buildMonitor, draftKey, restoreChecks, tasks } from './deadlineModel';
import './deadlineMonitor.css';

const loadNotices = async () => (await import('./deadlineSources')).notices;
const button = 'tch-btn tch-btn--primary';

function History({ group, print = false }) {
  return <>
    <h3>{group.subject}</h3>
    <p>{group.authority} · {group.jurisdiction}</p>
    <p>Tender {group.versions[0].reference} · Enquiry dated {group.enquiry}</p>
    <p>Historical notices only. Times use the 24-hour clock as printed. The notices do not specify a time zone.</p>
    <ol className="deadline-history">
      {group.versions.map(v => <li key={v.version}>
        <h4>Corrigendum {v.version} · Issued {v.issued}</h4>
        <p>{v.change} · <strong>{[...v.flags].join(' · ') || 'verified historical notice'}</strong></p>
        <dl>
          <div><dt>Previous closing</dt><dd>{v.previous || 'Unknown'}</dd></div>
          <div><dt>Revised closing</dt><dd>{v.closing || 'Unknown'}</dd></div>
          <div><dt>Technical opening</dt><dd>{v.opening || 'Unknown'}</dd></div>
        </dl>
        <p>Reviewer note · {v.review}</p>
        <a href={v.url} target="_blank" rel="noreferrer">Official corrigendum {v.version} (PDF, new tab)</a>
        {print && <p>{v.url}</p>}
        <p>Source checked <time>{v.checked}</time></p>
      </li>)}
    </ol>
    <a href={group.directory} target="_blank" rel="noreferrer">Check the official tender directory (new tab)</a>
    {print && <p>{group.directory}</p>}
    <p>Confirm the latest deadline and any discrepancies with {group.authority} before acting.
      Only the procuring authority handles bids. Civic Help Setu does not submit anything.</p>
  </>;
}

function Checklist({ group }) {
  const [checks, setChecks] = useState([]);
  const [message, setMessage] = useState('');
  const key = draftKey(group);

  function draft(action) {
    try {
      if (action === 'save') {
        sessionStorage.setItem(key, JSON.stringify(checks));
        setMessage('Checklist saved in this tab.');
      } else if (action === 'restore') {
        const raw = sessionStorage.getItem(key);
        if (!raw) return setMessage('No saved checklist for this notice version.');
        setChecks(restoreChecks(raw));
        setMessage('Checklist restored.');
      } else {
        sessionStorage.removeItem(key);
        setChecks([]);
        setMessage('Checklist cleared.');
      }
    } catch { setMessage('Storage unavailable or draft invalid. You can still print your checks.'); }
  }

  function printReview() {
    document.body.classList.add('printing-deadlines');
    try { window.print(); }
    finally { document.body.classList.remove('printing-deadlines'); }
  }

  return <>
    <History group={group} />
    <fieldset>
      <legend>My review · unofficial</legend>
      <p>These steps are for your own review. The first three checks cover the essential records.</p>
      {tasks.map((task, i) => <label key={task}>
        <input type="checkbox" checked={checks.includes(i)} onChange={e => {
          setChecks(e.target.checked ? [...checks, i] : checks.filter(n => n !== i));
          setMessage('');
        }} />
        {i === 3 ? 'Optional · ' : ''}{task}
      </label>)}
      <p role="status">{checks.filter(i => i < 3).length} of 3 essential checks complete</p>
    </fieldset>
    <p>Save before switching tenders. Only checkmarks are stored in this tab when you choose Save.</p>
    <div className="deadline-actions">
      <button className={button} onClick={() => draft('save')}>Save checks</button>
      <button className="tch-btn" onClick={() => draft('restore')}>Restore checks</button>
      <button className="tch-btn" onClick={() => draft('clear')}>Clear checks</button>
      <button className="tch-btn" onClick={printReview}>Print deadline review</button>
    </div>
    <p role="status">{message}</p>
    {createPortal(<div className="deadline-print">
      <h2>Bid deadline review</h2>
      <History group={group} print />
      <h3>My checks · unofficial</h3>
      {tasks.map((task, i) => <p key={task}>{checks.includes(i) ? '[x]' : '[ ]'} {i === 3 && 'Optional · '}{task}</p>)}
    </div>, document.body)}
  </>;
}

export default function DeadlineMonitor({ load = loadNotices }) {
  const [state, setState] = useState('idle');
  const [groups, setGroups] = useState([]);
  const [selected, setSelected] = useState('');
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  async function open() {
    setState('loading');
    try {
      const result = buildMonitor(await load());
      setGroups(result);
      setState(result.length ? 'ready' : 'empty');
    } catch { setState('error'); }
  }
  const group = groups.find(g => g.key === selected);
  return <section className="tch-card deadline-monitor no-print" aria-labelledby="deadline-title" lang="en">
    <h2 id="deadline-title">Tender corrigendum and bid deadline monitor</h2>
    <p>A corrigendum changes a published notice. Compare the closing time for submitting a bid with the later time when officials open it. This archive is separate from the illustrative workspace below.</p>
    {offline && <p role="status">Offline. Loaded notices remain readable. Reconnect to check official files.</p>}
    <div role="status">
      {state === 'loading' && 'Loading amendments…'}
      {state === 'empty' && 'No amendments in the archive.'}
      {state === 'error' && 'Amendments unavailable or invalid. Check your connection and retry.'}
    </div>
    {state === 'ready' ? <label>Published tender
      <select autoFocus value={selected} onChange={e => setSelected(e.target.value)}>
        <option value="">Choose a tender</option>
        {groups.map(g => <option key={g.key} value={g.key}>{g.subject}</option>)}
      </select>
    </label> : <button disabled={state === 'loading'} className={button} onClick={open}>
      {['empty', 'error'].includes(state) ? 'Retry amendments' : 'Compare published deadlines'}
    </button>}
    {group && <Checklist key={group.key} group={group} />}
  </section>;
}
