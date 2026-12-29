import { useCallback, useEffect, useState } from 'react';
import { INDIAN_STATES_AND_UTS } from '../../data/jurisdictions.js';
import { istDay } from '../../services/issue2356ScholarshipAlertService.js';
import { observationKinds } from './catalog.js';
import { publicObservationPayload, validPublicObservation } from './reportModel.js';

const empty = { state: '', district: '', block: '', segmentId: '', kind: 'seasonal-access', observedOn: '', consent: false };
const endpoint = '/api/rural-road-observations';

async function getReports(view, token) {
  const response = await fetch(endpoint + (view ? '?view=queue' : ''), {
    cache: 'no-store', headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) throw new Error(String(response.status));
  const body = await response.json();
  if (!Array.isArray(body?.reports)) throw new Error('invalid-response');
  return body.reports;
}

export default function PublicObservations({ auth }) {
  const admin = auth?.user?.isClerk && auth.user.role === 'admin' && auth.getSessionToken ? auth : null;
  const [reports, setReports] = useState([]);
  const [queue, setQueue] = useState([]);
  const [form, setForm] = useState(empty);
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');
  const [queueMessage, setQueueMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const today = istDay(new Date());

  const refresh = useCallback(async () => {
    try {
      const rows = await getReports(false);
      setReports(rows);
      if (admin) {
        const token = await admin.getSessionToken();
        if (!token) throw new Error('sign-in');
        setQueue(await getReports(true, token));
        setQueueMessage('Review queue loaded.');
      }
      setStatus('ready');
    } catch {
      setStatus('failed');
    }
  }, [admin]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const rows = await getReports(false);
        if (!active) return;
        setReports(rows);
        if (admin) {
          const token = await admin.getSessionToken();
          if (!token) throw new Error('sign-in');
          const pending = await getReports(true, token);
          if (!active) return;
          setQueue(pending);
          setQueueMessage('Review queue loaded.');
        }
        if (active) setStatus('ready');
      } catch {
        if (active) setStatus('failed');
      }
    };
    load();
    return () => { active = false; };
  }, [admin]);
  useEffect(() => {
    const offline = () => setStatus('offline');
    const online = () => { setStatus('loading'); refresh(); };
    window.addEventListener('offline', offline);
    window.addEventListener('online', online);
    return () => { window.removeEventListener('offline', offline); window.removeEventListener('online', online); };
  }, [refresh]);

  async function submit(event) {
    event.preventDefault();
    if (!validPublicObservation(form, today)) {
      setMessage('Check the public segment reference, broad location and observation date. Personal or contact details cannot be included.');
      return;
    }
    setBusy(true);
    setMessage('Sending for human review…');
    try {
      const response = await fetch(endpoint, { method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(publicObservationPayload(form)) });
      if (!response.ok) throw new Error(String(response.status));
      const result = await response.json();
      setForm(empty);
      setMessage(result.duplicate ? `A matching report already exists (${result.status}). This is not an official inspection or complaint.` :
        `Received for review (${result.status}). This is not an official inspection or complaint.`);
      await refresh();
    } catch {
      setMessage('The report was not confirmed. Check your connection and retry; the form does not claim it was received.');
    } finally { setBusy(false); }
  }

  async function decide(report, decision) {
    setQueueMessage('Saving review…');
    try {
      const token = await admin.getSessionToken();
      const response = await fetch(endpoint, { method: 'PATCH', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id: report.id, decision }) });
      if (!response.ok) throw new Error(String(response.status));
      setQueueMessage(`Observation ${decision}.`);
      await refresh();
    } catch { setQueueMessage('Review update was not confirmed. Refresh the queue before retrying.'); }
  }

  return <section aria-labelledby="rr-community">
    <h2 id="rr-community">Community observations</h2>
    <p>Official documents and community observations are separate. Public submissions below contain only a public segment reference, broad locality, category and date. They do not identify the reporter, describe a home, or include free text, photos or coordinates. A submission is labelled unverified and stays out of public results until an authorized reviewer approves it.</p>
    <form onSubmit={submit}>
      <h3>Submit an observation for review</h3>
      <div className="rr-grid">
        <label>State or union territory<select required value={form.state} onChange={e=>setForm({...form,state:e.target.value})}>
          <option value="">Choose jurisdiction</option>{INDIAN_STATES_AND_UTS.map(state=><option key={state}>{state}</option>)}
        </select></label>
        {['district','block','segmentId'].map(key=><label key={key}>
          {({ district:'District', block:'Broad block or locality', segmentId:'Published road or segment ID' })[key]}
          <input required maxLength={key==='segmentId'?80:100} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})} />
        </label>)}
        <label>Observation category<select value={form.kind} onChange={e=>setForm({...form,kind:e.target.value})}>
          {observationKinds.map(kind=><option key={kind}>{kind}</option>)}
        </select></label>
        <label>Date observed<input type="date" required max={today} value={form.observedOn}
          onChange={e=>setForm({...form,observedOn:e.target.value})} /></label>
      </div>
      <label><input type="checkbox" required checked={form.consent} onChange={e=>setForm({...form,consent:e.target.checked})} />
        I understand this user-submitted observation may be shown publicly if approved after review. It is not an official finding.</label>
      <p>Do not enter personal identifiers. The form rejects extra fields and phone/email-like values. No precise home location or attachment is requested.</p>
      <button disabled={busy}>Submit for review</button>
      <button type="button" className="rr-secondary" onClick={()=>setForm(empty)}>Clear form</button>
      <p role="status">{message}</p>
    </form>
    <div>
      <h3>Reviewed public observations</h3>
      <p role="status">{status==='loading'?'Loading approved observations…':status==='offline'?'Offline. Public observation service cannot refresh.':status==='failed'?'Observation service unavailable. Retry to check whether reports were received.':'Approved community reports only. These are not official inspections or safety ratings.'}</p>
      <button className="rr-secondary" onClick={()=>{setStatus('loading');refresh();}} disabled={status==='loading'}>Refresh observations</button>
      {reports.length ? <ul>{reports.map(report=><li key={report.id}>
        <strong>Community observation · approved after review</strong> · {report.state}, {report.district}, {report.block} · segment {report.segmentId} · {report.kind} · observed {report.observedOn}
        <br />Submitted {report.submittedAt} · reviewed {report.reviewedAt || 'date unavailable'}
      </li>)}</ul> : status==='ready' ? <p>No approved community observations are currently listed.</p> : null}
    </div>
    {admin && <div className="rr-review-queue"><h3>Administrator review queue</h3><p role="status">{queueMessage || `${queue.length} pending observations`}</p>
      {queue.length ? <ul>{queue.map(report=><li key={report.id}>
        <strong>Unverified community observation · pending review</strong> · {report.state}, {report.district}, {report.block} · segment {report.segmentId} · {report.kind} · observed {report.observedOn}
        <button onClick={()=>decide(report,'approved')}>Approve as community observation</button>
        <button className="rr-secondary" onClick={()=>decide(report,'rejected')}>Reject report</button>
      </li>)}</ul> : <p>No pending observations returned.</p>}
    </div>}
  </section>;
}
