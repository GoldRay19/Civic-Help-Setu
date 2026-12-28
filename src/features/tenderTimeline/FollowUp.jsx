import { useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { identify, issues } from './review';
import { looksLikePdf, requestReview, restore, tasks } from './followUp.js';

function Checklist({ record }) {
  const [done, setDone] = useState(tasks.map(() => false));
  const [reminder, setReminder] = useState('');
  const [message, setMessage] = useState('');
  const key = 'chs.timeline.v1.' + record.id + '.' + record.events.map(e => e.version).join('-');

  function draft(action) {
    try {
      if (action === 'Save') {
        sessionStorage.setItem(key, JSON.stringify({ schema: 1, done, reminder }));
        setMessage('Saved in this tab.');
      } else if (action === 'Restore') {
        const raw = sessionStorage.getItem(key);
        if (!raw) return setMessage('No saved plan for these versions.');
        const value = restore(raw);
        setDone(value.done);
        setReminder(value.reminder);
        setMessage('Plan restored.');
      } else {
        sessionStorage.removeItem(key);
        setDone(tasks.map(() => false));
        setReminder('');
        setMessage('Plan cleared.');
      }
    } catch {
      setMessage('Plan unavailable. Check browser storage or clear the draft.');
    }
  }

  return <section>
    <h3>Private follow-up</h3>
    <p>Only Save puts check marks and your reminder in this browser tab. Clear them on a shared device. No notifications are sent.</p>
    {tasks.map((task, i) => <label key={task}>
      <input type="checkbox" checked={done[i]} onChange={() => setDone(done.map((v, n) => n === i ? !v : v))} /> {task}
    </label>)}
    <p role="status">{done.every(Boolean) ? 'Review checklist complete. No official action taken.' :
      done.filter(Boolean).length + ' of ' + tasks.length + ' checked'}</p>
    <label>My reminder date (optional)
      <input type="date" value={reminder} onChange={e => setReminder(e.target.value)} />
    </label>
    {['Save', 'Restore', 'Clear'].map(action => <button key={action} onClick={() => draft(action)}>{action}</button>)}
    <p role="status">{message}</p>
  </section>;
}

export function Moderation() {
  const auth = useOptionalAuth();
  const [rows, setRows] = useState(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  if (!auth?.user?.isClerk || auth.user.role !== 'admin') return null;
  async function review(command) {
    setBusy(true);
    try {
      const token = await auth.getSessionToken();
      if (!token) throw new Error();
      if (command) await requestReview(command, token);
      setRows((await requestReview(null, token)).items);
      setStatus(command ? 'Decision logged. Source edits require a separate reviewed revision.' : 'Queue refreshed.');
    } catch {
      setStatus('Refresh the queue to check the decision. Check your access or connection.');
    } finally {
      setBusy(false);
    }
  }
  return <section>
    <h2>Site moderation</h2>
    <button disabled={busy} onClick={() => review(null)}>Refresh review queue</button>
    <p role="status">{busy ? 'Checking…' : status}</p>
    {rows?.length === 0 && <p>No pending reports for your area.</p>}
    {rows?.map(row => {
      const item = identify(row);
      return <article key={item.id}>
        <a href={item.url} target="_blank" rel="noreferrer">{item.title}</a>
        <p>Unverified · {issues[row.reason]}</p>
        <button disabled={busy} onClick={() => review({ ...row, action: 'correct' })}>Refer for source correction</button>
        <button disabled={busy} onClick={() => review({ ...row, action: 'dismiss' })}>Dismiss after review</button>
      </article>;
    })}
  </section>;
}

export default function FollowUp({ record, offline }) {
  const [event, setEvent] = useState(record.events[0].id);
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [fileMessage, setFileMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function report() {
    if (!reason) return setMessage('Choose a reason first.');
    setBusy(true);
    try {
      await requestReview({ tender: record.id, event, reason, action: 'report' });
      setMessage('Report received for site review. No government complaint filed.');
      setReason('');
    } catch {
      setMessage('Receipt unconfirmed. Check your connection and retry the same report.');
    } finally {
      setBusy(false);
    }
  }
  return <>
    <Checklist record={record} />
    <section>
      <h3>Flag a record for site review</h3>
      <p>Unverified reports stay out of public records. Only the tender, notice and reason codes are sent. Do not provide bids, private documents or personal details.</p>
      <label>Optional local check of a public PDF (up to 5 MiB, never uploaded or saved)
        <input type="file" accept="application/pdf" onChange={async e => {
          const file = e.target.files?.[0];
          e.target.value = '';
          setFileMessage(await looksLikePdf(file) ? 'PDF markers found. Contents and authenticity are unverified.' :
            'Unsupported or unreadable PDF. No file retained.');
        }} />
      </label>
      <p role="status">{fileMessage}</p>
      <label>Notice to review
        <select value={event} disabled={busy} onChange={e => { setEvent(e.target.value); setMessage(''); }}>
          {record.events.map(r => <option key={r.id} value={r.id}>{r.title}</option>)}
        </select>
      </label>
      <label>Reason
        <select value={reason} disabled={busy} onChange={e => { setReason(e.target.value); setMessage(''); }}>
          <option value="">Choose a reason</option>
          {Object.entries(issues).map(([id, title]) => <option key={id} value={id}>{title}</option>)}
        </select>
      </label>
      <button disabled={busy || offline} onClick={report}>Send to site reviewers</button>
      <p role="status">{busy ? 'Sending…' : message}</p>
    </section>
  </>;
}
