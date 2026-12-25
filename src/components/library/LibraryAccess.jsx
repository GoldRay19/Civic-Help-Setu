import { useState } from 'react';
import { citations, confirmed, fields, matches, records, stale } from './accessRecords';
import './LibraryAccess.css';

const key = 'library-comparison-v1';

function resume() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || '[]');
    if (Array.isArray(saved)) return records.filter(item => saved.includes(item.id)).map(item => item.id);
  } catch {
    // Private browsing may block tab storage.
  }
  return [];
}

function Sources({ record, indices }) {
  return indices.map(index => {
    const source = record.sources[index];
    return <small key={source.url}>
      <a href={source.url} target="_blank" rel="noreferrer">{source.title}</a>
      {' · Checked '}{source.checked}{stale(source) && <strong> · Review due</strong>}
    </small>;
  });
}

function History({ record }) {
  const changes = confirmed(record);
  return changes.length ? changes.map(change =>
    <p key={change.date + change.field}>{change.date} · {fields[change.field]} · {change.summary}
      <Sources record={record} indices={[change.source]} />
    </p>) : 'No institution-confirmed changes recorded.';
}

export default function LibraryAccess({ onCorrect }) {
  const [saved, setSaved] = useState(resume);
  const [query, setQuery] = useState('');
  const [field, setField] = useState('');
  const [onlySaved, setOnlySaved] = useState(false);
  const [error, setError] = useState('');
  const selected = records.filter(item => saved.includes(item.id));
  const results = (onlySaved ? selected : records).filter(item => matches(item, query, field));

  function save(ids) {
    setSaved(ids);
    try {
      if (ids.length) sessionStorage.setItem(key, JSON.stringify(ids));
      else sessionStorage.removeItem(key);
      setError('');
    } catch {
      setError('Tab storage unavailable. Changes apply only on this page. Clear site data to remove any earlier list.');
    }
  }

  function download() {
    try {
      const url = URL.createObjectURL(new Blob([citations(selected)], { type: 'text/plain;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'library-sources.txt';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError('Download unavailable. Copy the official source links from the comparison.');
    }
  }

  return <details className="library-access">
    <summary>Compare library membership, accessibility and digital access</summary>
    <p>Selected institutions only. A missing entry means we could not verify the service. Reciprocal borrowing is unconfirmed across these libraries. Check each institution separately.</p>
    <div className="la-controls">
      <label>Search comparisons
        <input type="search" autoComplete="off" placeholder="Library, place or language" value={query} onChange={e => setQuery(e.target.value)} />
      </label>
      <label>Published information about
        <select value={field} onChange={e => setField(e.target.value)}>
          <option value="">All topics</option>
          {Object.entries(fields).map(([id, title]) => <option key={id} value={id}>{title}</option>)}
        </select>
      </label>
      <button type="button" className="btn btn-secondary" onClick={() => { setField(''); setQuery(''); setOnlySaved(false); }}>Reset comparison</button>
    </div>
    <p>Save stores only library IDs in this tab’s session. Clear the list on shared devices. Export includes all saved library names and citations, even when filtered. Downloaded files remain on your device.</p>
    <div className="la-controls">
      <label><input type="checkbox" checked={onlySaved} onChange={e => setOnlySaved(e.target.checked)} /> Saved only ({saved.length})</label>
      <button className="btn btn-secondary" type="button" disabled={!saved.length} onClick={download}>Export saved citations</button>
      <button className="btn btn-secondary" type="button" disabled={!saved.length} onClick={() => save([])}>Clear saved list</button>
    </div>
    {error && <p role="alert">{error}</p>}
    <p role="status">{results.length ? 'Matching libraries • ' + results.length + ' · Scroll across to compare.' : 'No matches. Reset the comparison or save a library first.'}</p>
    {!!results.length && <div tabIndex={0} className="la-scroll" role="region" aria-label="Library comparison">
      <table>
        <caption>Access terms by institution</caption>
        <thead><tr><th scope="col">Topic</th>{results.map(item =>
          <th key={item.id} scope="col">{item.name}<br />
            <button type="button" className="btn btn-secondary" aria-label={'Save ' + item.name} aria-pressed={saved.includes(item.id)}
              onClick={() => save(saved.includes(item.id) ? saved.filter(id => id !== item.id) : [...saved, item.id])}>
              {saved.includes(item.id) ? 'Saved' : 'Save'}
            </button>
          </th>)}</tr></thead>
        <tbody>
          {Object.entries(fields).map(([id, title]) => <tr key={id}>
            <th scope="row">{title}</th>
            {results.map(item => {
              const [value, ...indices] = item.facts[id] || ['Unverified'];
              return <td key={item.id}>{value}<Sources record={item} indices={indices} /></td>;
            })}
          </tr>)}
          <tr><th scope="row">Correction history</th>{results.map(item => <td key={item.id}>
            <History record={item} />
            <button className="btn btn-secondary" type="button" onClick={() => onCorrect(item)}
              aria-label={'Suggest correction for ' + item.name}>Suggest correction</button>
          </td>)}</tr>
        </tbody>
      </table>
    </div>}
  </details>;
}
