import { useState } from 'react';
import { decisions } from './catalog';
import { defaults, filterRecords, sides, types } from './model';

const reasons = { broken: 'Broken link', changed: 'Source changed', conflict: 'Conflicting instructions', appeal: 'Reconsider site review' };

function Correction({ row, review, admin, submit, reload }) {
  const [reason, setReason] = useState('broken');
  const [verified, setVerified] = useState(false);
  const [message, setMessage] = useState('');
  const busy = message === 'Saving…';
  async function act(action) {
    setMessage('Saving…');
    try {
      await submit(row, review.revision, action, action === 'publish' ? 'verified' : reason, admin);
      setMessage(action === 'submit' ? 'Report recorded for site review. No government filing.' : 'Review decision recorded.');
      setVerified(false);
    } catch { setMessage('Update unconfirmed. Check permissions and refresh before retrying.'); }
  }
  return <details>
    <summary>Report an issue or request reconsideration</summary>
    <p>Only the listing, version and reason go to site reviewers. Reports remain unverified. Contact the authority for an individual case.</p>
    <label>Review reason
      <select disabled={busy} value={reason} onChange={e => { setReason(e.target.value); setMessage(''); }}>
        {Object.entries(reasons).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    <button disabled={busy} onClick={() => act('submit')}>Send to site reviewers</button>
    {admin && <fieldset>
      <legend>Administrator review</legend>
      {review.publication === 'withheld' && <p>Reviewer preview · {row.source.text}</p>}
      <label><input type="checkbox" checked={verified} onChange={e => setVerified(e.target.checked)} />
        I checked the current version against the authority today</label>
      <button disabled={!verified || busy} onClick={() => act('publish')}>Verify listing</button>
      <button disabled={busy} onClick={() => act('withhold')}>Withhold guidance</button>
    </fieldset>}
    <div role="status">{message}</div>
    {message.startsWith('Update unconfirmed') && <button onClick={reload}>Refresh reviews</button>}
  </details>;
}

function Listing({ row, related, selected, onAdd, admin, data, onRelated }) {
  const review = data.reviews[row.id];
  const held = review?.publication === 'withheld';
  return <article>
    <small>{sides[row.side]} · {row.state} {row.locality && '· ' + row.locality} · {row.type}</small>
    <h3>{row.scheme}</h3>
    <strong>{decisions[row.status]}</strong>
    {row.alerts.length > 0 && <p className="wc-warning">{row.alerts.join(' · ')}</p>}
    {!held && <p>Source summary · {row.source.text}</p>}
    <p>{row.authority}<br />
      <a href={row.source.url} target="_blank" rel="noopener noreferrer">{row.source.title} ↗</a>
    </p>
    <p>Published {row.source.published || 'date unavailable'} · Last checked {row.checked} · v{row.version}</p>
    {row.versions.length > 1 && <details>
      <summary>Publication history</summary>
      <ol>{row.versions.map(v => <li key={v.version}>
        v{v.version} · {v.published || 'Date unavailable'} · {v.version === row.version ? 'Latest listed' : 'Earlier source'}<br />
        <a href={v.url} target="_blank" rel="noopener noreferrer">{v.title} ↗</a>
        {!held && <p>{v.text}</p>}
      </li>)}</ol>
    </details>}
    {related && <button className="wc-link" onClick={onRelated}>Related route · {related.scheme}</button>}
    <button disabled={selected} onClick={onAdd} aria-label={(selected ? 'Added to plan · ' : 'Add to plan · ') + row.scheme}>
      {selected ? 'Added to plan' : 'Add to plan'}
    </button>
    {review && (!data.status || data.status === 'partial') &&
      <Correction {...{ row, review, admin }} submit={data.submit} reload={data.reload} />}
  </article>;
}

const pageSize = 3;
export default function Directory({ rows, admin, data, items, add }) {
  const [filters, setFilters] = useState(defaults);
  const [page, setPage] = useState(1);
  const results = filterRecords(rows, filters);
  const pages = Math.max(1, Math.ceil(results.length / pageSize));
  const current = Math.min(page, pages);
  const visible = results.slice((current - 1) * pageSize, current * pageSize);
  function field(key) {
    return { value: filters[key], onChange: e => { setPage(1); setFilters({ ...filters, [key]: e.target.value }); } };
  }
  const choices = key => [...new Set(rows.map(r => r[key]).filter(Boolean))].sort().map(s => [s, s]);
  function select(label, key, options) {
    return <label>{label}<select {...field(key)}>
      <option value="">All</option>
      {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select></label>;
  }
  return <section aria-labelledby="wc-results">
    <h2 id="wc-results" tabIndex={-1}>2. Find a service</h2>
    <p>Central records and matching departure or arrival offices are shown. District entries apply only in the named locality. Search by scheme, abbreviation, office, place or wording. All filters apply together. A publication date filter excludes undated sources.</p>
    <div className="wc-grid">
      <label>Search services<input autoComplete="off" type="search" maxLength={90} {...field('query')} /></label>
      {select('Jurisdiction', 'side', Object.entries(sides))}
      {select('Locality', 'locality', choices('locality'))}
      {select('Authority', 'authority', choices('authority'))}
      {select('Record type', 'type', types.map(s => [s, s]))}
      {select('Continuity status', 'status', Object.entries(decisions))}
      <label>Published on or after<input type="date" {...field('since')} /></label>
      <label>Sort by<select {...field('sort')}>
        <option value="scheme">Scheme name</option><option value="checked">Most recently checked</option>
      </select></label>
    </div>
    <button onClick={() => { setPage(1); setFilters(defaults); }}>Reset filters</button>
    <p role="status">{results.length ? results.length + (results.length === 1 ? ' matching service' : ' matching services') + ' · Page ' + current + ' of ' + pages :
      'No matching services. Reset filters or confirm directly with the relevant office.'}</p>
    <div className="wc-cards">{visible.map(row => {
      const related = rows.find(r => r.id === row.related);
      return <Listing key={row.id} {...{ row, related, admin, data }} selected={items.some(item => item.id === row.id)}
        onAdd={() => add(row)} onRelated={() => {
          setFilters({ ...defaults, query: related.scheme });
          setPage(1);
          document.getElementById('wc-results').focus();
        }} />;
    })}</div>
    {pages > 1 && <nav aria-label="Result pages">
      <button disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</button>
      <button disabled={current === pages} onClick={() => setPage(current + 1)}>Next</button>
    </nav>}
  </section>;
}
