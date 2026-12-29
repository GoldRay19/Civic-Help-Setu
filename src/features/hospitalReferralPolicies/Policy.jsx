import { useState } from 'react';
import { authorities, hospitals, topics } from './sources';

const reasons = {
  broken: 'Broken source link', conflict: 'Conflicting information',
  changed: 'Policy changed', appeal: 'Reconsider an earlier review',
};

function SourceReview({ row, data, admin }) {
  const [reason, setReason] = useState('broken');
  const [verified, setVerified] = useState(false);
  const [message, setMessage] = useState('');
  const busy = message === 'Saving…';
  async function act(action) {
    setMessage('Saving…');
    try {
      await data.submit(row, row.review.revision, action, action === 'publish' ? 'verified' : reason, admin);
      setMessage(action === 'submit' ? 'Flag recorded for site editors. No hospital complaint was filed.' : 'Editorial decision recorded.');
    } catch {
      setMessage('Update unconfirmed. Refresh reviews and check permissions before trying again.');
    } finally {
      setVerified(false);
    }
  }
  return <details>
    <summary>Report a source problem{admin ? ' or review this policy' : ''}</summary>
    <p>Send only a policy ID, version, revision and reason to Civic Help Setu. For patient complaints, use the hospital’s grievance channel.</p>
    <label>Reason
      <select value={reason} onChange={e => { setReason(e.target.value); setMessage(''); }} disabled={busy}>
        {Object.entries(reasons).map(([code, text]) => <option key={code} value={code}>{text}</option>)}
      </select>
    </label>
    <button disabled={busy} onClick={() => act('submit')}>Send flag to editors</button>
    {admin && <fieldset>
      <legend>Editorial review</legend>
      {!row.visible && <p>Review copy · {Object.values(row.source.sections).join(' ')}</p>}
      <label><input type="checkbox" checked={verified} onChange={e => setVerified(e.target.checked)} />
        I checked this version against the issuing authority today.</label>
      <button disabled={!verified || busy} onClick={() => act('publish')}>Verify policy</button>
      <button className="hrp-secondary" disabled={busy} onClick={() => act('withhold')}>Withhold policy</button>
    </fieldset>}
    <p role="status">{message}</p>
  </details>;
}

function Citation({ doc, checked }) {
  return <div className="hrp-source">
    {doc.availability === 'unavailable'
      ? <p>Source unavailable · {doc.title} · {doc.url}</p>
      : <a href={doc.url} target="_blank" rel="noopener noreferrer">{doc.title} ↗</a>}
    <small>{authorities[doc.authority].name} · Version {doc.version} · Last verified {checked}</small>
    <small>Published {doc.published || 'date unavailable'} · Effective {doc.effective || 'date unavailable'}
      {doc.expires && ' · Expires ' + doc.expires}</small>
  </div>;
}

export default function Policy({ row, data, admin, prepare }) {
  const { source, checked, alerts, pending, history } = row;
  const hospital = hospitals[source.hospital];
  return <article>
    <small>{row.state} · {hospital ? 'Hospital charter' : 'Programme standard'}</small>
    <h3>{hospital?.name || 'PM-JAY Bronze standard'}</h3>
    {!hospital && <p>Confirm whether this standard applies. Inclusion here makes no claim about either hospital’s certification.</p>}
    {alerts.length > 0 && <div className="hrp-alert">
      <strong>{alerts.join(' · ')}</strong>
      <p>{row.visible ? 'Archived summary only. Confirm the current procedure with the hospital.' :
        'Guidance paused. Check with the issuing authority.'}</p>
    </div>}
    {pending.length > 0 && <p>Unverified flags for review · {pending.map(code => reasons[code]).join(', ')}</p>}
    {Object.entries(source.sections).map(([topic, extract]) => <div key={topic}>
      <h4>{topics[topic]}</h4>
      {row.visible && <p>{extract}</p>}
    </div>)}
    <Citation doc={source} checked={checked} />
    {history.length > 1 && <details>
      <summary>Earlier versions</summary>
      {history.slice(0, -1).map(old => <div key={old.version}>
        <Citation doc={old} checked={old.checked} />
        {row.visible && <p>Historical summary · {Object.values(old.sections).join(' ')}</p>}
      </div>)}
    </details>}
    {hospital && <button onClick={() => prepare(source.hospital)}>Prepare for {hospital.name}</button>}
    {row.review && (!data.status || data.status === 'partial') &&
      <SourceReview row={row} data={data} admin={admin} />}
  </article>;
}
