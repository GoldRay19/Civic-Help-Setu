import Review from '../../features/reliefCamps/Review';
import { useState } from 'react';
import { sites, needs, concerns, contacts } from './model';
import './access.css';

export default function ShelterReview({ getToken }) {
  const [items, setItems] = useState([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [site, setSite] = useState(Object.keys(sites)[0]);
  async function send(body, form) {
    setBusy(true);
    try {
      const token = await getToken();
      if (!token) throw Error();
      const res = await fetch('/api/shelter-access', {
        method: 'PATCH', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw Error();
      const result = await res.json();
      if (body.decision === 'list') {
        setItems(result.items);
        setMessage(result.items.length ? 'Showing up to 50 pending observations.' : 'Queue empty.');
      } else {
        if (!result.ok) throw Error();
        setItems(previous => previous.filter(row => row.id !== body.id));
        form?.reset();
        setMessage('Decision recorded.');
      }
    } catch {
      setMessage('Unable to confirm. Check access and reload the queue.');
    } finally { setBusy(false); }
  }
  function verify(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    send({ decision: 'verify', site, confirmed: fields.has('confirmed'), spaces: Number(fields.get('spaces')),
      features: Object.fromEntries(Object.keys(needs).map(key => [key, fields.get(key)])) }, event.currentTarget);
  }
  return <section className="shelter-access">
    <h2>Balasore shelter review</h2>
    <Review getToken={getToken} />
    <p role="status">{message}</p>
    <fieldset disabled={busy}>
      <legend>Private reports • unverified, including self-identified volunteers</legend>
      <button type="button" onClick={() => send({ decision: 'list' })}>Load pending reports</button>
      {items.map(row => <article key={row.id}>
        <p>{sites[row.site].name} · {row.origin} · {concerns[row.concern][0]} · {new Date(row.created).toISOString()}</p>
        <button type="button" onClick={() => send({ id: row.id, decision: 'hold' })}>Withdraw check pending verification</button>
        <button type="button" onClick={() => send({ id: row.id, decision: 'dismiss' })}>Dismiss report</button>
      </article>)}
      <h3>Independent authority check</h3>
      <a href={contacts} target="_blank" rel="noreferrer">OSDMA district contacts</a>
      <label>Site<select value={site} onChange={e => setSite(e.target.value)}>
        {Object.entries(sites).map(([id, item]) => <option key={id} value={id}>{item.name}</option>)}
      </select></label>
      <form key={site} onSubmit={verify} autoComplete="off">
        <label>Available places now<input name="spaces" type="number" required min="0" max="100000" /></label>
        {Object.entries(needs).map(([id, label]) => <label key={id}>{label[0]}
          <select name={id}><option value="unknown">Unknown</option><option value="yes">Yes</option><option value="no">No</option></select>
        </label>)}
        <label><input type="checkbox" required name="confirmed" /> I just confirmed these details with the district emergency authority. Unchecked facts remain unknown.</label>
        <button>Publish time-limited check</button>
      </form>
    </fieldset>
  </section>;
}
