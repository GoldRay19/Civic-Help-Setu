import { useMemo, useState } from 'react';
import { BookOpenCheck, CalendarClock, ClipboardList, FileText, Info, ShieldCheck } from 'lucide-react';
import {
  buildEvidenceChecklist,
  createCaseNote,
  createChronologyEntry,
  getAuthoritySourceState,
  getPathway,
  readSchoolWorkspace,
  RECORD_PATHWAYS,
  EVIDENCE_TYPES,
  writeSchoolWorkspace,
} from './schoolRecordsNavigatorService';
import './SchoolRecordsNavigator.css';

function Field({ label, children, hint }) {
  return <label className="srn-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

function CaseForm({ onSave, onCancel }) {
  const [pathway, setPathway] = useState('transfer');
  const [caseLabel, setCaseLabel] = useState('Transfer case A');
  const [authorityLevel, setAuthorityLevel] = useState('school');
  const [stateOrBoard, setStateOrBoard] = useState('');
  const [notes, setNotes] = useState('');
  const [authority, setAuthority] = useState('');
  const [url, setUrl] = useState('');
  const [checkedAt, setCheckedAt] = useState('');
  const [requiredTypes, setRequiredTypes] = useState([]);
  const [error, setError] = useState('');
  const toggle = (value) => setRequiredTypes((current) => current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  const submit = (event) => {
    event.preventDefault();
    const result = createCaseNote({
      pathway,
      caseLabel,
      authorityLevel,
      stateOrBoard,
      notes,
      source: url || authority || checkedAt ? { authority, url, checkedAt } : null,
    });
    if (!result.ok) { setError(result.errors.join(' ')); return; }
    onSave({ ...result.note, evidenceTypes: requiredTypes });
  };
  return (
    <form className="srn-form" onSubmit={submit}>
      <div className="srn-heading"><div><small>Parent-held case note</small><h3>Start a record request</h3></div><button type="button" className="srn-secondary" onClick={onCancel}>Close</button></div>
      <p className="srn-warning">Do not enter a child's full name, Aadhaar, student ID, roll number or upload original certificates. Use a short private label only.</p>
      <div className="srn-form-grid">
        <Field label="Record pathway"><select value={pathway} onChange={(event) => setPathway(event.target.value)}>{RECORD_PATHWAYS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field>
        <Field label="Private case label" hint="Example: Transfer case A"><input value={caseLabel} onChange={(event) => setCaseLabel(event.target.value)} maxLength={60} required/></Field>
        <Field label="Authority being contacted"><select value={authorityLevel} onChange={(event) => setAuthorityLevel(event.target.value)}><option value="school">School</option><option value="block">Block education office</option><option value="district">District education office</option><option value="board">Education board</option><option value="multiple">Multiple authorities</option><option value="unknown">Not sure</option></select></Field>
        <Field label="State / board (optional)"><input value={stateOrBoard} onChange={(event) => setStateOrBoard(event.target.value)} maxLength={120}/></Field>
      </div>
      <fieldset><legend>Evidence the authority has specifically requested</legend><div className="srn-check-grid">{EVIDENCE_TYPES.map((item) => <label key={item.value}><input type="checkbox" checked={requiredTypes.includes(item.value)} onChange={() => toggle(item.value)}/><span>{item.label}</span></label>)}</div></fieldset>
      <h4>Official source (optional, recommended)</h4>
      <div className="srn-form-grid">
        <Field label="School / board / office authority"><input value={authority} onChange={(event) => setAuthority(event.target.value)} maxLength={120}/></Field>
        <Field label="Official source URL"><input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://"/></Field>
        <Field label="Last checked"><input type="date" value={checkedAt} onChange={(event) => setCheckedAt(event.target.value)}/></Field>
      </div>
      <Field label="Private notes (max 500 characters)"><textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} rows={2}/></Field>
      {error && <p className="srn-error" role="alert">{error}</p>}
      <button type="submit">Save private case note</button>
    </form>
  );
}

export default function SchoolRecordsNavigator() {
  const [workspace, setWorkspace] = useState(() => readSchoolWorkspace());
  const [panel, setPanel] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [eventDate, setEventDate] = useState(new Date().toISOString().slice(0, 10));
  const [eventText, setEventText] = useState('');
  const [eventReference, setEventReference] = useState('');
  const [eventStatus, setEventStatus] = useState('submitted');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const selected = workspace.cases.find((item) => item.id === selectedId) || null;
  const chronology = useMemo(() => workspace.chronology.filter((item) => item.caseId === selectedId).sort((a, b) => Date.parse(a.date) - Date.parse(b.date)), [workspace.chronology, selectedId]);
  const pathway = selected ? getPathway(selected.pathway) : null;
  const sourceState = selected ? getAuthoritySourceState(selected.source) : null;
  const checklist = selected ? buildEvidenceChecklist(selected.pathway, selected.evidenceTypes || []) : [];

  const persist = (next, message) => {
    setWorkspace(next);
    const result = writeSchoolWorkspace(next);
    setError(result.ok ? '' : result.message);
    setNotice(message);
  };

  const saveCase = (note) => {
    persist({ ...workspace, cases: [note, ...workspace.cases] }, 'Private case note saved in this browser.');
    setSelectedId(note.id);
    setPanel('');
  };

  const saveChronology = (event) => {
    event.preventDefault();
    const result = createChronologyEntry({
      caseId: selectedId,
      date: eventDate,
      event: eventText,
      reference: eventReference,
      status: eventStatus,
    });
    if (!result.ok) { setError(result.error); return; }
    persist({ ...workspace, chronology: [result.entry, ...workspace.chronology] }, 'Follow-up event added to the private chronology.');
    setEventText('');
    setEventReference('');
  };

  const printChecklist = () => {
    const content = checklist.map((item) => '[ ] ' + item.label).join('\n');
    const safe = content.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character]);
    const popup = window.open('', '_blank', 'noopener,noreferrer');
    if (!popup) { setError('The print window was blocked. Use the browser print command instead.'); return; }
    popup.document.write('<!doctype html><html><head><meta charset="utf-8"><title>School record checklist</title><style>body{font:16px system-ui;max-width:760px;margin:3rem auto;padding:0 1rem;line-height:1.6}</style></head><body><h1>School record request checklist</h1><pre>' + safe + '</pre><script>window.print()<\/script></body></html>');
    popup.document.close();
  };

  return (
    <main className="srn-page">
      <header className="srn-hero"><small>NSOC26 · School record administration</small><h1>Government-School Transfer-Certificate and Student-Record Correction Navigator</h1><p>Choose the correct administrative pathway and keep a parent-held request and follow-up chronology.</p><div className="srn-warning"><Info size={18} aria-hidden="true"/><span>Rules vary by State, board and issuing authority. No child identity fields or certificate uploads are collected. The guide does not assume a correction is legally available.</span></div></header>

      <section className="srn-panel" aria-labelledby="srn-pathways-title">
        <div className="srn-heading"><div><small>Choose the administrative route</small><h2 id="srn-pathways-title">Record request pathways</h2></div><BookOpenCheck size={22} aria-hidden="true"/></div>
        <div className="srn-pathway-grid">{RECORD_PATHWAYS.map((item) => <article key={item.value}><h3>{item.label}</h3><p>{item.purpose}</p><strong>First contact: {item.firstContact}</strong><p>Escalation: {item.escalation}</p><button type="button" onClick={() => { const note = createCaseNote({ pathway: item.value, caseLabel: item.label + ' case', authorityLevel: 'school', stateOrBoard: '', notes: '' }); if (note.ok) saveCase({ ...note.note, evidenceTypes: [] }); }}>Start this pathway</button></article>)}</div>
      </section>

      <section className="srn-panel" aria-labelledby="srn-cases-title">
        <div className="srn-heading"><div><small>Private parent-held records</small><h2 id="srn-cases-title">My case notes</h2></div><button type="button" onClick={() => setPanel('new')}><FileText size={15} aria-hidden="true"/> New case note</button></div>
        {workspace.cases.length ? <div className="srn-case-list">{workspace.cases.map((item) => <button type="button" key={item.id} className={selectedId === item.id ? 'is-selected' : ''} onClick={() => setSelectedId(item.id)}><strong>{item.caseLabel}</strong><span>{getPathway(item.pathway)?.label}</span></button>)}</div> : <p className="srn-empty">No case notes saved. Start a pathway above or create a private case label.</p>}
      </section>

      {panel === 'new' && <section className="srn-panel"><CaseForm onSave={saveCase} onCancel={() => setPanel('')}/></section>}

      {selected && pathway && <section className="srn-panel" aria-labelledby="srn-selected-title">
        <div className="srn-heading"><div><small>Selected pathway</small><h2 id="srn-selected-title">{selected.caseLabel}</h2><p>{pathway.label} · {selected.stateOrBoard || 'Board / State not specified'}</p></div><span className={`srn-source-state srn-source-state--${sourceState.status}`}>{sourceState.label}</span></div>
        <p className="srn-muted">{sourceState.detail}</p>
        {selected.source?.url && <a href={selected.source.url} target="_blank" rel="noreferrer">{selected.source.authority} official source</a>}
        <h3>Steps and escalation</h3>
        <ol className="srn-steps">{pathway.steps.map((step) => <li key={step}>{step}</li>)}</ol>
        <p className="srn-escalation"><strong>First contact:</strong> {pathway.firstContact}<br/><strong>Escalation:</strong> {pathway.escalation}</p>
        <div className="srn-checklist-heading"><h3>Evidence and follow-up checklist</h3><button type="button" className="srn-secondary" onClick={printChecklist}><ClipboardList size={15} aria-hidden="true"/> Print checklist</button></div>
        <ul className="srn-evidence-list">{checklist.map((item) => <li key={item.id}><label><input type="checkbox"/><span>{item.label}</span></label></li>)}</ul>
        <form className="srn-form" onSubmit={saveChronology}>
          <h3>Request and follow-up chronology</h3>
          <div className="srn-form-grid"><Field label="Date"><input type="date" value={eventDate} onChange={(event) => setEventDate(event.target.value)}/></Field><Field label="Event status"><select value={eventStatus} onChange={(event) => setEventStatus(event.target.value)}><option value="submitted">Submitted</option><option value="acknowledged">Acknowledged</option><option value="follow-up">Follow-up made</option><option value="response-received">Response received</option><option value="closed">Closed</option></select></Field></div>
          <Field label="Event description (max 160 characters)"><input value={eventText} onChange={(event) => setEventText(event.target.value)} maxLength={160} required placeholder="Application submitted to school office"/></Field>
          <Field label="Acknowledgement / diary reference (optional)"><input value={eventReference} onChange={(event) => setEventReference(event.target.value)} maxLength={80}/></Field>
          <button type="submit"><CalendarClock size={15} aria-hidden="true"/> Add chronology entry</button>
        </form>
        {chronology.length > 0 && <div className="srn-timeline"><h3>Saved timeline</h3>{chronology.map((entry) => <article key={entry.id}><time>{new Date(entry.date).toLocaleDateString()}</time><div><strong>{entry.event}</strong><p>{entry.status.replaceAll('-', ' ')} {entry.reference && '· ' + entry.reference}</p></div></article>)}</div>}
      </section>}

      {error && <p className="srn-error" role="alert">{error}</p>}
      {notice && <p className="srn-success" role="status">{notice}</p>}
      {workspace.error && <p className="srn-error" role="alert">{workspace.error}</p>}
      <footer className="srn-footer"><ShieldCheck size={18} aria-hidden="true"/><p>Keep original certificates private and share only what the responsible authority specifically requests. This chronology stays in this browser and is not submitted to a school or board.</p></footer>
    </main>
  );
}
