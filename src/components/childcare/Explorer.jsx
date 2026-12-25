import { useEffect, useState } from 'react';
import StandardPageHeader from '../common/StandardPageHeader';
import { complaint, facilities, freshness, topics } from './catalog';
import './explorer.css';

function Feedback({ site }) {
  const [status, setStatus] = useState('');
  async function submit(event) {
    event.preventDefault();
    const topic = new FormData(event.currentTarget).get('topic');
    setStatus('Sending…');
    try {
      const response = await fetch('/api/childcare', {
        method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ site, topic }),
      });
      if (response.status !== 202 || !(await response.json()).received) throw Error();
      setStatus('Received for review. Duplicate requests are grouped.');
    } catch {
      setStatus('Receipt unconfirmed. Check your connection and try again.');
    }
  }
  return <details>
    <summary>Suggest a correction</summary>
    <p>Only the facility and topic go to moderators. They may publish the topic as community feedback. This does not report a child protection concern.</p>
    <form onSubmit={submit}>
      <label>Review topic<select required name="topic"><option value="">Select topic</option>
        {Object.entries(topics).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      <button className="btn btn-secondary" disabled={status === 'Sending…'}>Request review</button>
    </form>
    <p role="status">{status}</p>
  </details>;
}

const unknown = 'Unverified • ask the provider';
export default function Explorer() {
  const [area, select] = useState('');
  const [district, choose] = useState('');
  const [reports, setReports] = useState(null);
  const [failed, setFailed] = useState(false);
  const [inspected, filter] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/childcare', { credentials: 'omit', cache: 'no-store', signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw Error();
        const data = await response.json();
        if (!Array.isArray(data.items)) throw Error();
        setReports(data.items);
      }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);
  const local = facilities.filter(item => !area || item.state === area);
  const results = local.filter(item => (!district || item.district === district) && (!inspected || item.inspection));
  return <div className="container section childcare">
    <StandardPageHeader eyebrow="Family services" title="Childcare facilities and inspections"
      subtitle="Compare selected public records. Historical findings cannot establish present conditions, quality or available places." />
    <aside>
      <strong>Concern about a child’s rights?</strong> Use the <a href={complaint} target="_blank" rel="noreferrer">National Commission for Protection of Child Rights (NCPCR) complaint portal</a>.
      This opens an external government service. Keep personal details off this directory.
    </aside>
    <div className="cc-grid">
      <label>State<select value={area} onChange={e => { select(e.target.value); choose(''); }}>
        <option value="">All listed states</option>
        {[...new Set(facilities.map(item => item.state))].sort().map(state => <option key={state}>{state}</option>)}
      </select></label>
      <label>District<select value={district} onChange={e => choose(e.target.value)}>
        <option value="">All listed districts</option>
        {[...new Set(local.map(item => item.district))].sort().map(name => <option key={name}>{name}</option>)}
      </select></label>
      <label><input type="checkbox" checked={inspected} onChange={e => filter(e.target.checked)} /> Published inspection included</label>
      <button className="btn btn-secondary" onClick={() => { select(''); choose(''); filter(false); }}>Reset filters</button>
    </div>
    <p role="status">{results.length ? 'Facilities shown · ' + results.length : 'No matching listings in this collection. Try resetting filters.'}</p>
    <div className="cc-grid">{results.map(item => <article key={item.id}>
      <h2>{item.name}</h2>
      <p>{item.district} · {item.state}</p>
      <p>{item.scope}</p>
      <dl>
        <dt>Operating authority</dt><dd>{item.authority || unknown}</dd>
        <dt>Age range</dt><dd>{item.ages || unknown}</dd>
        <dt>Published capacity</dt><dd>{item.capacity == null ? unknown : item.capacity + ' places • vacancies unknown'}</dd>
        <dt>Accessibility</dt><dd>{item.accessibility || unknown}</dd>
      </dl>
      <h3>Official record</h3>
      <a href={item.source} target="_blank" rel="noreferrer">{item.publisher}</a>
      <p>Source checked {item.checked} · {freshness(item)}</p>
      {item.inspection ? <>
        <h3>Historical inspection · camp report {item.published}</h3>
        <p>{item.inspection.finding}</p><p>{item.inspection.action}</p>
      </> : <p>No inspection report verified here.</p>}
      <p>No separate compliance notice or current resolution verified here. Missing documents do not establish compliance or a breach.</p>
      <h3>User-submitted feedback</h3>
      <p>Moderated requests only. These are not inspection findings.</p>
      {failed ? <p>Feedback unavailable. Official sources remain listed.</p> : !reports ? <p>Loading feedback…</p> :
        reports.some(row => row.site === item.id) ? reports.filter(row => row.site === item.id).map(row =>
          <p key={row.topic}>{topics[row.topic]}</p>) : <p>No published requests.</p>}
      <Feedback site={item.id} />
    </article>)}</div>
  </div>;
}
