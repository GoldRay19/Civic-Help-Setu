import { useMemo, useState } from 'react';
import { explore, evidenceBundle, canCompare, reviewReasons } from './engine.js';
import './outcomes.css';

function saveBundle(content) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'training-centre-outcomes.txt';
  link.click();
  URL.revokeObjectURL(url);
}

export default function TrainingCentreOutcomes() {
  const [query, setQuery] = useState('');
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [locality, setLocality] = useState('');
  const [period, setPeriod] = useState('');
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState([]);
  const [observation, setObservation] = useState('');
  const [summary, setSummary] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [notice, setNotice] = useState('');
  const all = useMemo(() => explore(), []);
  const rows = useMemo(() => explore({ query, state, district, locality, period, status }), [query, state, district, locality, period, status]);
  const chosen = all.filter((r) => selected.includes(r.id));
  const options = (key) => [...new Set(all.map((r) => key === 'period' ? r.period : key === 'status' ? r.state : r.authority[key]))].sort();
  function reset() { setQuery(''); setState(''); setDistrict(''); setLocality(''); setPeriod(''); setStatus(''); }
  function toggle(id) {
    setSelected((old) => old.includes(id) ? old.filter((v) => v !== id) : [...old, id]);
    setSummary(''); setReviewed(false); setNotice('');
  }
  function prepare() {
    setSummary(evidenceBundle(chosen, observation)); setReviewed(false);
    setNotice('Review the editable bundle before downloading.');
  }
  return (
    <main className="outcome-explorer">
      <header>
        <p>Public training disclosures · Civic Help Setu</p>
        <h1>Public District Government Training Centre Outcome and Placement Disclosure Explorer</h1>
        <p>Read published course outcomes in context. These historical reports do not establish current placement prospects, eligibility or individual results.</p>
      </header>
      <section aria-labelledby="outcome-filters">
        <h2 id="outcome-filters">Find disclosures</h2>
        <div className="outcome-filters">
          <label>Search provider, course or record <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
          <label>State or UT <select value={state} onChange={(e) => { setState(e.target.value); setDistrict(''); setLocality(''); }}><option value="">All states</option>{options('state').map((v) => <option key={v}>{v}</option>)}</select></label>
          <label>District <select value={district} onChange={(e) => { setDistrict(e.target.value); setLocality(''); }}><option value="">All districts</option>{[...new Set(all.filter((r) => !state || r.authority.state === state).map((r) => r.authority.district).filter(Boolean))].sort().map((v) => <option key={v}>{v}</option>)}</select></label>
          <label>Locality <select value={locality} onChange={(e) => setLocality(e.target.value)}><option value="">All localities</option>{[...new Set(all.filter((r) => (!state || r.authority.state === state) && (!district || r.authority.district === district)).map((r) => r.authority.locality))].sort().map((v) => <option key={v}>{v}</option>)}</select></label>
          <label>Reporting period <select value={period} onChange={(e) => setPeriod(e.target.value)}><option value="">All periods</option>{options('period').map((v) => <option key={v}>{v}</option>)}</select></label>
          <label>Record status <select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{options('status').map((v) => <option key={v}>{v}</option>)}</select></label>
        </div>
        <button type="button" onClick={reset}>Reset filters</button>
        <p role="status" aria-label="Disclosure results">{rows.length} disclosures shown. Sorted by period, then provider and record ID.</p>
      </section>
      <section aria-labelledby="outcome-results">
        <h2 id="outcome-results">Published outcome timeline</h2>
        <p>Only the listed Delhi institutions are covered. Open the source to check the original table. Page update dates do not establish the reporting period.</p>
        {rows.length === 0 ? <p>No matching disclosures. Reset the filters or check the institution directly.</p> : (
          <div className="outcome-table-wrap"><table>
            <caption>Published figures and their source context</caption>
            <thead><tr><th scope="col">Provider and course</th><th scope="col">Period</th><th scope="col">Published outcome</th><th scope="col">Source and review</th><th scope="col">Compare</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.id}>
              <th scope="row">{r.authority.name}<br />{r.course}<br /><small>{r.authority.locality}, {r.authority.state}</small><br /><small>District {r.authority.district || 'not verified'}</small></th>
              <td>{r.period}</td>
              <td>Placement {r.reportedPercent == null ? 'not disclosed' : r.reportedPercent + '%'}<br />Placed {r.placed ?? 'not disclosed'}<br />Denominator {r.denominator ?? 'not disclosed'}<br />{r.denominatorLabel || 'Definition not stated'}<br />Admitted or enrolled {r.admitted ?? 'not disclosed'}<br />Completed {r.completed ?? 'not disclosed'}<p>{r.methodology}</p>{reviewReasons(r).length > 0 && <p>Review needed · {reviewReasons(r).join('; ')}</p>}</td>
              <td>{r.state === 'published' ? 'Published claim' : r.state}<br /><a href={r.document.url} target="_blank" rel="noopener noreferrer">{r.document.title} (official site)</a><br />Page updated {r.document.pageUpdated || 'not stated'}<br />Source checked {r.document.reviewedAt}<br />Retrieved {r.document.retrievedAt}<br />Disclosure v{r.version} · document v{r.document.version}</td>
              <td><label><input type="checkbox" checked={selected.includes(r.id)} onChange={() => toggle(r.id)} /> <span>Select <span className="outcome-sr">{r.authority.name} {r.course} {r.period}</span></span></label></td>
            </tr>)}</tbody>
          </table></div>
        )}
      </section>
      <section aria-labelledby="outcome-review">
        <h2 id="outcome-review">Editorial review queue</h2>
        <p>These items need source clarification. Maintainers review changes through the repository’s documented editorial process.</p>
        <ul>{all.filter((r) => reviewReasons(r).length).map((r) => <li key={r.id}>
          {r.authority.name} · {r.course} · {r.period} — {reviewReasons(r).join('; ')} · <a href={r.document.url} target="_blank" rel="noopener noreferrer">Official source</a>
        </li>)}</ul>
      </section>
      <section aria-labelledby="outcome-compare">
        <h2 id="outcome-compare">Compare selected disclosures</h2>
        {chosen.length === 0 ? <p>Select records in the timeline to compare their definitions.</p> : <>
          <ul>{chosen.map((r) => <li key={r.id}>{r.authority.name} · {r.course} · {r.period} · {r.reportedPercent ?? 'Unavailable'}{r.reportedPercent == null ? '' : '%'}</li>)}</ul>
          {chosen.length === 2 && canCompare(chosen[0], chosen[1])
            ? <p>These records share a course, period and denominator label. Review the methodology before comparing.</p>
            : <p>Direct comparison is unavailable. Check the course, period, denominator and definitions. No ranking is generated.</p>}
        </>}
        <label className="outcome-note">Private observation (unverified)
          <select value={observation} onChange={(e) => { setObservation(e.target.value); setSummary(''); setReviewed(false); }}>
            <option value="">None</option><option>Request denominator clarification</option><option>Request completion definition</option><option>Request updated reporting period</option>
          </select>
        </label>
        <p>Observations stay separate from published records and are kept only in this page session. For corrections, contact the institution through its official site.</p>
        <button type="button" disabled={!chosen.length} onClick={prepare}>Prepare evidence bundle</button>
        {summary && <div>
          <label className="outcome-note">Editable evidence bundle<textarea rows="12" value={summary} onChange={(e) => { setSummary(e.target.value); setReviewed(false); }} /></label>
          <label><input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} /> I reviewed this bundle for private information.</label>
          <button type="button" disabled={!reviewed} onClick={() => { saveBundle(summary); setNotice('Evidence bundle downloaded.'); }}>Download reviewed bundle</button>
        </div>}
        <p role="status">{notice}</p>
      </section>
    </main>
  );
}
