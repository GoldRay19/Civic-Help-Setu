import { useState } from 'react';
import {
  addRecord, differences, hashDocument, kinds, previousVersion, seed, sourceBundle, validateRecord,
} from './trace';
import {
  kinds as curatedKinds, labels, records as curatedRecords, sources as curatedSources, timeline,
} from './records';
import './contractTrace.css';
import './trace.css';

const fields = { amount: 'Amount (INR crore)', date: 'Event date', scope: 'Scope', contractor: 'Contractor' };
const curatedEvents = timeline(curatedRecords);
const curatedMissing = curatedKinds.filter(kind => !curatedEvents.some(event => event.kind === kind));
const curatedPublisher = 'Ministry of Road Transport and Highways via PIB';
const curatedCaution = 'These are dated ministry summaries. Missing records and differences do not establish misconduct or an approved variation.';

function download(bundle, filename) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ContractTrace() {
  const [records, setRecords] = useState(seed);
  const [reviews, setReviews] = useState([]);
  const [project, setProject] = useState(seed[0].project);
  const [manifest, setManifest] = useState(null);
  const [documentFile, setDocumentFile] = useState(null);
  const [message, setMessage] = useState('');
  const [curatedReviews, setCuratedReviews] = useState({});
  const [curatedError, setCuratedError] = useState(false);
  const projects = [...new Set(records.map(record => record.project))];
  const selected = records.filter(record => record.project === project).sort((a, b) => a.date.localeCompare(b.date));

  async function ingest(event) {
    event.preventDefault();
    setMessage('');
    try {
      if (!manifest || !documentFile || manifest.size > 65536 || documentFile.size > 20 * 1024 * 1024) {
        throw new Error('Choose a JSON manifest up to 64 KB and a document up to 20 MB.');
      }
      const raw = JSON.parse(await manifest.text());
      const record = validateRecord(raw);
      if (!record) throw new Error('Invalid manifest. Check the required fields and official URL.');
      if (await hashDocument(documentFile) !== record.source.sha256) throw new Error('Document hash does not match the manifest.');
      const next = addRecord(records, record);
      setRecords(next);
      setProject(record.project);
      setMessage('Record added locally for human review. Source origin and relationship remain unverified.');
      setManifest(null);
      setDocumentFile(null);
      event.target.reset();
    } catch (error) {
      setMessage(error instanceof SyntaxError ? 'Invalid JSON manifest.' : error.message || 'Import failed.');
    }
  }

  function review(recordId, decision) {
    setReviews(old => [...old, { recordId, decision, reviewedAt: new Date().toISOString(), origin: 'local reviewer' }]);
    setMessage('Local review decision recorded.');
  }

  function downloadCurated() {
    try {
      download({ version: 1, publisher: curatedPublisher, caution: curatedCaution, sources: curatedSources,
        events: curatedEvents, missing: curatedMissing, localReviewOnly: curatedReviews }, 'zojila-sources.json');
      setCuratedError(false);
    } catch {
      setCuratedError(true);
    }
  }

  return <section className="contract-trace" aria-labelledby="trace-heading">
    <h2 id="trace-heading">Public project record timeline</h2>
    <p>Trace published records and compare versions. Differences may reflect legitimate amendments.
      Missing records are unavailable here and do not establish misconduct.</p>
    <label>Project
      <select aria-label="Project" value={project} onChange={event => setProject(event.target.value)}>
        {projects.map(name => <option key={name}>{name}</option>)}
      </select>
    </label>
    <p>Geographic context · {selected[0]?.state || 'Unknown'}. Only state-level locations are displayed.</p>
    <p>Record types available · {selected.map(record => record.kind.replace('_', ' ')).join(', ') || 'None'}</p>
    <p>Unavailable in this workspace · {kinds.filter(kind => !selected.some(record => record.kind === kind)).map(kind => kind.replace('_', ' ')).join(', ') || 'None'}</p>
    <ol>{selected.map(record => {
      const previous = previousVersion(selected, record);
      const changes = differences(previous, record);
      const decision = reviews.filter(item => item.recordId === record.id).at(-1)?.decision;
      return <li key={record.id}>
        <h3>{record.kind.replace('_', ' ')} · {record.date}</h3>
        <p>{record.origin === 'curated' ? 'Curated source record · project grouping inferred' : 'Inferred relationship · review required'}</p>
        <dl>{Object.entries(fields).map(([key, label]) => <div key={key}>
          <dt>{label}</dt><dd>{record[key] ?? 'Unavailable'}</dd>
        </div>)}</dl>
        <p><a href={record.source.url} rel="noreferrer">{record.source.authority} · {record.source.locator}</a></p>
        <p>Retrieved {record.source.retrieved} · SHA-256 <code>{record.source.sha256}</code></p>
        {previous && <section>
          <h4>Changes from previous version</h4>
          {changes.length ? <ul>{changes.map(change => <li key={change.field}>
            {fields[change.field]} · {change.before ?? 'Unavailable'} → {change.after ?? 'Unavailable'}
          </li>)}</ul> : <p>No tracked field changes.</p>}
        </section>}
        {record.origin === 'imported' && <div>
          <p>Review status · {decision || 'Pending local review'}</p>
          {decision === 'Relationship checked' && <p>Relationship checked by local reviewer. This is a local assessment.</p>}
          {['Source checked', 'Relationship checked', 'Needs clarification', 'Rejected'].map(value =>
            <button className="btn btn-secondary" key={value} onClick={() => review(record.id, value)}>{value}</button>)}
        </div>}
      </li>;
    })}</ol>
    <details>
      <summary>Import a public record for review</summary>
      <p>Provide a public government document and its JSON manifest. Files stay in this browser.
        Check the source and relationship manually. Use only public, non-sensitive information.</p>
      <form onSubmit={ingest}>
        <label>Record manifest (.json)<input type="file" accept=".json,application/json" required onChange={event => setManifest(event.target.files[0])} /></label>
        <label>Original public document<input type="file" required onChange={event => setDocumentFile(event.target.files[0])} /></label>
        <button className="btn btn-primary">Check hash and add locally</button>
      </form>
      <p>Manifest fields · id, series, project, kind, date, state, relationship, optional amount,
        currency (INR crore), scope and contractor. Source fields · url, authority, locator, sha256 and retrieved.</p>
    </details>
    <button className="btn btn-secondary" onClick={() => download(sourceBundle(selected, reviews), 'public-project-source-bundle.json')}>Export project source bundle</button>
    <p>Exports include public source references and local review decisions. Local reviews do not verify official relationships.</p>
    <p role="status">{message}</p>

    <section aria-labelledby="curated-timeline-heading">
      <h2 id="curated-timeline-heading">Curated public record timeline · Zojila Tunnel</h2>
      <p>Srinagar valley to Leh · <a href={curatedSources.pib1664707.url}>Ministry corridor description</a></p>
      <p>{curatedCaution} A scheduled date does not confirm completion.</p>
      <p>Outside this collection · {curatedMissing.join(', ')}. The award quote and total project cost have different bases and are not compared.</p>
      <ol>
        {curatedEvents.map(event => {
          const source = curatedSources[event.source];
          const prior = curatedEvents.find(item => item.id === event.parent);
          return <li key={event.id} id={event.id}>
            <time>{event.date}</time> · {event.kind}
            <h3>{event.title}</h3>
            {prior && <p>{event.link === 'verified' ? 'Verified sequence in the same release' : 'Inferred from project name and corridor context. Contract identity unconfirmed'} · <a href={'#' + prior.id}>{prior.title}</a></p>}
            {Object.entries(event.fields).map(([key, value]) =>
              <p key={key}><strong>{key === 'amount' ? event.basis + ' (₹ crore)' : labels[key]}</strong> · {value}</p>)}
            <a href={source.url} target="_blank" rel="noreferrer">{curatedPublisher} · {event.locator}</a>
            <p>Published {source.published} · Retrieved {source.retrieved}</p>
            <details><summary>Document SHA-256</summary><code>{source.sha256}</code></details>
            {event.changes.map(({ key, before, after }) => <div className="trace-change" key={key}>
              <strong>Reported difference · {labels[key]}</strong>
              <p><a href={curatedSources[prior.source].url}>Earlier</a> · {before}</p>
              <p><a href={source.url}>Later</a> · {after}</p>
              <p>Ask the implementing agency whether the measurement basis changed and request any applicable approval or change order.</p>
              <label>My review of {labels[key]}
                <select aria-label={`My review of ${labels[key]}`} value={curatedReviews[event.id + key] || 'Pending'} onChange={change => setCuratedReviews(old => ({ ...old, [event.id + key]: change.target.value }))}>
                  <option>Pending</option><option>Sources checked</option><option>Clarification needed</option>
                </select>
              </label>
            </div>)}
          </li>;
        })}
      </ol>
      <p>Review choices stay on this page and appear in your export. They do not change official records or send a report.</p>
      <button className="btn btn-secondary" type="button" onClick={downloadCurated}>Download source bundle (JSON)</button>
      {curatedError && <p role="alert">Download unavailable. Use the individual source links above.</p>}
    </section>
  </section>;
}
