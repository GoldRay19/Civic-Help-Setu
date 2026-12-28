import { useState } from 'react';
import { authorities, sourceStatus } from '../catalog';

const reasons = { broken: 'Broken link', changed: 'Source changed', conflict: 'Conflicting source', appeal: 'Request reconsideration' };

function Review({ doc, data, admin }) {
  const [reason, setReason] = useState('broken');
  const [verified, setVerified] = useState(false);
  const [message, setMessage] = useState('');
  async function submit(action) {
    setMessage('Submitting…');
    try {
      await data.submit({ ...doc, state: 'India', jurisdiction: 'India', version: doc.version }, doc.review?.revision || 0,
        action, action === 'publish' ? 'verified' : reason, admin);
      setMessage(action === 'submit' ? 'Flag sent to site reviewers. No road report or complaint was filed.' : 'Editorial decision recorded.');
    } catch { setMessage('Update unconfirmed. Refresh review status before retrying.'); }
    setVerified(false);
  }
  return <details><summary>Report a source issue{admin ? ' or review' : ''}</summary>
    <p>Only this publication ID, version, revision and selected reason are sent to Civic Help Setu reviewers.</p>
    <label>Reason<select value={reason} onChange={e => { setReason(e.target.value); setMessage(''); }}>
      {Object.entries(reasons).map(([code, label]) => <option value={code} key={code}>{label}</option>)}
    </select></label>
    <button onClick={() => submit('submit')} disabled={message === 'Submitting…'}>Send source flag</button>
    {admin && <fieldset><legend>Editor review</legend>
      <label><input type="checkbox" checked={verified} onChange={e => setVerified(e.target.checked)} /> I checked this version on the issuing authority source today.</label>
      <button disabled={!verified || message === 'Submitting…'} onClick={() => submit('publish')}>Verify source</button>
      <button className="rr-secondary" disabled={message === 'Submitting…'} onClick={() => submit('withhold')}>Withhold source</button>
    </fieldset>}
    <p role="status">{message}</p>
  </details>;
}

export default function SourceCard({ doc, data, admin }) {
  const issuer = authorities[doc.authority];
  const status = doc.held ? 'unavailable' : doc.freshness.status;
  const history = doc.history || [doc];
  return <article className="rr-source">
    <small>{issuer.name} · India · {doc.kind}</small>
    <h3>{doc.title}</h3>
    <strong>{sourceStatus[status]}</strong>
    {(doc.pending?.length > 0 || doc.held) && <p className="rr-warning">Pending or withheld review · not an official finding</p>}
    {!doc.held && <p>{doc.summary}</p>}
    <p>Publication date: {doc.published || 'Unavailable'} · Effective period: {doc.effectiveFrom || 'Unavailable'} to {doc.effectiveTo || 'Unavailable'}</p>
    <p>Retrieved {doc.retrievedAt} · Last checked {doc.checked} · Version {doc.version} · SHA-256: {doc.checksum || 'Unavailable'}</p>
    {!doc.held && <p><a href={doc.url} target="_blank" rel="noopener noreferrer">{doc.title} ↗</a></p>}
    {history.length > 1 && <details><summary>Earlier document versions</summary><ol>{history.slice(0, -1).map(d =>
      <li key={d.version}>v{d.version} · {d.title} · <a href={d.url} target="_blank" rel="noopener noreferrer">Source ↗</a></li>)}</ol></details>}
    {doc.review && (!data.status || data.status === 'partial') && <Review doc={doc} data={data} admin={admin} />}
  </article>;
}
