import { useEffect, useMemo, useState } from 'react';
import { EMPTY_EVENT, EMPTY_SOURCE, buildCaseSummary, sortEvents, sourceIsStale, validateEvent, validateSource } from './engine.js';
import './workspace.css';

const KEY = 'land-record-mutation-audit-workspace:draft:v1';
const EMPTY_DRAFT = { parcelLabel: '', jurisdiction: '', events: [], sources: [], notes: '' };

function loadDraft() {
  if (typeof window === 'undefined') return EMPTY_DRAFT;
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) || 'null');
    return saved && typeof saved === 'object'
      ? { ...EMPTY_DRAFT, ...saved, events: Array.isArray(saved.events) ? saved.events : [], sources: Array.isArray(saved.sources) ? saved.sources : [] }
      : EMPTY_DRAFT;
  } catch { return EMPTY_DRAFT; }
}

function downloadSummary(content) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'land-mutation-case-preparation-summary.txt';
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Workspace() {
  const [draft, setDraft] = useState(loadDraft);
  const [event, setEvent] = useState(EMPTY_EVENT);
  const [source, setSource] = useState(EMPTY_SOURCE);
  const [eventErrors, setEventErrors] = useState([]);
  const [sourceErrors, setSourceErrors] = useState([]);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    try { window.localStorage.setItem(KEY, JSON.stringify(draft)); }
    catch { setNotice('Browser storage is unavailable. Export your summary before leaving.'); }
  }, [draft]);

  const timeline = useMemo(() => sortEvents(draft.events), [draft.events]);
  const completed = draft.events.length;
  function addEvent(e) {
    e.preventDefault();
    const result = validateEvent(event);
    setEventErrors(result.errors);
    if (!result.valid) return;
    setDraft((current) => ({ ...current, events: [...current.events, { ...event, id: crypto.randomUUID() }] }));
    setEvent(EMPTY_EVENT);
    setEventErrors([]);
    setNotice('Event added to this device’s private draft.');
  }
  function addSource(e) {
    e.preventDefault();
    const result = validateSource(source);
    setSourceErrors(result.errors);
    if (!result.valid) return;
    setDraft((current) => ({ ...current, sources: [...current.sources, { ...source, id: crypto.randomUUID() }] }));
    setSource(EMPTY_SOURCE);
    setSourceErrors([]);
    setNotice('Source saved. It remains unverified until you confirm it with the issuing authority.');
  }
  function update(field, value) { setDraft((current) => ({ ...current, [field]: value })); }

  return (
    <main className="mutation-audit">
      <header className="mutation-audit__hero">
        <p className="mutation-audit__eyebrow">Civic Help Setu · Private preparation workspace</p>
        <h1>Land Record Mutation Audit Trail and Objection Preparation</h1>
        <p>Organise the dates, notices, record extracts and official references relevant to a mutation request. This workspace does not verify ownership, decide title, submit an objection, or replace advice from the competent authority.</p>
      </header>

      <section className="mutation-audit__panel" aria-labelledby="case-heading">
        <h2 id="case-heading">Case context</h2>
        <label>Parcel or record label (avoid full personal identifiers)
          <input value={draft.parcelLabel} maxLength={100} onChange={(e) => update('parcelLabel', e.target.value)} placeholder="e.g. Plot reference ending 042" />
        </label>
        <label>Revenue jurisdiction
          <input value={draft.jurisdiction} maxLength={160} onChange={(e) => update('jurisdiction', e.target.value)} placeholder="State · district · tehsil / circle · village" />
        </label>
        <p className="mutation-audit__hint">Do not enter Aadhaar numbers, passwords, bank details, full identity numbers, or information about unrelated people.</p>
      </section>

      <section className="mutation-audit__panel" aria-labelledby="timeline-heading">
        <div className="mutation-audit__section-head"><h2 id="timeline-heading">Mutation chronology</h2><span>{completed} event{completed === 1 ? '' : 's'} recorded</span></div>
        <form onSubmit={addEvent} className="mutation-audit__form">
          <label>Date <input type="date" value={event.date} onChange={(e) => setEvent({ ...event, date: e.target.value })} required /></label>
          <label>Stage
            <select value={event.stage} onChange={(e) => setEvent({ ...event, stage: e.target.value })}>
              {['Application submitted', 'Acknowledgement received', 'Notice issued', 'Hearing scheduled', 'Objection filed', 'Field verification', 'Order / entry updated', 'Other'].map((value) => <option key={value}>{value}</option>)}
            </select>
          </label>
          <label className="mutation-audit__wide">What does the record or notice state?
            <textarea value={event.description} maxLength={1200} onChange={(e) => setEvent({ ...event, description: e.target.value })} rows={3} required />
          </label>
          <label className="mutation-audit__wide">Reference number (optional; redact sensitive values)
            <input value={event.reference} maxLength={80} onChange={(e) => setEvent({ ...event, reference: e.target.value })} />
          </label>
          {eventErrors.length > 0 && <ul className="mutation-audit__errors" role="alert">{eventErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit">Add timeline event</button>
        </form>
        <ol className="mutation-audit__timeline">
          {timeline.length === 0 && <li className="mutation-audit__empty">No events yet. Add an acknowledgement, notice, hearing or recorded update to begin the chronology.</li>}
          {timeline.map((item) => <li key={item.id}><time dateTime={item.date}>{item.date}</time><strong>{item.stage}</strong><p>{item.description}</p>{item.reference && <small>Reference: {item.reference}</small>}<button type="button" className="mutation-audit__remove" onClick={() => setDraft((current) => ({ ...current, events: current.events.filter((entry) => entry.id !== item.id) }))}>Remove</button></li>)}
        </ol>
      </section>

      <section className="mutation-audit__panel" aria-labelledby="sources-heading">
        <h2 id="sources-heading">Official source register</h2>
        <p>Record the issuing authority and jurisdiction for each rule, status page, notice or procedure you rely on. A source is not independently verified by adding it here.</p>
        <form onSubmit={addSource} className="mutation-audit__form">
          <label>Source title <input value={source.title} onChange={(e) => setSource({ ...source, title: e.target.value })} required /></label>
          <label>Issuing authority <input value={source.authority} onChange={(e) => setSource({ ...source, authority: e.target.value })} required /></label>
          <label>Jurisdiction <input value={source.jurisdiction} onChange={(e) => setSource({ ...source, jurisdiction: e.target.value })} required /></label>
          <label>HTTPS URL <input type="url" value={source.url} onChange={(e) => setSource({ ...source, url: e.target.value })} required /></label>
          <label>Date checked <input type="date" value={source.verifiedOn} onChange={(e) => setSource({ ...source, verifiedOn: e.target.value })} required /></label>
          {sourceErrors.length > 0 && <ul className="mutation-audit__errors" role="alert">{sourceErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit">Add source</button>
        </form>
        <ul className="mutation-audit__sources">
          {draft.sources.map((item) => <li key={item.id}><strong>{item.title}</strong><span>{item.authority} · {item.jurisdiction}</span><a href={item.url} target="_blank" rel="noreferrer">{item.url}</a><small>Checked {item.verifiedOn} · {sourceIsStale(item) ? 'Review due / stale' : 'Review date recorded; verify current applicability'}</small><button type="button" className="mutation-audit__remove" onClick={() => setDraft((current) => ({ ...current, sources: current.sources.filter((entry) => entry.id !== item.id) }))}>Remove</button></li>)}
          {draft.sources.length === 0 && <li className="mutation-audit__empty">No sources recorded. Do not treat unsourced dates, fees or legal requirements as verified.</li>}
        </ul>
      </section>

      <section className="mutation-audit__panel" aria-labelledby="notes-heading">
        <h2 id="notes-heading">Draft objection notes</h2>
        <label>Questions or discrepancies to raise with the competent authority
          <textarea rows={5} maxLength={5000} value={draft.notes} onChange={(e) => update('notes', e.target.value)} placeholder="Describe the discrepancy neutrally. Separate what an official record states from your observation or question." />
        </label>
        <div className="mutation-audit__actions"><button type="button" onClick={() => downloadSummary(buildCaseSummary(draft))}>Export preparation summary</button><button type="button" className="mutation-audit__secondary" onClick={() => { setDraft(EMPTY_DRAFT); setNotice('This browser draft was cleared.'); }}>Clear this device draft</button></div>
      </section>
      <p className="mutation-audit__notice" role="status" aria-live="polite">{notice}</p>
      <footer className="mutation-audit__footer">Before filing, check the current procedure, limitation period and submission destination directly with the responsible revenue office. Civic Help Setu does not submit or adjudicate mutation objections.</footer>
    </main>
  );
}
