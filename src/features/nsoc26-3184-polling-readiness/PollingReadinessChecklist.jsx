import { useMemo, useState } from 'react';
import { Accessibility, AlertCircle, CalendarCheck, ClipboardCheck, ExternalLink, Info, MapPin, Printer, ShieldCheck } from 'lucide-react';
import {
  buildOfflineStationChecklist,
  createFacilityObservation,
  createStationRecord,
  filterStationRecords,
  getFacilityStatus,
  getStationFreshness,
  readPollingWorkspace,
  STATION_CHECKLIST,
  STATION_FACILITIES,
  writePollingWorkspace,
} from './pollingReadinessService';
import './PollingReadinessChecklist.css';

function Field({ label, children }) {
  return <label className="prc-field"><span>{label}</span>{children}</label>;
}

function StationCard({ station, onObserve, onChecklist }) {
  const freshness = getStationFreshness(station.source);
  return (
    <article className="prc-station">
      <header>
        <div><small>Community-entered station record</small><h3>{station.stationName}</h3><p><MapPin size={14} aria-hidden="true"/> {station.locality}</p></div>
        <span className={`prc-freshness prc-freshness--${freshness.status}`}>{freshness.label}</span>
      </header>
      <p className="prc-status-note">{freshness.detail}</p>
      <h4>Published facility information</h4>
      {station.publicationStatus === 'not-published' ? (
        <p className="prc-empty-inline">No facility list is published in this record. Confirm with the district election office.</p>
      ) : station.facilities.length ? (
        <ul className="prc-facility-list">
          {station.facilities.map((facility) => {
            const state = getFacilityStatus(facility);
            return <li key={facility.id}><span>{STATION_FACILITIES.find((item) => item.id === facility.id)?.label || facility.id}</span><strong>{state.label}</strong></li>;
          })}
        </ul>
      ) : <p className="prc-empty-inline">Facility status is unknown; no items have been published.</p>}
      {station.source?.url && <a href={station.source.url} target="_blank" rel="noreferrer">{station.source.authority} source <ExternalLink size={13} aria-hidden="true"/></a>}
      {station.notes && <p className="prc-notes">{station.notes}</p>}
      <div className="prc-actions">
        <button type="button" onClick={() => onChecklist(station.stationName)}><Printer size={15} aria-hidden="true"/> Offline checklist</button>
        <button type="button" className="prc-secondary" onClick={() => onObserve(station.id)}>Report accessibility barrier</button>
      </div>
    </article>
  );
}

function StationForm({ onSave, onCancel }) {
  const [stationName, setStationName] = useState('');
  const [locality, setLocality] = useState('');
  const [publicationStatus, setPublicationStatus] = useState('unknown');
  const [facilities, setFacilities] = useState([]);
  const [authority, setAuthority] = useState('');
  const [url, setUrl] = useState('');
  const [verifiedAt, setVerifiedAt] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const toggle = (id, status) => {
    setFacilities((current) => {
      const existing = current.find((item) => item.id === id);
      if (existing) return current.map((item) => item.id === id ? { ...item, status } : item);
      return [...current, { id, status }];
    });
  };
  const submit = (event) => {
    event.preventDefault();
    const hasSource = Boolean(authority || url || verifiedAt);
    const result = createStationRecord({
      stationName,
      locality,
      publicationStatus,
      facilities,
      source: hasSource ? { authority, url, verifiedAt } : null,
      notes,
    });
    if (!result.ok) {
      setError(result.errors.join(' '));
      return;
    }
    onSave(result.record);
  };
  return (
    <form className="prc-form" onSubmit={submit}>
      <div className="prc-heading"><div><small>Local planning record</small><h3>Add station information</h3></div><button type="button" className="prc-secondary" onClick={onCancel}>Close</button></div>
      <p className="prc-warning">Do not enter a voter ID, EPIC number, personal name or individual polling assignment. This is a community-entered station note, not an official station lookup.</p>
      <div className="prc-form-grid">
        <Field label="Polling station name"><input value={stationName} onChange={(event) => setStationName(event.target.value)} maxLength={120} required/></Field>
        <Field label="Locality / public landmark"><input value={locality} onChange={(event) => setLocality(event.target.value)} maxLength={120} required/></Field>
        <Field label="Publication status"><select value={publicationStatus} onChange={(event) => setPublicationStatus(event.target.value)}><option value="unknown">Unknown</option><option value="published">Facility information published</option><option value="not-published">No published facility list</option></select></Field>
      </div>
      <fieldset><legend>Facility status as published / observed</legend><div className="prc-facility-options">
        {STATION_FACILITIES.map((item) => {
          const selected = facilities.find((facility) => facility.id === item.id);
          return <label key={item.id}><span>{item.label}</span><select value={selected?.status || 'unknown'} onChange={(event) => toggle(item.id, event.target.value)}><option value="unknown">Unknown</option><option value="present">Published present</option><option value="absent">Published absent</option></select></label>;
        })}
      </div></fieldset>
      <h4>Election authority source</h4>
      <div className="prc-form-grid">
        <Field label="Election authority / district office"><input value={authority} onChange={(event) => setAuthority(event.target.value)} maxLength={120}/></Field>
        <Field label="Official source URL"><input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://"/></Field>
        <Field label="Last verified date"><input type="date" value={verifiedAt} onChange={(event) => setVerifiedAt(event.target.value)}/></Field>
      </div>
      <Field label="Notes (max 400 characters)"><textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={400} rows={2}/></Field>
      {error && <p className="prc-error" role="alert">{error}</p>}
      <button type="submit">Save local station record</button>
    </form>
  );
}

export default function PollingReadinessChecklist() {
  const [workspace, setWorkspace] = useState(() => readPollingWorkspace());
  const [query, setQuery] = useState('');
  const [panel, setPanel] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [issue, setIssue] = useState('missing-facility');
  const [observedAt, setObservedAt] = useState(new Date().toISOString().slice(0, 10));
  const [details, setDetails] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [printText, setPrintText] = useState('');
  const stations = useMemo(() => filterStationRecords(workspace.stations, query), [workspace.stations, query]);
  const selected = workspace.stations.find((station) => station.id === selectedId);

  const save = (next, message) => {
    setWorkspace(next);
    const result = writePollingWorkspace(next);
    setError(result.ok ? '' : result.message);
    setNotice(message);
  };

  const saveStation = (record) => {
    save({ ...workspace, stations: [record, ...workspace.stations] }, 'Station note saved locally and marked pending review.');
    setPanel('');
  };

  const saveObservation = (event) => {
    event.preventDefault();
    const result = createFacilityObservation({ stationRecordId: selectedId, issue, observedAt, details });
    if (!result.ok) {
      setError(result.errors.join(' '));
      return;
    }
    save({ ...workspace, observations: [result.observation, ...workspace.observations] }, 'Non-identifying observation saved locally. Use the official election authority channel for action.');
    setPanel('');
    setDetails('');
  };

  const openChecklist = (stationName) => {
    setPrintText(buildOfflineStationChecklist(stationName));
    setPanel('checklist');
  };

  const printChecklist = () => {
    const popup = window.open('', '_blank', 'noopener,noreferrer');
    if (!popup) {
      setError('The print window was blocked. Use the browser print command instead.');
      return;
    }
    const escaped = printText.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character]);
    popup.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Polling station checklist</title><style>body{font:16px system-ui;max-width:760px;margin:3rem auto;padding:0 1rem;white-space:pre-wrap;line-height:1.6}</style></head><body>' + escaped + '<script>window.print()<\/script></body></html>');
    popup.document.close();
  };

  return (
    <main className="prc-page">
      <header className="prc-hero">
        <small>NSOC26 · Election-day accessibility</small>
        <h1>Polling-Station Facility Readiness and Accessibility Checklist</h1>
        <p>Review published facility information and prepare a non-identifying accessibility observation.</p>
        <div className="prc-warning"><AlertCircle size={18} aria-hidden="true"/><span>This tool does not look up or store an individual's polling assignment. Never enter a voter ID / EPIC number or share personal assignment details.</span></div>
      </header>

      <section className="prc-panel" aria-labelledby="prc-lookup-title">
        <div className="prc-heading"><div><small>Official station lookup</small><h2 id="prc-lookup-title">Find official polling information</h2></div><ShieldCheck size={22} aria-hidden="true"/></div>
        <p>Use the official Election Commission services to check voter and polling information. The lookup happens on the authority's site; this application does not collect your identity or assignment.</p>
        <div className="prc-official-links">
          <a href="https://voters.eci.gov.in/" target="_blank" rel="noreferrer">ECI voter services portal <ExternalLink size={14} aria-hidden="true"/></a>
          <a href="https://www.eci.gov.in/" target="_blank" rel="noreferrer">Election Commission of India <ExternalLink size={14} aria-hidden="true"/></a>
        </div>
        <p className="prc-muted">For local facility arrangements or assistance, use the contact details published by the relevant District Election Officer / Returning Officer.</p>
      </section>

      <section className="prc-panel" aria-labelledby="prc-stations-title">
        <div className="prc-heading"><div><small>Accessible list view</small><h2 id="prc-stations-title">Station facility notes</h2></div><button type="button" onClick={() => setPanel('add')}><Accessibility size={15} aria-hidden="true"/> Add station note</button></div>
        <Field label="Search station or locality"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search station / locality"/></Field>
        {stations.length ? <div className="prc-station-grid">{stations.map((station) => <StationCard key={station.id} station={station} onObserve={(id) => { setSelectedId(id); setPanel('observation'); setError(''); }} onChecklist={openChecklist}/>)}</div> : <div className="prc-empty"><MapPin size={24} aria-hidden="true"/><h3>No station facility records loaded</h3><p>Use the official ECI and district election office sources. You may add a private station note, but it remains pending review and is not an official facility listing.</p></div>}
      </section>

      {panel === 'add' && <section className="prc-panel"><StationForm onSave={saveStation} onCancel={() => setPanel('')}/></section>}

      {panel === 'observation' && selected && <section className="prc-panel" aria-labelledby="prc-observation-title">
        <div className="prc-heading"><div><small>Non-identifying report</small><h2 id="prc-observation-title">Accessibility observation</h2><p>{selected.stationName}</p></div><button type="button" className="prc-secondary" onClick={() => setPanel('')}>Close</button></div>
        <form className="prc-form" onSubmit={saveObservation}>
          <Field label="Observation type"><select value={issue} onChange={(event) => setIssue(event.target.value)}><option value="missing-facility">Published facility missing</option><option value="blocked-route">Step-free route blocked</option><option value="signage">Signage issue</option><option value="queue-support">Queue / assistance issue</option><option value="other">Other accessibility barrier</option></select></Field>
          <Field label="Observed date"><input type="date" value={observedAt} onChange={(event) => setObservedAt(event.target.value)}/></Field>
          <Field label="Details (max 300 characters)"><textarea value={details} onChange={(event) => setDetails(event.target.value)} maxLength={300} rows={3}/></Field>
          <p className="prc-warning">Do not include voter ID, EPIC number, names, phone numbers, private addresses or an individual's polling assignment.</p>
          <button type="submit">Save observation locally</button>
        </form>
      </section>}

      {panel === 'checklist' && <section className="prc-panel" aria-labelledby="prc-checklist-title">
        <div className="prc-heading"><div><small>Offline preparation</small><h2 id="prc-checklist-title">Printable polling station checklist</h2></div><button type="button" className="prc-secondary" onClick={() => setPanel('')}>Close</button></div>
        <pre className="prc-print-preview">{printText}</pre>
        <button type="button" onClick={printChecklist}><Printer size={15} aria-hidden="true"/> Print checklist</button>
      </section>}

      {workspace.observations.length > 0 && <section className="prc-panel"><h2>Local observations</h2>{workspace.observations.map((item) => <article className="prc-observation" key={item.id}><strong>{item.issue.replaceAll('-', ' ')}</strong><p>{new Date(item.observedAt).toLocaleDateString()} · Pending review</p><p>{item.details || 'No additional details'}</p></article>)}</section>}
      {error && <p className="prc-error" role="alert">{error}</p>}
      {notice && <p className="prc-success" role="status">{notice}</p>}
      {workspace.error && <p className="prc-error" role="alert">{workspace.error}</p>}
      <footer className="prc-footer"><ClipboardCheck size={18} aria-hidden="true"/><p>Station information can change. Confirm details with the election authority. This page does not assign voters, change polling boundaries or replace official assistance channels.</p></footer>
    </main>
  );
}
