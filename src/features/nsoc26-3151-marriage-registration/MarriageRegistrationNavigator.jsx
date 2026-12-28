import { useMemo, useState } from 'react';
import { CalendarDays, ClipboardCheck, ExternalLink, Info, Landmark, ShieldCheck } from 'lucide-react';
import {
  buildMarriageChecklist,
  createAppointmentNote,
  createPreparationCase,
  getMarriageFeeNotice,
  getMarriageJurisdictionGuidance,
  getMarriagePrivacyNotice,
  getMarriageSourceState,
  getMarriageStatutoryRoute,
  MARRIAGE_OFFICIAL_SOURCES,
  MARRIAGE_PATHWAYS,
  MARRIAGE_STATUTORY_ROUTES,
  MARRIAGE_STATES_AND_UTS,
  readMarriageWorkspace,
  writeMarriageWorkspace,
} from './marriageRegistrationService';
import './MarriageRegistrationNavigator.css';

function Field({ label, children }) {
  return <label className="mrn-field"><span>{label}</span>{children}</label>;
}

function PreparationForm({ onSave, onCancel, initialPathway = 'not-sure' }) {
  const [pathway, setPathway] = useState(initialPathway);
  const [statutoryRoute, setStatutoryRoute] = useState('not-sure');
  const [residenceDays, setResidenceDays] = useState('unknown');
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [registrar, setRegistrar] = useState('Not confirmed');
  const [caseLabel, setCaseLabel] = useState('Marriage registration case A');
  const [authority, setAuthority] = useState('');
  const [url, setUrl] = useState('');
  const [checkedAt, setCheckedAt] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const submit = (event) => {
    event.preventDefault();
    const result = createPreparationCase({
      pathway,
      statutoryRoute,
      residenceDays,
      state,
      district,
      registrar,
      caseLabel,
      notes,
      source: authority || url || checkedAt ? { authority, url, checkedAt, jurisdiction: state + ' / ' + district } : null,
    });
    if (!result.ok) { setError(result.errors.join(' ')); return; }
    onSave(result.record);
  };
  return (
    <form className="mrn-form" onSubmit={submit}>
      <div className="mrn-heading"><div><small>Non-sensitive routing information</small><h3>Start a marriage registration preparation case</h3></div><button type="button" className="mrn-secondary" onClick={onCancel}>Close</button></div>
      <p className="mrn-warning">{getMarriagePrivacyNotice()} This tool does not determine marital validity or provide legal advice.</p>
      <div className="mrn-form-grid">
        <Field label="Registration pathway"><select value={pathway} onChange={(event) => setPathway(event.target.value)}>{MARRIAGE_PATHWAYS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field>
        <Field label="Private case label"><input value={caseLabel} onChange={(event) => setCaseLabel(event.target.value)} maxLength={60} required/></Field>
        <Field label="State / Union Territory"><select value={state} onChange={(event) => setState(event.target.value)} required><option value="">Select State / UT</option>{MARRIAGE_STATES_AND_UTS.map((item) => <option key={item}>{item}</option>)}</select></Field>
        <Field label="District"><input value={district} onChange={(event) => setDistrict(event.target.value)} maxLength={100} required/></Field>
        <Field label="Registrar / Marriage Officer"><input value={registrar} onChange={(event) => setRegistrar(event.target.value)} maxLength={120} required/></Field>
      </div>
      <Field label="Statutory route (choose only if known)"><select value={statutoryRoute} onChange={(event) => setStatutoryRoute(event.target.value)}>{MARRIAGE_STATUTORY_ROUTES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field>
      <Field label="Residence duration in selected district"><select value={residenceDays} onChange={(event) => setResidenceDays(event.target.value)}><option value="unknown">Not sure / not checked</option><option value="under-30">Under 30 days</option><option value="30-or-more">30 days or more</option></select></Field>
      <h4>Official registrar source</h4>
      <div className="mrn-form-grid">
        <Field label="Registrar / department authority"><input value={authority} onChange={(event) => setAuthority(event.target.value)} maxLength={120}/></Field>
        <Field label="Official source URL"><input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://"/></Field>
        <Field label="Last checked"><input type="date" value={checkedAt} onChange={(event) => setCheckedAt(event.target.value)}/></Field>
      </div>
      <Field label="Private notes (max 300 characters)"><textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={300} rows={2}/></Field>
      {error && <p className="mrn-error" role="alert">{error}</p>}
      <button type="submit">Save private preparation case</button>
    </form>
  );
}

export default function MarriageRegistrationNavigator() {
  const [workspace, setWorkspace] = useState(() => readMarriageWorkspace());
  const [panel, setPanel] = useState('');
  const [initialPathway, setInitialPathway] = useState('not-sure');
  const [selectedId, setSelectedId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [event, setEvent] = useState('');
  const [eventStatus, setEventStatus] = useState('planned');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const selected = workspace.cases.find((item) => item.id === selectedId) || null;
  const pathway = selected ? MARRIAGE_PATHWAYS.find((item) => item.value === selected.pathway) : null;
  const source = selected ? getMarriageSourceState(selected.source) : null;
  const checklist = useMemo(() => selected ? buildMarriageChecklist(selected.pathway, [], selected.statutoryRoute) : [], [selected]);
  const appointments = workspace.appointments.filter((item) => item.caseId === selectedId);

  const persist = (next, message) => {
    setWorkspace(next);
    const result = writeMarriageWorkspace(next);
    setError(result.ok ? '' : result.message);
    setNotice(message);
  };

  const saveCase = (record) => {
    persist({ ...workspace, cases: [record, ...workspace.cases] }, 'Private preparation case saved in this browser.');
    setSelectedId(record.id);
    setPanel('');
  };

  const saveAppointment = (eventObject) => {
    eventObject.preventDefault();
    const result = createAppointmentNote({ caseId: selectedId, date, event, status: eventStatus });
    if (!result.ok) { setError(result.error); return; }
    persist({ ...workspace, appointments: [result.note, ...workspace.appointments] }, 'Appointment / follow-up note saved privately.');
    setEvent('');
  };

  const printChecklist = () => {
    const text = checklist.map((item) => '[ ] ' + item.label).join('\n');
    const safe = text.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character]);
    const popup = window.open('', '_blank', 'noopener,noreferrer');
    if (!popup) { setError('The print window was blocked. Use the browser print command instead.'); return; }
    popup.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Marriage registration checklist</title><style>body{font:16px system-ui;max-width:760px;margin:3rem auto;padding:0 1rem;line-height:1.6}</style></head><body><h1>Marriage registration preparation checklist</h1><pre>' + safe + '</pre><script>window.print()<\/script></body></html>');
    popup.document.close();
  };

  return (
    <main className="mrn-page">
      <header className="mrn-hero"><small>NSOC26 · Civil registration services</small><h1>Marriage Registration Jurisdiction and Appointment Preparation Navigator</h1><p>Choose a registration pathway, identify the responsible registrar and prepare a source-backed appointment checklist.</p><div className="mrn-warning"><Info size={18} aria-hidden="true"/><span>State and registrar rules differ. No forms, fees or waiting periods are preloaded. This tool does not determine marital validity or provide legal advice.</span></div></header>

      <section className="mrn-panel" aria-labelledby="mrn-pathways-title"><div className="mrn-heading"><div><small>Statutory route distinctions</small><h2 id="mrn-pathways-title">Registration pathways</h2></div><Landmark size={22} aria-hidden="true"/></div><div className="mrn-pathway-grid">{MARRIAGE_PATHWAYS.map((item) => <article key={item.value}><h3>{item.label}</h3><p>{item.description}</p><ul>{item.questions.slice(0, 2).map((question) => <li key={question}>{question}</li>)}</ul><button type="button" onClick={() => { setInitialPathway(item.value); setPanel('new'); }}>Prepare this route</button></article>)}</div></section>

      <section className="mrn-panel" aria-labelledby="mrn-statutes-title">
        <div className="mrn-heading"><div><small>Official statutory references</small><h2 id="mrn-statutes-title">Know which law and notice process applies</h2></div><Landmark size={22} aria-hidden="true"/></div>
        <div className="mrn-statute-grid">{MARRIAGE_STATUTORY_ROUTES.map((route) => <article key={route.value}>
          <h3>{route.label}</h3><small>{route.sections}</small>
          <p><strong>Jurisdiction:</strong> {route.jurisdiction}</p>
          <p><strong>Notice / timeline:</strong> {route.timeline}</p>
          <p><strong>Witnesses:</strong> {route.witnesses}</p>
          <p className="mrn-caution">{route.caution}</p>
        </article>)}</div>
        <p className="mrn-fee-notice">{getMarriageFeeNotice()}</p>
        <div className="mrn-source-grid">{MARRIAGE_OFFICIAL_SOURCES.map((source) => <article key={source.id}>
          <strong>{source.title}</strong><p>{source.summary}</p><small>Source checked {source.checkedAt}</small>
          <a href={source.url} target="_blank" rel="noreferrer">Open official source <ExternalLink size={13}/></a>
        </article>)}</div>
      </section>

      {panel === 'new' && <section className="mrn-panel"><PreparationForm initialPathway={initialPathway} onSave={saveCase} onCancel={() => setPanel('')}/></section>}

      <section className="mrn-panel" aria-labelledby="mrn-cases-title"><div className="mrn-heading"><div><small>Private local cases</small><h2 id="mrn-cases-title">My preparation cases</h2></div><button type="button" onClick={() => setPanel('new')}>New preparation case</button></div>{workspace.cases.length ? <div className="mrn-case-list">{workspace.cases.map((item) => <button type="button" className={selectedId === item.id ? 'is-selected' : ''} key={item.id} onClick={() => setSelectedId(item.id)}><strong>{item.caseLabel}</strong><span>{MARRIAGE_PATHWAYS.find((route) => route.value === item.pathway)?.label}</span><small>{item.state} · {item.district}</small></button>)}</div> : <p className="mrn-empty">No preparation cases saved. Create a private case label to start.</p>}</section>

      {selected && pathway && <section className="mrn-panel" aria-labelledby="mrn-selected-title"><div className="mrn-heading"><div><small>Selected route</small><h2 id="mrn-selected-title">{selected.caseLabel}</h2><p>{selected.state} · {selected.district} · {selected.registrar}</p><p><strong>Statutory route:</strong> {getMarriageStatutoryRoute(selected.statutoryRoute).label}</p><p className="mrn-muted">{getMarriageJurisdictionGuidance(selected.statutoryRoute, selected.residenceDays)}</p></div><span className={`mrn-source-state mrn-source-state--${source.status}`}>{source.label}</span></div><p className="mrn-muted">{source.detail}</p>{selected.source?.url && <a href={selected.source.url} target="_blank" rel="noreferrer">{selected.source.authority} official source <ExternalLink size={13} aria-hidden="true"/></a>}<h3>Appointment preparation checklist</h3><ul className="mrn-checklist">{checklist.map((item) => <li key={item.id}><label><input type="checkbox"/><span>{item.label}</span></label></li>)}</ul><button type="button" className="mrn-secondary" onClick={printChecklist}><ClipboardCheck size={15} aria-hidden="true"/> Print checklist</button><form className="mrn-form" onSubmit={saveAppointment}><h3>Appointment / follow-up chronology</h3><div className="mrn-form-grid"><Field label="Date"><input type="date" value={date} onChange={(event) => setDate(event.target.value)}/></Field><Field label="Status"><select value={eventStatus} onChange={(event) => setEventStatus(event.target.value)}><option value="planned">Planned</option><option value="booked">Appointment booked</option><option value="attended">Attended</option><option value="follow-up">Follow-up required</option><option value="completed">Completed</option></select></Field></div><Field label="Event note (max 180 characters)"><input value={event} onChange={(event) => setEvent(event.target.value)} maxLength={180} required placeholder="Registrar asked for one additional form"/></Field><button type="submit"><CalendarDays size={15} aria-hidden="true"/> Save follow-up note</button></form>{appointments.length > 0 && <div className="mrn-timeline"><h3>Saved appointment notes</h3>{appointments.map((item) => <article key={item.id}><time>{new Date(item.date).toLocaleDateString()}</time><div><strong>{item.status.replaceAll('-', ' ')}</strong><p>{item.event}</p></div></article>)}</div>}</section>}

      {error && <p className="mrn-error" role="alert">{error}</p>}
      {notice && <p className="mrn-success" role="status">{notice}</p>}
      {workspace.error && <p className="mrn-error" role="alert">{workspace.error}</p>}
      <footer className="mrn-footer"><ShieldCheck size={18} aria-hidden="true"/><p>Use the responsible registrar’s current official forms and instructions. This workspace does not collect identity numbers, names or relationship details and does not determine legal validity.</p></footer>
    </main>
  );
}
