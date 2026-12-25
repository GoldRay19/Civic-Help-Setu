import { useState } from 'react';
import { facilities, topics } from './catalog';

export default function ChildcareReview({ getToken }) {
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function review(decision, item) {
    setBusy(true);
    try {
      const token = await getToken();
      if (!token) throw Error();
      const response = await fetch('/api/childcare', decision === 'public' ? { cache: 'no-store' } : {
        method: 'PATCH', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, ...item }),
      });
      if (!response.ok) throw Error();
      const data = await response.json();
      if (!item) {
        setItems(data.items.map(row => ({ ...row, public: decision === 'public' })));
        setMessage(data.items.length ? 'Loaded ' + decision + ' feedback.' : 'No items.');
      } else {
        if (!data.ok) throw Error();
        setItems(rows => rows.filter(row => row !== item));
        setMessage('Decision saved.');
      }
    } catch {
      setMessage('Could not confirm. Check access and reload.');
    } finally { setBusy(false); }
  }
  return <fieldset disabled={busy}>
    <legend>Childcare corrections and feedback</legend>
    <p>Check the source independently. Publishing shows a user-submitted review request only. Correct official data separately after source verification.</p>
    <button type="button" onClick={() => review('list')}>Load pending</button>
    <button type="button" onClick={() => review('public')}>Load published</button>
    <p role="status">{message}</p>
    {items.map(row => {
      const facility = facilities.find(item => item.id === row.site);
      return <article key={row.site + row.topic}>
        <a href={facility.source} target="_blank" rel="noreferrer">{facility.name}</a> · {topics[row.topic]}
        {!row.public && <button type="button" onClick={() => review('published', row)}>Publish feedback</button>}
        <button type="button" onClick={() => review('dismissed', row)}>{row.public ? 'Withdraw' : 'Dismiss'}</button>
      </article>;
    })}
  </fieldset>;
}
