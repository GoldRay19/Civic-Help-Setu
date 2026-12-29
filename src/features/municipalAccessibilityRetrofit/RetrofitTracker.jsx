import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadCatalog } from './catalog.js';
import {
  KINDS, STATES, OBSERVATIONS, compareVersions, createObservation, documentKey,
  documentStates, evidenceBundle, formatAmount, ingestCatalog, latestDocuments,
  searchWorks, workSummary,
} from './model.js';
import './tracker.css';

const initialFilters = { query: '', jurisdiction: '', status: '', kind: '', sort: 'title' };
const systemClock = () => new Date().toISOString();

function SourceRecord({ document: doc, imported, now }) {
  const authority = imported.catalog.authorities.find((a) => a.id === doc.authorityId);
  const jurisdiction = imported.catalog.jurisdictions.find((j) => j.id === doc.jurisdictionId);
  const states = documentStates(doc, imported, now);
  if (doc.review.flags.includes('privacy')) return <p>Record {documentKey(doc)} withheld for privacy review. No source content is displayed.</p>;
  return <>
    <p><strong>{KINDS[doc.kind]} · revision {doc.revision}</strong> — {states.map((s) => STATES[s]).join('; ')}</p>
    <p>{doc.summary}</p>
    <p><a href={doc.url} target="_blank" rel="noopener noreferrer">{doc.title} (official source, opens a new tab)</a></p>
    <p>{authority.name} · {jurisdiction.state} · {jurisdiction.locality}</p>
    <p>{doc.locator}</p>
    <p>Document site scope: {doc.facilityIds.map((id) => imported.catalog.facilities.find((f) => f.id === id).name).join('; ')}.</p>
    <dl className="retrofit-provenance">
      <div><dt>Published</dt><dd>{doc.publicationDate || 'Date not established'}</dd></div>
      <div><dt>Effective / reporting period</dt><dd>{doc.effectiveFrom || 'Not published'} to {doc.effectiveTo || 'Not published'}</dd></div>
      <div><dt>Retrieved</dt><dd>{doc.retrievedAt}</dd></div>
      <div><dt>Source checked</dt><dd>{doc.lastCheckedAt}</dd></div>
      <div><dt>Editorial review</dt><dd>{doc.review.at || 'Pending — no human approval recorded'}</dd></div>
      <div><dt>Review decision</dt><dd>{doc.review.state}: {doc.review.reason}</dd></div>
    </dl>
    {doc.parent && <p>Related evidence: {documentKey(doc.parent)}</p>}
  </>;
}

function WorkDetail({ work, imported, now }) {
  const summary = workSummary(work, imported, now);
  const docs = imported.catalog.documents.filter((d) => d.workId === work.id).sort((a, b) => (a.publicationDate || a.effectiveFrom || '').localeCompare(b.publicationDate || b.effectiveFrom || '') || a.id.localeCompare(b.id) || a.revision - b.revision);
  return <article className="retrofit-card" aria-labelledby={`work-${work.id}`}>
    <h2 id={`work-${work.id}`}>{work.title}</h2>
    <p>{work.scope}</p>
    <p>Sites: {imported.catalog.facilities.filter((f) => work.facilityIds.includes(f.id)).map((f) => f.name).join('; ')}.</p>
    <p><strong>{summary.stage}</strong>{summary.supporting && <> — source {documentKey(summary.supporting)}; reviewed {summary.supporting.review.at?.slice(0, 10)}.</>}</p>
    <p>Actual access changes: {summary.access ? `Authority assessment ${documentKey(summary.access)}; verify the source and its scope below.` : 'Not established by reviewed site evidence.'}</p>
    <p>Missing from this index: {summary.missing.map((kind) => KINDS[kind]).join(', ') || 'None of the tracked document categories'}.</p>
    <details>
      <summary>Source timeline and version history for {work.title}</summary>
      <p>Ordered by publication date, or reporting-period start when publication date is unknown. Reporting dates are not completion dates.</p>
      <ol className="retrofit-timeline">
        {docs.map((doc) => {
          const older = docs.filter((d) => d.id === doc.id && d.revision < doc.revision).sort((a, b) => b.revision - a.revision)[0];
          return <li key={documentKey(doc)}>
            <h3>{documentKey(doc)}</h3>
            <SourceRecord document={doc} imported={imported} now={now} />
            {older && !older.review.flags.includes('privacy') && !doc.review.flags.includes('privacy') && <details><summary>Compare revision {older.revision} with {doc.revision}</summary>
              <ul>{compareVersions(older, doc).map((change) => <li key={change.field}><strong>{change.field}</strong><div>Before: {JSON.stringify(change.before)}</div><div>After: {JSON.stringify(change.after)}</div></li>)}</ul>
            </details>}
          </li>;
        })}
      </ol>
    </details>
  </article>;
}

export default function RetrofitTracker({ loader = loadCatalog, clock = systemClock }) {
  const [request, setRequest] = useState(0);
  const [loadState, setLoadState] = useState({ state: 'loading', imported: null });
  const [filters, setFilters] = useState(initialFilters);
  const [selected, setSelected] = useState([]);
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false);
  const [observations, setObservations] = useState([]);
  const [workId, setWorkId] = useState('');
  const [category, setCategory] = useState('missing_document');
  const [message, setMessage] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [includeObservations, setIncludeObservations] = useState(false);
  const [now, setNow] = useState(() => clock());

  useEffect(() => {
    let active = true;
    Promise.resolve().then(loader).then((data) => {
      const imported = ingestCatalog(data, null, clock());
      if (active) setLoadState({ state: 'ready', imported });
    }).catch(() => { if (active) setLoadState({ state: 'error', imported: null }); });
    return () => { active = false; };
  }, [loader, request, clock]);
  useEffect(() => {
    const update = () => setOffline(navigator.onLine === false);
    const refresh = () => { setNow(clock()); setReviewed(false); };
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    window.addEventListener('focus', refresh);
    const timer = window.setInterval(refresh, 60000);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
      window.removeEventListener('focus', refresh);
      window.clearInterval(timer);
    };
  }, [clock]);

  const imported = loadState.imported;
  const results = useMemo(() => imported ? searchWorks(imported, filters, now) : [], [imported, filters, now]);
  const compared = selected.length ? results.filter((w) => selected.includes(w.id)) : results;
  const bundle = imported ? evidenceBundle(imported, compared.map((w) => w.id), includeObservations ? observations : [], now) : null;
  const edit = (name, value) => { setFilters((f) => ({ ...f, [name]: value })); setSelected([]); setReviewed(false); };
  const reset = () => { setFilters(initialFilters); setSelected([]); setReviewed(false); };

  const download = () => {
    if (!reviewed || !bundle || !compared.length) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url; link.download = 'municipal-accessibility-evidence.json';
    document.body.appendChild(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage('Evidence bundle downloaded to your device. Nothing was submitted to an authority.');
  };

  return <main className="retrofit-workspace">
    <Link to="/learn">Back to civic tools</Link>
    <h1>Municipal building accessibility retrofit tracker</h1>
    <p>Follow published budgets, tenders, work orders and completion evidence. This index does not certify accessibility, decide legal rights or submit official applications.</p>
    <p>Coverage: selected NDMC publications, not a complete municipal inventory. Budget estimates, approvals, expenditure and completion are different claims. A missing document does not establish that work was not done.</p>
    {offline && <p role="status">Offline: the bundled index remains available after loading. Official source links require a connection.</p>}
    {loadState.state === 'loading' && <p role="status">Loading published records…</p>}
    {loadState.state === 'error' && <div role="alert"><p>The source index could not be loaded or validated. No records are displayed.</p><button onClick={() => { setLoadState({ state: 'loading', imported: null }); setRequest((n) => n + 1); }}>Retry loading</button></div>}
    {imported && <>
      <section aria-labelledby="retrofit-search">
        <h2 id="retrofit-search">Find published works</h2>
        <div className="retrofit-filters">
          <label>Search sites, works and source text<input type="search" maxLength={150} value={filters.query} onChange={(e) => edit('query', e.target.value)} /></label>
          <label>Jurisdiction<select value={filters.jurisdiction} onChange={(e) => edit('jurisdiction', e.target.value)}><option value="">All indexed jurisdictions</option>{imported.catalog.jurisdictions.map((j) => <option key={j.id} value={j.id}>{j.state} · {j.locality}</option>)}</select></label>
          <label>Source state<select value={filters.status} onChange={(e) => edit('status', e.target.value)}><option value="">All source states</option>{Object.entries(STATES).filter(([key]) => key !== 'missing').map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label>Document category<select value={filters.kind} onChange={(e) => edit('kind', e.target.value)}><option value="">All document categories</option>{Object.entries(KINDS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label>Sort results<select value={filters.sort} onChange={(e) => edit('sort', e.target.value)}><option value="title">Title, A–Z</option><option value="latest">Latest publication / reporting period</option></select></label>
        </div>
        <button onClick={reset}>Reset filters</button>
        <p role="status">{results.length} matching works. All search words must match a site, work or source. Category and source-state filters must match the same document.</p>
        {!results.length && <p>No records match. Reset filters or check back after an editorial update.</p>}
      </section>

      {results.length > 0 && <section aria-labelledby="retrofit-compare">
        <h2 id="retrofit-compare">Compare evidence</h2>
        <fieldset className="retrofit-selection"><legend>Select works to compare or export; no selection includes all results</legend>{results.map((work) => <label key={work.id}><input type="checkbox" checked={selected.includes(work.id)} onChange={() => { setSelected((ids) => ids.includes(work.id) ? ids.filter((id) => id !== work.id) : [...ids, work.id]); setReviewed(false); }} />{work.title}</label>)}</fieldset>
        <p>Amounts retain their published basis and period. They are not added together, ranked or divided between sites.</p>
        <div className="retrofit-table" role="region" aria-label="Scrollable evidence comparison" tabIndex={0}>
          <table><caption>Published budget and completion claims, with source review dates</caption>
            <thead><tr><th scope="col">Work</th><th scope="col">Claim / period</th><th scope="col">Amount / basis</th><th scope="col">Source and review</th><th scope="col">Evidence state</th></tr></thead>
            <tbody>{compared.flatMap((work) => latestDocuments(imported.catalog, work.id).map((doc) => <tr key={documentKey(doc)}>
              <th scope="row">{work.title}</th>
              {doc.review.flags.includes('privacy') ? <td colSpan={4}>Withheld for privacy review: {documentKey(doc)}</td> : <>
                <td>{KINDS[doc.kind]}<br />{doc.effectiveFrom || doc.publicationDate || 'Date unknown'}{doc.effectiveTo && ` to ${doc.effectiveTo}`}</td>
                <td>{formatAmount(doc.budget)}</td>
                <td><a href={doc.url} target="_blank" rel="noopener noreferrer">{doc.title} (new tab)</a><br />{doc.locator}<br />Reviewed: {doc.review.at || 'Pending human review'}<br />Checked: {doc.lastCheckedAt.slice(0, 10)}</td>
                <td>{documentStates(doc, imported, now).map((s) => STATES[s]).join('; ')}</td>
              </>}
            </tr>))}</tbody>
          </table>
        </div>
      </section>}

      {results.map((work) => <WorkDetail key={work.id} work={work} imported={imported} now={now} />)}

      <section aria-labelledby="retrofit-corrections">
        <h2 id="retrofit-corrections">Resident observations and correction preparation</h2>
        <p>Observations stay in memory in this tab and disappear on reload or when cleared. No files, personal identifiers or free-text allegations are collected. Observations never change official work status.</p>
        <form onSubmit={(event) => {
          event.preventDefault();
          try {
            const observation = createObservation(workId, category, now.slice(0, 10), imported.catalog);
            setObservations((items) => items.some((o) => o.workId === workId && o.category === category && o.date === observation.date) ? items : [...items, observation]);
            setReviewed(false); setMessage('Unverified observation added to this tab. Review it before including it in an export.');
          } catch { setMessage('Choose a listed work and a correction category.'); }
        }}>
          <label>Work to clarify<select required value={workId} onChange={(e) => setWorkId(e.target.value)}><option value="">Choose a work</option>{imported.catalog.works.map((w) => <option key={w.id} value={w.id}>{w.title}</option>)}</select></label>
          <label>Correction category<select value={category} onChange={(e) => setCategory(e.target.value)}>{Object.entries(OBSERVATIONS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
          <button type="submit">Prepare observation</button>
        </form>
        <ul>{observations.map((o) => <li key={`${o.workId}-${o.category}-${o.date}`}>{imported.catalog.works.find((w) => w.id === o.workId).title}: {OBSERVATIONS[o.category]} ({o.date}). {o.status}.</li>)}</ul>
        <button disabled={!observations.length} onClick={() => { setObservations([]); setReviewed(false); setMessage('Observations cleared from this tab.'); }}>Clear observations</button>
        <p>For a public correction, identify the source and the disputed field, check its municipality and date, and ask the issuing authority for the supporting record. Use the linked official source to locate its current contact or reporting channel. This workspace does not send a complaint.</p>
      </section>

      <section aria-labelledby="retrofit-editorial">
        <h2 id="retrofit-editorial">Editorial review queue</h2>
        <p>Maintainers review the original source, jurisdiction, financial basis, conflicts, personal content and legal ambiguity through a repository pull request. Approval requires an identified reviewer, date and reason. Visitors cannot approve records here.</p>
        <ul>{latestDocuments(imported.catalog).filter((d) => documentStates(d, imported, now).some((s) => !['reviewed', 'historical', 'future'].includes(s))).map((doc) => <li key={documentKey(doc)}>{documentKey(doc)} — {documentStates(doc, imported, now).map((s) => STATES[s]).join('; ')}. {doc.review.flags.includes('privacy') ? 'Content withheld.' : doc.review.reason}</li>)}</ul>
        <p>Refresh interval: {Math.min(...imported.catalog.documents.map((d) => d.refreshDays), 90)} days or earlier after an official correction. This is an editorial interval, not a legal deadline.</p>
      </section>

      <section aria-labelledby="retrofit-export" className="retrofit-export">
        <h2 id="retrofit-export">Evidence bundle</h2>
        <p>Includes {compared.length} works, all their document revisions, citations, review dates, missing-evidence labels and conflict states. Review the preview before downloading or printing. Downloads remain on your device until you delete them.</p>
        <label><input type="checkbox" checked={includeObservations} onChange={(e) => { setIncludeObservations(e.target.checked); setReviewed(false); }} />Include unverified observations for the selected works</label>
        <button onClick={() => { setNow(clock()); setReviewed(false); }}>Refresh export date</button>
        <details><summary>Preview evidence bundle</summary><pre>{JSON.stringify(bundle, null, 2)}</pre></details>
        <label><input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} />I reviewed the selected records, dates and any observations for export</label>
        <div className="retrofit-actions"><button disabled={!reviewed || !compared.length} onClick={download}>Download evidence JSON</button><button disabled={!reviewed || !compared.length} onClick={() => window.print()}>Print evidence bundle</button></div>
        <div className="retrofit-print"><h2>Selected evidence bundle</h2><pre>{JSON.stringify(bundle, null, 2)}</pre></div>
      </section>
      <p role="status">{message}</p>
    </>}
  </main>;
}
