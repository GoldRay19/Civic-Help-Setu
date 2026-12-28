import { useMemo, useState } from 'react';
import { AlertTriangle, CalendarClock, ExternalLink, FileCheck2, CarFront, ShieldCheck, WalletCards } from 'lucide-react';
import {
  getHypothecationCase,
  getHypothecationSafetyNotice,
  getVehicleDeadlineNotice,
  getVehicleFeeNotice,
  getVehicleFormFreshness,
  getVehicleSecurityNotice,
  getVehicleSourcesForTransaction,
  getVehicleState,
  getVehicleStateVariationNotice,
  getVehicleTransaction,
  HYPOTHECATION_CASES,
  VEHICLE_OFFICIAL_SOURCES,
  VEHICLE_RECEIPT_STATUSES,
  VEHICLE_STATES_AND_UTS,
  VEHICLE_SOURCE_CHECKED_AT,
  VEHICLE_TRANSACTIONS,
  VEHICLE_TRANSACTION_PREPARATION,
  VEHICLE_PENDING_ESCALATION,
  validateVehicleReceipt,
  validateVehicleTransactionDraft,
} from './vehicleRcJourneyService';
import './VehicleRCJourneyPlanner.css';

function Panel({ eyebrow, title, children }) {
  return <section className="vrj-panel"><div className="vrj-panel-heading"><div><small>{eyebrow}</small><h2>{title}</h2></div></div>{children}</section>;
}

function Field({ label, children }) {
  return <label className="vrj-field"><span>{label}</span>{children}</label>;
}

export default function VehicleRCJourneyPlanner() {
  const [transactionId, setTransactionId] = useState('sale-within-state');
  const [stateId, setStateId] = useState('uttar-pradesh');
  const [rtoName, setRtoName] = useState('');
  const [vehicleClass, setVehicleClass] = useState('private-lmv');
  const [referenceAlias, setReferenceAlias] = useState('');
  const [privateNote, setPrivateNote] = useState('');
  const [draft, setDraft] = useState(null);
  const [draftErrors, setDraftErrors] = useState([]);
  const [hypothecationCase, setHypothecationCase] = useState('loan-active');
  const [receiptForm, setReceiptForm] = useState({ date: new Date().toISOString().slice(0, 10), rtoName: '', status: 'submitted', alias: '', note: '' });
  const [receiptErrors, setReceiptErrors] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const transaction = getVehicleTransaction(transactionId);
  const state = getVehicleState(stateId);
  const sources = useMemo(() => getVehicleSourcesForTransaction(transactionId), [transactionId]);
  const specialCase = getHypothecationCase(hypothecationCase);

  const createDraft = (event) => {
    event.preventDefault();
    const result = validateVehicleTransactionDraft({ stateId, transactionId, rtoName, vehicleClass, referenceAlias, privateNote });
    if (!result.ok) {
      setDraftErrors(result.errors);
      setDraft(null);
      return;
    }
    setDraft(result.draft);
    setDraftErrors([]);
  };

  const addReceipt = (event) => {
    event.preventDefault();
    const result = validateVehicleReceipt({ ...receiptForm, transactionId });
    if (!result.ok) {
      setReceiptErrors(result.errors);
      return;
    }
    setReceipts((current) => [...current, result.receipt]);
    setReceiptErrors([]);
    setReceiptForm((current) => ({ ...current, alias: '', note: '' }));
  };

  const downloadChecklist = () => {
    const lines = [
      'Vehicle RC transaction preparation checklist',
      'Transaction: ' + transaction.title,
      'State / UT: ' + state.name,
      'RTO: ' + (rtoName || 'To be confirmed'),
      'Forms: ' + transaction.forms.join(', '),
      '',
      ...transaction.checklist.map((item) => '[ ] ' + item),
      '',
      'Official VAHAN portal: https://vahan.parivahan.gov.in/vahanservice/',
      'Do not include OTP, password, full vehicle registration, chassis or engine number in this export.',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'vehicle-rc-transaction-checklist.txt';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const downloadReceipts = () => {
    const lines = [
      'Vehicle RC non-identifying receipt log',
      'Generated: ' + new Date().toISOString(),
      '',
      'Date | Transaction | RTO | Status | Private alias | Note',
      ...receipts.map((item) => [
        item.date,
        getVehicleTransaction(item.transactionId)?.title,
        item.rtoName,
        item.status,
        item.alias,
        item.note,
      ].map((value) => String(value).replace(/[|\r\n]/g, ' ')).join(' | ')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'vehicle-rc-receipt-log.txt';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="vrj-page">
      <header className="vrj-hero">
        <div className="vrj-kicker"><CarFront size={16}/> NSOC26 · Vehicle registration services</div>
        <h1>Vehicle Ownership Transfer and Registration-Certificate Correction Journey Planner</h1>
        <p>Choose the correct RTO transaction, review the applicable forms and documents, understand hypothecation edge cases and track acknowledgements without entering vehicle identifiers or credentials in this workspace.</p>
        <div className="vrj-security"><ShieldCheck size={19}/><p>{getVehicleSecurityNotice()}</p></div>
      </header>

      <Panel eyebrow="Step 1 · Select the transaction" title="Different RC changes use different forms">
        <div className="vrj-transaction-grid">{VEHICLE_TRANSACTIONS.map((item) => <button type="button" key={item.id} className={transactionId === item.id ? 'vrj-transaction vrj-transaction--active' : 'vrj-transaction'} onClick={() => setTransactionId(item.id)} aria-pressed={transactionId === item.id}>
          <strong>{item.title}</strong><span>{item.forms.join(' · ')}</span>
        </button>)}</div>
        <div className="vrj-transaction-detail">
          <strong>Applicable forms</strong><p>{transaction.forms.join(', ')}</p>
          <strong>Responsible authority</strong><p>{transaction.responsible}</p>
          <strong>Published timeline</strong><p>{getVehicleDeadlineNotice(transactionId)}</p>
          <h3>Transaction-specific checklist</h3>
          <ol>{transaction.checklist.map((item) => <li key={item}>{item}</li>)}</ol>
          <button type="button" className="vrj-button" onClick={downloadChecklist}><FileCheck2 size={15}/> Download this checklist</button>
        </div>
      </Panel>

      <Panel eyebrow="Step 2 · State and RTO" title="Confirm service availability for the correct jurisdiction">
        <p className="vrj-muted">{getVehicleStateVariationNotice()}</p>
        <div className="vrj-form-grid">
          <Field label="State / Union Territory"><select value={stateId} onChange={(event) => setStateId(event.target.value)}>{VEHICLE_STATES_AND_UTS.map((name) => <option key={name} value={name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}>{name}</option>)}</select></Field>
          <Field label="RTO / Registering Authority"><input required maxLength={120} value={rtoName} onChange={(event) => setRtoName(event.target.value)} placeholder="Enter the RTO name shown on the RC / official directory"/></Field>
          <Field label="Vehicle class"><select value={vehicleClass} onChange={(event) => setVehicleClass(event.target.value)}><option value="motorcycle">Motorcycle</option><option value="private-lmv">Private light motor vehicle</option><option value="transport-lmv">Transport light motor vehicle</option><option value="goods-vehicle">Goods vehicle</option><option value="passenger-vehicle">Passenger vehicle</option><option value="other">Other</option></select></Field>
        </div>
        <div className="vrj-state-note"><strong>{state.name}</strong><p>{state.note}</p><a href={state.portalUrl} target="_blank" rel="noreferrer">Open VAHAN portal <ExternalLink size={13}/></a></div>
      </Panel>

      <Panel eyebrow="Step 3 · Hypothecation edge cases" title="Check the financier status before filing Form 35">
        <p className="vrj-muted">{getHypothecationSafetyNotice()}</p>
        <Field label="Financier / loan situation"><select value={hypothecationCase} onChange={(event) => setHypothecationCase(event.target.value)}>{HYPOTHECATION_CASES.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></Field>
        <div className="vrj-special-case"><strong>{specialCase.title}</strong><p>{specialCase.outcome}</p></div>
      </Panel>

      <Panel eyebrow="Step 4 · Fee and official forms" title="Use current Parivahan forms and the live VAHAN fee panel">
        <div className="vrj-fee-note"><WalletCards size={19}/><p>{getVehicleFeeNotice()}</p></div>
        <div className="vrj-source-list">{sources.map((source) => {
          const freshness = getVehicleFormFreshness(source);
          return <article key={source.id}>
            <div><strong>{source.title}</strong><p>{source.summary}</p><small>{freshness.label} · checked {VEHICLE_SOURCE_CHECKED_AT}</small></div>
            <a href={source.url} target="_blank" rel="noreferrer">Open official source <ExternalLink size={13}/></a>
          </article>;
        })}</div>
        <a className="vrj-primary-link" href="https://vahan.parivahan.gov.in/vahanservice/" target="_blank" rel="noreferrer">Open VAHAN 4.0 to check service, fee and appointment <ExternalLink size={14}/></a>
      </Panel>

      <Panel eyebrow="Step 5 · Prepare a local transaction draft" title="Create a non-identifying checklist record">
        <p className="vrj-muted">Do not enter the registration number, chassis / engine number, VIN, OTP, password, Aadhaar, PAN or full identity details. The draft stays in page memory and is not submitted to VAHAN.</p>
        <form className="vrj-form" onSubmit={createDraft}>
          <div className="vrj-form-grid">
            <Field label="Private reference alias (optional)"><input maxLength={40} value={referenceAlias} onChange={(event) => setReferenceAlias(event.target.value)} placeholder="e.g. family car transfer"/></Field>
          </div>
          <Field label="Non-identifying private note (optional)"><textarea rows={2} maxLength={240} value={privateNote} onChange={(event) => setPrivateNote(event.target.value)} placeholder="e.g. Need to confirm the financier NOC requirement with the RTO."/></Field>
          {draftErrors.length > 0 && <ul className="vrj-errors" role="alert">{draftErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="vrj-button">Create transaction draft</button>
        </form>
        {draft && <article className="vrj-draft"><strong>{transaction.title}</strong><span>{state.name} · {draft.rtoName} · {draft.vehicleClass}</span><p>{draft.referenceAlias || 'No private alias'} {draft.privateNote && '— ' + draft.privateNote}</p><small>{draft.notice}</small></article>}
      </Panel>

      <Panel eyebrow="Step 6 · Acknowledgement and status" title="Track receipts and pending application follow-up">
        <p className="vrj-muted">Record only a private alias and non-identifying status. Keep the official application number, vehicle number and receipt images in your own secure records.</p>
        <form className="vrj-form" onSubmit={addReceipt}>
          <div className="vrj-form-grid">
            <Field label="Receipt / status date"><input type="date" required value={receiptForm.date} onChange={(event) => setReceiptForm((current) => ({ ...current, date: event.target.value }))}/></Field>
            <Field label="RTO / Registering Authority"><input required maxLength={120} value={receiptForm.rtoName} onChange={(event) => setReceiptForm((current) => ({ ...current, rtoName: event.target.value }))}/></Field>
            <Field label="Application status"><select value={receiptForm.status} onChange={(event) => setReceiptForm((current) => ({ ...current, status: event.target.value }))}>{VEHICLE_RECEIPT_STATUSES.map((status) => <option key={status} value={status}>{status.replace(/-/g, ' ')}</option>)}</select></Field>
            <Field label="Private alias (optional)"><input maxLength={40} value={receiptForm.alias} onChange={(event) => setReceiptForm((current) => ({ ...current, alias: event.target.value }))}/></Field>
          </div>
          <Field label="Non-identifying follow-up note"><textarea rows={2} maxLength={240} value={receiptForm.note} onChange={(event) => setReceiptForm((current) => ({ ...current, note: event.target.value }))} placeholder="e.g. RTO requested an updated insurance copy."/></Field>
          {receiptErrors.length > 0 && <ul className="vrj-errors" role="alert">{receiptErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="vrj-button"><FileCheck2 size={15}/> Add receipt / status entry</button>
        </form>
        {receipts.length > 0 && <div className="vrj-receipt-heading"><h3>Receipt log ({receipts.length})</h3><button type="button" className="vrj-button vrj-button--quiet" onClick={downloadReceipts}>Export log</button></div>}
        {receipts.map((item) => <article className="vrj-receipt" key={item.id}><time dateTime={item.date}>{item.date}</time><div><strong>{item.rtoName}</strong><span>{getVehicleTransaction(item.transactionId)?.title} · {item.status.replace(/-/g, ' ')}</span>{item.note && <p>{item.note}</p>}</div><button type="button" className="vrj-remove" onClick={() => setReceipts((current) => current.filter((receipt) => receipt.id !== item.id))}>Remove</button></article>)}
        <h3>Pending application escalation</h3>
        <ol className="vrj-escalation-list">{VEHICLE_PENDING_ESCALATION.map((item) => <li key={item}>{item}</li>)}</ol>
      </Panel>

      <footer className="vrj-footer"><ShieldCheck size={18}/><p>This planner is an informational aid. The live VAHAN portal, the relevant State Transport Department and the registering RTO determine current service availability, evidence, fees, appointments and approval. This page does not access a vehicle record or submit an application.</p></footer>
    </main>
  );
}
