import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { can } from '../../services/accessControl';
import { destinationReasons, flagDestination } from '../../services/portalChangeMonitorService';
import { buildHistory, guideChanges, probe, readDraft, tasks } from './model';
import './review.css';

const loadEvidence = async () => (await import('./evidence')).evidence;
const blank = () => ({ checks: tasks.map(() => false), reason: '' });

const offices = {
  central: 'For a central grievance, confirm the responsible ministry or department. DARPG manages CPGRAMS, but the department handling your service may differ.',
  state: 'Confirm the state or union territory department responsible for this service. Delhi references cover Delhi only.',
  district: 'Check the district and subdivision for the service location in the relevant revenue directory. Confirm the receiving office before travelling.',
  local: 'Confirm whether the municipality, ward office or panchayat covers the location. Ask that body for its service directory and grievance contact.',
  unsure: 'Start with the department named on your public service notice. Ask which office covers the service location before sharing documents.',
};

const stages = {
  prepare: 'Check the current form, required proofs, fees and deadline with that office. Keep copies privately and bring originals only if requested.',
  pending: 'An acknowledgement confirms receipt only. Keep the reference private and use the confirmed official tracker for updates.',
  correction: 'Compare the correction notice with the current checklist. Confirm the deadline and resubmission channel directly with the issuing office.',
  delay: 'Ask the responsible office for a written update, its grievance contact and any review deadline. A local source flag does not file a grievance.',
};

function Guide({ history, online }) {
  const [level, setLevel] = useState('');
  const [stage, setStage] = useState('');
  const changes = guideChanges(history);
  const delhi = history[0].id === 'portal-edistrict-delhi';
  const mismatch = delhi ? level === 'central' || level === 'local' : level !== 'central';
  return <fieldset>
    <legend>Check the guide before you continue</legend>
    <p>Information only. Civic Help Setu cannot file or approve requests, decide legal rights, dispatch emergency help or guarantee outcomes.</p>
    {!online && <p role="status">Offline · Only saved references are available. Reconnect to check official pages.</p>}
    {changes.length ? <>
      <strong>Source differences for human review</strong>
      <ul>{changes.map(change => <li key={change}>{change}</li>)}</ul>
      <p>Different listings do not establish a transfer. Confirm the address with the department before signing in.</p>
    </> : <p>{history.length === 1 ? 'One snapshot only. Changes cannot be determined.' : 'No listed differences between snapshots.'}</p>}
    {history.some(row => row.label !== 'verified source snapshot') &&
      <p>Some evidence needs review. Confirm affected instructions before using the guide.</p>}
    <label>Which office handles your service?
      <select autoFocus value={level} onChange={event => {
        setLevel(event.target.value);
        setStage('');
      }}>
        <option value="">Choose a jurisdiction</option>
        <option value="central">Central government</option>
        <option value="state">State or union territory</option>
        <option value="district">District or subdivision</option>
        <option value="local">Local body</option>
        <option value="unsure">I am unsure</option>
      </select>
    </label>
    <div role="status">
      {level && <p>{offices[level]}</p>}
      {level && mismatch && <p>This listing does not confirm the route for your office. Verify the correct directory first.</p>}
    </div>
    {level && level !== 'unsure' && <div>
      <label>What stage are you at?
        <select value={stage} onChange={event => setStage(event.target.value)}>
          <option value="">Choose a stage</option>
          <option value="prepare">Preparing documents</option>
          <option value="pending">Submitted or pending</option>
          <option value="correction">Correction requested</option>
          <option value="delay">Delayed or disputed</option>
        </select>
      </label>
      <p role="status">{stages[stage]}</p>
    </div>}
    <p>For guide corrections, flag an observation below for local review or report the public URL, version and discrepancy to the project maintainers. Never include IDs, receipts or scans.</p>
  </fieldset>;
}

function Sources({ history, online = true }) {
  return <ol className="destination-history">{history.map(item => <li key={item.version}>
    <strong>v{item.version} · {item.issuer} · {item.jurisdiction}</strong>
    <p>{online && item.status !== 'unavailable' ? <a href={item.citation} target="_blank" rel="noreferrer">{item.title} (official source, new tab)</a> : item.title}</p>
    <p>{item.citation}</p>
    <p>Source date {item.effective} · Last verified {item.checked}</p>
    <p>Listed destination · {item.destination}</p>
    <p>Rule version · {item.ruleVersion || 'Not recorded'}</p>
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
      <Guide history={history} online={online} />
      <Sources history={history} online={online} />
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
          <select value={data.reason} onChange={e => {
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
        <Sources history={history} online={online} />
        <p>{advice}</p>
        {result && <p>Browser observation · {result.at} · {result.reason} {result.code}</p>}
        <h3>My unverified observation · {label}</h3>
        {tasks.map((task, i) => <p key={task}>{data.checks[i] ? '[x]' : '[ ]'} {i >= 2 && 'Optional · '}{task}</p>)}
      </div>, document.body)}
    </>}
  </article>;
}
