import { useMemo, useState } from 'react';
import { catalog } from './catalog.js';
import publishedIndex from './publishedIndex.js';
import { DOCUMENT_TYPES } from './schema.js';
import { compareDocuments, documentState, evidenceBundle, searchDocuments } from './index.js';
import './disclosure.css';

const labels = {
  authorization: 'Authorization', inspection: 'Inspection', corrective_notice: 'Corrective notice',
  update_pending: 'Source change awaiting review', reviewed: 'Reviewed source', stale: 'Stale review', conflicting: 'Conflicting records',
  unavailable: 'Source unavailable or withdrawn', expired: 'Expired authorization',
  not_yet_effective: 'Not yet effective', period_incomplete: 'Period incomplete',
  within_published_period: 'Within published period', not_applicable: 'No authorization period',
};

function downloadBundle(bundle) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'hospital-biomedical-waste-evidence.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function HospitalBiomedicalWasteDisclosure({ documents = publishedIndex.documents, checks = publishedIndex.checks, conflicts = publishedIndex.conflicts, today = new Date().toISOString().slice(0, 10) }) {
  const [query, setQuery] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const [type, setType] = useState('');
  const [facility, setFacility] = useState('');
  const [left, setLeft] = useState('');
  const [right, setRight] = useState('');
  const [observations, setObservations] = useState([]);
  const visible = useMemo(() => searchDocuments(documents, catalog, { query, jurisdiction, type })
    .filter((d) => !facility || d.facilityId === facility)
    .sort((a, b) => (b.publishedOn ?? b.retrievedAt).localeCompare(a.publishedOn ?? a.retrievedAt)
      || b.version - a.version), [documents, query, jurisdiction, type, facility]);
  const first = documents.find((d) => d.id === left);
  const second = documents.find((d) => d.id === right);

  return (
    <main className="hospital-disclosure">
      <h1>Government Hospital Biomedical Waste Disclosure Index</h1>
      <p>Explore published records and their source history. This index does not certify compliance or determine legal rights.</p>
      <p>Dates describe the published document, and may not reflect subsequent decisions. Check the linked authority record.</p>
      <section aria-labelledby="filters-heading">
        <h2 id="filters-heading">Search records</h2>
        <div className="disclosure-filters">
          <label>Search <input value={query} onChange={(e) => setQuery(e.target.value)} /></label>
          <label>Jurisdiction <select value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)}>
            <option value="">All jurisdictions</option>
            {catalog.jurisdictions.map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}
          </select></label>
          <label>Facility <select value={facility} onChange={(e) => setFacility(e.target.value)}>
            <option value="">All facilities</option>
            {catalog.facilities.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select></label>
          <label>Document type <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>
            {DOCUMENT_TYPES.map((t) => <option key={t} value={t}>{labels[t]}</option>)}
          </select></label>
        </div>
        <p role="status">{visible.length} records found</p>
        <button type="button" disabled={!visible.length} onClick={() => downloadBundle(evidenceBundle(visible, catalog, checks, today, conflicts, documents))}>Export visible evidence bundle</button>
      </section>
      <section aria-labelledby="timeline-heading">
        <h2 id="timeline-heading">Document timeline</h2>
        <p>Sorted by publication date, or retrieval date when publication is unknown.</p>
        <div className="disclosure-table">
          <table>
            <caption>Published document metadata and source review</caption>
            <thead><tr><th scope="col">Facility and document</th><th scope="col">Authority</th><th scope="col">Dates</th><th scope="col">Index state</th></tr></thead>
            <tbody>{visible.map((d) => {
              const state = documentState(d, documents, checks, today, conflicts);
              return <tr key={d.id}>
                <th scope="row">
                  {catalog.facilities.find((f) => f.id === d.facilityId)?.name}<br />
                  <a href={d.sourceUrl + (d.sourcePage ? '#page=' + d.sourcePage : '')} target="_blank" rel="noreferrer">{d.title}</a>
                  <br />{labels[d.type]} · Index version {d.version}
                </th>
                <td>{catalog.authorities.find((a) => a.id === d.authorityId)?.name}<br />{d.reference}</td>
                <td>Published {d.publishedOn ?? 'unknown'}<br />
                  {d.type === 'authorization' && <>Period {d.effectiveFrom ?? 'unknown'} to {d.effectiveTo ?? 'unknown'}<br /></>}
                  Retrieved {d.retrievedAt.slice(0, 10)}<br />Last checked {state.lastChecked}<br />Reviewed {state.reviewedOn}
                </td>
                <td>{labels[state.sourceState]}<br />{labels[state.period]}{!state.latest && <><br />Superseded index version</>}</td>
              </tr>;
            })}</tbody>
          </table>
        </div>
      </section>
      <section aria-labelledby="compare-heading">
        <h2 id="compare-heading">Compare records</h2>
        {[['First record', left, setLeft], ['Second record', right, setRight]].map(([label, value, setter]) =>
          <label key={label}>{label} <select value={value} onChange={(e) => setter(e.target.value)}>
            <option value="">Select a record</option>
            {documents.map((d) => <option key={d.id} value={d.id}>{catalog.facilities.find((f) => f.id === d.facilityId)?.name} · {d.title} · v{d.version}</option>)}
          </select></label>)}
        {first && second && <div aria-live="polite">
          {compareDocuments(first, second).length ? <ul>{compareDocuments(first, second).map((diff) =>
            <li key={diff.field}>{diff.field} — {String(diff.left ?? 'unknown')} / {String(diff.right ?? 'unknown')}</li>)}</ul> : <p>No metadata differences.</p>}
        </div>}
      </section>
      <section aria-labelledby="observations-heading">
        <h2 id="observations-heading">Personal observations</h2>
        <p>Session-only reminders are separate from official records and exports. Do not enter personal information.</p>
        <button type="button" disabled={!visible.length} onClick={() => setObservations([...observations, { id: visible[0].id, kind: 'Review source link' }])}>Mark first visible record for review</button>
        <ul>{observations.map((item, i) => <li key={i}>{item.kind} · {item.id} <button type="button" onClick={() => setObservations(observations.filter((_, index) => index !== i))}>Remove</button></li>)}</ul>
      </section>
      <section aria-labelledby="review-heading">
        <h2 id="review-heading">Editorial review</h2>
        <p>Source changes, conflicts, sensitive material and legal ambiguity require human review before publication. A missing document does not establish noncompliance.</p>
      </section>
    </main>
  );
}
