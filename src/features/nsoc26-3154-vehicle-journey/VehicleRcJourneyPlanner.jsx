import { useMemo, useState } from 'react';
import { CalendarClock, CarFront, ExternalLink, FileCheck2, Info, ShieldCheck } from 'lucide-react';
import {
  buildVehicleChecklist,
  createVehicleReceipt,
  createVehicleTimelineEntry,
  createVehicleTransaction,
  getRtoSourceState,
  readVehicleWorkspace,
  VEHICLE_PATHWAYS,
  writeVehicleWorkspace,
} from './vehicleRcJourneyService';
import './VehicleRcJourneyPlanner.css';

function Field({ label, children }) {
  return <label className="vrj-field"><span>{label}</span>{children}</label>;
}

function TransactionForm({ onSave, onCancel }) {
  const [type, setType] = useState('sale-transfer');
  const [caseLabel, setCaseLabel] = useState('Vehicle transfer case A');
  const [state, setState] = useState('');
  const [rtoName, setRtoName] = useState('Not confirmed');
  const [authority, setAuthority] = useState('');
  const [url, setUrl] = useState('');
  const [checkedAt, setCheckedAt] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const submit = (event) => {
    event.preventDefault();
    const result = createVehicleTransaction({
      type,
      caseLabel,
      state,
      rtoName,
      notes,
      source: url || authority || checkedAt ? { authority, url, checkedAt } : null,
    });
    if (!result.ok) { setError(result.errors.join(' ')); return; }
    onSave(result.transaction);
  };
  return (
    <form className="vrj-form" onSubmit={submit}>
      <div className="vrj-heading"><div><small>Private transaction workspace</small><h3>Start a vehicle registration journey</h3></div><button type="button" className="vrj-secondary" onClick={onCancel}>Close</button></div>
      <p className="vrj-warning">Do not enter a vehicle registration number, chassis number, engine number, OTP, password or full identity document in this workspace.</p>
      <div className="vrj-form-grid">
        <Field label="Transaction type"><select value={type} onChange={(event) => setType(event.target.value)}>{VEHICLE_PATHWAYS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field>
        <Field label="Private case label"><input value={caseLabel} onChange={(event) => setCaseLabel(event.target.value)} maxLength={60} required/></Field>
        <Field label="State / Union Territory"><input value={state} onChange={(event) => setState(event.target.value)} maxLength={80} required/></Field>
        <Field label="Responsible RTO"><input value={rtoName} onChange={(event) => setRtoName(event.target.value)} maxLength={120} required/></Field>
      </div>
      <h4>Official RTO source (optional)</h4>
      <div className="vrj-form-grid">
        <Field label="Transport authority"><input value={authority} onChange={(event) => setAuthority(event.target.value)} maxLength={120}/></Field>
        <Field label="Official source URL"><input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://"/></Field>
        <Field label="Last checked"><input type="date" value={checkedAt} onChange={(event) => setCheckedAt(event.target.value)}/></Field>
      </div>
      <Field label="Private notes (max 400 characters)"><textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={400} rows={2}/></Field>
      {error && <p className="vrj-error" role="alert">{error}</p>}
      <button type="submit">Save private journey</button>
    </form>
  );
}

export default function VehicleRcJourneyPlanner() {
  const [workspace, setWorkspace] = useState(() => readVehicleWorkspace());
  const [panel, setPanel] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [event, setEvent] = useState('');
  const [eventStatus, setEventStatus] = useState('submitted');
  const [receiptReference, setReceiptReference] = useState('');
  const [receiptDescription, setReceiptDescription] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const selected = workspace.transactions.find((item) => item.id === selectedId) || null;
  const pathway = selected ? VEHICLE_PATHWAYS.find((item) => item.value === selected.type) : null;
  const sourceState = selected ? getRtoSourceState(selected.source) : null;
  const timeline = useMemo(() => workspace.timeline.filter((item) => item.transactionId === selectedId), [workspace.timeline, selectedId]);
  const receipts = useMemo(() => workspace.receipts.filter((item) => item.transactionId === selectedId), [workspace.receipts, selectedId]);

  const persist = (next, message) => {
    setWorkspace(next);
    const result = writeVehicleWorkspace(next);
    setError(result.ok ? '' : result.message);
    setNotice(message);
  };

  const saveTransaction = (transaction) => {
    persist({ ...workspace, transactions: [transaction, ...workspace.transactions] }, 'Private vehicle journey saved in this browser.');
    setSelectedId(transaction.id);
    setPanel('');
  };

  const saveTimeline = (eventObject) => {
    eventObject.preventDefault();
    const result = createVehicleTimelineEntry({ transactionId: selectedId, date, event, status: eventStatus });
    if (!result.ok) { setError(result.error); return; }
    persist({ ...workspace, timeline: [result.entry, ...workspace.timeline] }, 'Application status event saved locally.');
    setEvent('');
  };

  const saveReceipt = (eventObject) => {
    eventObject.preventDefault();
    const result = createVehicleReceipt({ transactionId: selectedId, date, reference: receiptReference, description: receiptDescription });
    if (!result.ok) { setError(result.error); return; }
    persist({ ...workspace, receipts: [result.receipt, ...workspace.receipts] }, 'Receipt / acknowledgement reference saved privately.');
    setReceiptReference('');
    setReceiptDescription('');
  };

  const checklist = selected ? buildVehicleChecklist(selected.type) : [];

  return (
    <main className="vrj-page">
      <header className="vrj-hero"><small>NSOC26 · Vehicle registration services</small><h1>Vehicle Ownership Transfer and Registration-Certificate Correction Journey Planner</h1><p>Choose the correct RTO transaction route and keep a private checklist, follow-up chronology and receipt log.</p><div className="vrj-warning"><Info size={18} aria-hidden="true"/><span>RTO forms, fees and requirements differ by State and transaction. No current RTO fee or form database is preloaded; confirm each detail on the official transport portal.</span></div></header>

      <section className="vrj-panel" aria-labelledby="vrj-official-title"><div className="vrj-heading"><div><small>Official service portal</small><h2 id="vrj-official-title">Parivahan services</h2></div><CarFront size={22} aria-hidden="true"/></div><p>Use the official Parivahan portal for vehicle-related services and the relevant State transport department / RTO for local process questions.</p><a href="https://parivahan.gov.in/" target="_blank" rel="noreferrer">Open Parivahan portal <ExternalLink size={14} aria-hidden="true"/></a></section>

      <section className="vrj-panel" aria-labelledby="vrj-pathways-title"><div className="vrj-heading"><div><small>Separate transaction pathways</small><h2 id="vrj-pathways-title">Choose a journey type</h2></div><button type="button" onClick={() => setPanel('new')}>Start a journey</button></div><div className="vrj-pathway-grid">{VEHICLE_PATHWAYS.map((item) => <article key={item.value}><h3>{item.label}</h3><p>{item.purpose}</p><button type="button" className="vrj-secondary" onClick={() => setPanel('new')}>Create case</button></article>)}</div></section>

      {panel === 'new' && <section className="vrj-panel"><TransactionForm onSave={saveTransaction} onCancel={() => setPanel('')}/></section>}

      <section className="vrj-panel" aria-labelledby="vrj-cases-title"><div className="vrj-heading"><div><small>Private local cases</small><h2 id="vrj-cases-title">My vehicle journeys</h2></div><FileCheck2 size={22} aria-hidden="true"/></div>{workspace.transactions.length ? <div className="vrj-case-list">{workspace.transactions.map((item) => <button type="button" className={selectedId === item.id ? 'is-selected' : ''} key={item.id} onClick={() => setSelectedId(item.id)}><strong>{item.caseLabel}</strong><span>{VEHICLE_PATHWAYS.find((entry) => entry.value === item.type)?.label}</span><small>{item.state} · {item.rtoName}</small></button>)}</div> : <p className="vrj-empty">No vehicle journeys saved. Start a transaction to generate a checklist.</p>}</section>

      {selected && pathway && <section className="vrj-panel" aria-labelledby="vrj-selected-title">
        <div className="vrj-heading"><div><small>Selected transaction</small><h2 id="vrj-selected-title">{selected.caseLabel}</h2><p>{pathway.label} · {selected.state} · {selected.rtoName}</p></div><span className={`vrj-source-state vrj-source-state--${sourceState.status}`}>{sourceState.label}</span></div>
        <p className="vrj-muted">{sourceState.detail}</p>
        {selected.source?.url && <a href={selected.source.url} target="_blank" rel="noreferrer">{selected.source.authority} source</a>}
        <h3>Transaction-specific checklist</h3>
        <ul className="vrj-checklist">{checklist.map((item) => <li key={item}><label><input type="checkbox"/><span>{item}</span></label></li>)}</ul>
        <form className="vrj-form" onSubmit={saveTimeline}><h3>Application status chronology</h3><div className="vrj-form-grid"><Field label="Date"><input type="date" value={date} onChange={(event) => setDate(event.target.value)}/></Field><Field label="Status"><select value={eventStatus} onChange={(event) => setEventStatus(event.target.value)}><option value="submitted">Submitted</option><option value="acknowledged">Acknowledged</option><option value="pending">Pending</option><option value="follow-up">Follow-up</option><option value="approved">Approved</option><option value="rejected">Rejected / clarification requested</option></select></Field></div><Field label="Event note (max 180 characters)"><input value={event} onChange={(event) => setEvent(event.target.value)} maxLength={180} required placeholder="Application acknowledged by RTO"/></Field><button type="submit"><CalendarClock size={15} aria-hidden="true"/> Add status event</button></form>
        <form className="vrj-form" onSubmit={saveReceipt}><h3>Receipt and acknowledgement log</h3><div className="vrj-form-grid"><Field label="Receipt date"><input type="date" value={date} onChange={(event) => setDate(event.target.value)}/></Field><Field label="Receipt / acknowledgement reference"><input value={receiptReference} onChange={(event) => setReceiptReference(event.target.value)} maxLength={80} required/></Field></div><Field label="Description"><input value={receiptDescription} onChange={(event) => setReceiptDescription(event.target.value)} maxLength={180}/></Field><button type="submit">Save receipt reference</button></form>
        {timeline.length > 0 && <div className="vrj-timeline"><h3>Saved status events</h3>{timeline.map((item) => <article key={item.id}><time>{new Date(item.date).toLocaleDateString()}</time><div><strong>{item.status.replaceAll('-', ' ')}</strong><p>{item.event}</p></div></article>)}</div>}
        {receipts.length > 0 && <div className="vrj-timeline"><h3>Saved receipts</h3>{receipts.map((item) => <article key={item.id}><time>{new Date(item.date).toLocaleDateString()}</time><div><strong>{item.reference}</strong><p>{item.description}</p></div></article>)}</div>}
      </section>}

      {error && <p className="vrj-error" role="alert">{error}</p>}
      {notice && <p className="vrj-success" role="status">{notice}</p>}
      {workspace.error && <p className="vrj-error" role="alert">{workspace.error}</p>}
      <footer className="vrj-footer"><ShieldCheck size={18} aria-hidden="true"/><p>Never share OTPs, passwords, full identity documents or vehicle identifiers in this workspace. Use only official RTO / Parivahan channels for payment and application submission.</p></footer>
    </main>
  );
}
