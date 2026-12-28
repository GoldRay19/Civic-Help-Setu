import { useMemo, useState } from 'react';
import { AlertTriangle, CalendarDays, ClipboardCheck, ExternalLink, FileCheck2, MapPin, Recycle, ShieldCheck, Trash2 } from 'lucide-react';
import {
  CDW_FACILITY_ROLES,
  CDW_MATERIALS,
  CDW_OFFICIAL_SOURCES,
  CDW_PREPARATION_CHECKLIST,
  CDW_SEGREGATION_GUIDANCE,
  CDW_ILLEGAL_DUMPING_STEPS,
  createCdwCorrection,
  deduplicateCdwFacilities,
  filterCdwFacilities,
  getCdwFacilityStatus,
  getCdwFacilitySummary,
  getCdwFeeDisplay,
  getCdwFeeNotice,
  getCdwFeeStatus,
  getCdwHazardNotice,
  getCdwBookingNotice,
  getCdwReceiptNotice,
  getCdwRulesNotice,
  validateCdwBooking,
  validateCdwFacility,
  validateCdwFee,
  validateCdwReceipt,
} from './cdwBookingService';
import './CDWWasteBookingDirectory.css';

const EMPTY_FACILITY = {
  name: '',
  operator: '',
  roleId: 'collection-point',
  city: '',
  state: '',
  address: '',
  sourceUrl: '',
  materials: [],
  notes: '',
};

function Panel({ eyebrow, title, children }) {
  return <section className="cdw-panel"><div className="cdw-panel-heading"><div><small>{eyebrow}</small><h2>{title}</h2></div></div>{children}</section>;
}

function Field({ label, children, hint }) {
  return <label className="cdw-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export default function CDWWasteBookingDirectory() {
  const [facilities, setFacilities] = useState([]);
  const [fees, setFees] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [facilityForm, setFacilityForm] = useState(EMPTY_FACILITY);
  const [facilityErrors, setFacilityErrors] = useState([]);
  const [facilityNotice, setFacilityNotice] = useState('');
  const [feeForm, setFeeForm] = useState({ facilityId: '', amount: '', currency: 'INR', unit: 'per-trip', effectiveFrom: '', effectiveTo: '', sourceUrl: '' });
  const [feeErrors, setFeeErrors] = useState([]);
  const [bookingForm, setBookingForm] = useState({ date: '', facilityId: '', materialId: 'concrete', quantity: '1', unit: 'trips', address: '', contactMethod: 'portal', notes: '' });
  const [bookingErrors, setBookingErrors] = useState([]);
  const [receiptForm, setReceiptForm] = useState({ bookingId: '', handoverDate: new Date().toISOString().slice(0, 10), reference: '', facilityName: '', quantity: '', unit: 'trips' });
  const [receiptErrors, setReceiptErrors] = useState([]);
  const [filters, setFilters] = useState({ city: '', state: '', roleId: '', materialId: '', status: '', query: '' });
  const [correctionForm, setCorrectionForm] = useState({ facilityName: '', issueType: 'closed', sourceUrl: '', details: '' });
  const [correctionErrors, setCorrectionErrors] = useState([]);
  const [correctionDraft, setCorrectionDraft] = useState(null);

  const uniqueFacilities = useMemo(() => deduplicateCdwFacilities(facilities), [facilities]);
  const visibleFacilities = useMemo(() => filterCdwFacilities(uniqueFacilities, filters), [uniqueFacilities, filters]);
  const summary = getCdwFacilitySummary(uniqueFacilities);

  const updateFacility = (key, value) => setFacilityForm((current) => ({ ...current, [key]: value }));
  const updateFee = (key, value) => setFeeForm((current) => ({ ...current, [key]: value }));
  const updateBooking = (key, value) => setBookingForm((current) => ({ ...current, [key]: value }));
  const updateReceipt = (key, value) => setReceiptForm((current) => ({ ...current, [key]: value }));
  const updateCorrection = (key, value) => setCorrectionForm((current) => ({ ...current, [key]: value }));

  const toggleMaterial = (materialId) => setFacilityForm((current) => {
    const selected = new Set(current.materials);
    if (selected.has(materialId)) selected.delete(materialId);
    else selected.add(materialId);
    return { ...current, materials: [...selected] };
  });

  const addFacility = (event) => {
    event.preventDefault();
    const result = validateCdwFacility({ ...facilityForm, status: 'unverified' });
    if (!result.ok) {
      setFacilityErrors(result.errors);
      setFacilityNotice('');
      return;
    }
    setFacilities((current) => [...current, result.facility]);
    setFacilityForm(EMPTY_FACILITY);
    setFacilityErrors([]);
    setFacilityNotice('Candidate added as unverified. Confirm designation / registration with the relevant local authority.');
  };

  const addFee = (event) => {
    event.preventDefault();
    const result = validateCdwFee(feeForm);
    if (!result.ok) {
      setFeeErrors(result.errors);
      return;
    }
    setFees((current) => [...current, result.fee]);
    setFeeErrors([]);
    setFeeForm({ facilityId: feeForm.facilityId, amount: '', currency: 'INR', unit: 'per-trip', effectiveFrom: '', effectiveTo: '', sourceUrl: '' });
  };

  const createBooking = (event) => {
    event.preventDefault();
    const result = validateCdwBooking(bookingForm);
    if (!result.ok) {
      setBookingErrors(result.errors);
      return;
    }
    setBookings((current) => [...current, result.booking]);
    setBookingErrors([]);
    setBookingForm((current) => ({ ...current, address: '', notes: '' }));
  };

  const addReceipt = (event) => {
    event.preventDefault();
    const result = validateCdwReceipt(receiptForm);
    if (!result.ok) {
      setReceiptErrors(result.errors);
      return;
    }
    setReceipts((current) => [...current, result.receipt]);
    setReceiptErrors([]);
    setReceiptForm((current) => ({ ...current, reference: '', facilityName: '', quantity: '' }));
  };

  const buildCorrection = (event) => {
    event.preventDefault();
    const result = createCdwCorrection(correctionForm);
    if (!result.ok) {
      setCorrectionErrors(result.errors);
      setCorrectionDraft(null);
      return;
    }
    setCorrectionDraft(result.draft);
    setCorrectionErrors([]);
  };

  const exportReceipts = () => {
    const lines = [
      'C&D waste handover receipts',
      'Generated: ' + new Date().toISOString(),
      'Date | Facility | Reference | Quantity | Unit',
      ...receipts.map((item) => [item.handoverDate, item.facilityName, item.reference, item.quantity, item.unit].map((value) => String(value).replace(/[|\r\n]/g, ' ')).join(' | ')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'cdw-handover-receipts.txt';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="cdw-page">
      <header className="cdw-hero">
        <div className="cdw-kicker"><Recycle size={16} aria-hidden="true"/> NSOC26 · Municipal waste services</div>
        <h1>Construction and Demolition Waste Collection Booking Rules and Authorized Facility Directory</h1>
        <p>Understand the current national rules, identify the responsible local authority, prepare a lawful collection or drop-off request, verify facility conditions and retain handover proof.</p>
        <div className="cdw-alert"><AlertTriangle size={19} aria-hidden="true"/><p>{getCdwRulesNotice()}</p></div>
      </header>

      <Panel eyebrow="Current legal framework" title="Use the 2025 Rules — not superseded 2016 guidance">
        <p className="cdw-muted">The current framework covers construction, demolition, remodelling, renovation and repair. It introduces EPR, designated collection points, intermediate storage facilities, registered recyclers, a central portal and processed-waste utilization targets.</p>
        <div className="cdw-source-grid">{CDW_OFFICIAL_SOURCES.map((source) => <article className="cdw-source-card" key={source.id}>
          <strong>{source.title}</strong><p>{source.summary}</p><small>Official link checked {source.checkedAt}</small>
          <a href={source.url} target="_blank" rel="noreferrer">Open official source <ExternalLink size={13} aria-hidden="true"/></a>
        </article>)}</div>
      </Panel>

      <Panel eyebrow="Identify the service provider" title="Facility roles and local authority responsibilities">
        <div className="cdw-role-grid">{CDW_FACILITY_ROLES.map((role) => <article key={role.id} className="cdw-role-card">
          <strong>{role.title}</strong><p>{role.description}</p><small>{role.verify}</small>
        </article>)}</div>
        <div className="cdw-alert cdw-alert--neutral"><MapPin size={18} aria-hidden="true"/><p>Rules and collection arrangements are implemented locally. Confirm the municipality, panchayat or development authority responsible for the project address. The portal does not assume a city or fabricate a facility list.</p></div>
      </Panel>

      <Panel eyebrow="Local facility candidates" title="Filter or add an official-source facility listing">
        <p className="cdw-muted">The directory starts empty. Add only facilities backed by a local authority or CPCB public source. User-added candidates remain unverified; the feature does not claim to provide a live geo-tagged facility feed.</p>
        <div className="cdw-stat-row">
          <div><strong>{summary.total}</strong><span>Candidates</span></div>
          <div><strong>{summary.verified}</strong><span>Marked verified</span></div>
          <div><strong>{summary.unverified}</strong><span>Unverified</span></div>
          <div><strong>{summary.closed}</strong><span>Closed</span></div>
        </div>
        <div className="cdw-filter-grid">
          <Field label="Search facility / area"><input value={filters.query} onChange={(event) => setFilters((current) => ({ ...current, query: event.target.value }))}/></Field>
          <Field label="City / local-body area"><input value={filters.city} onChange={(event) => setFilters((current) => ({ ...current, city: event.target.value }))} placeholder="Exact city name"/></Field>
          <Field label="State / union territory"><input value={filters.state} onChange={(event) => setFilters((current) => ({ ...current, state: event.target.value }))}/></Field>
          <Field label="Facility role"><select value={filters.roleId} onChange={(event) => setFilters((current) => ({ ...current, roleId: event.target.value }))}><option value="">All roles</option>{CDW_FACILITY_ROLES.map((role) => <option key={role.id} value={role.id}>{role.title}</option>)}</select></Field>
          <Field label="Material"><select value={filters.materialId} onChange={(event) => setFilters((current) => ({ ...current, materialId: event.target.value }))}><option value="">All materials</option>{CDW_MATERIALS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
          <Field label="Status"><select value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}><option value="">All statuses</option><option value="verified">Verified</option><option value="unverified">Unverified</option><option value="closed">Closed</option><option value="disputed">Disputed</option></select></Field>
        </div>
        <div className="cdw-facility-list">
          {visibleFacilities.length === 0 ? <div className="cdw-empty"><MapPin size={23}/><strong>No matching candidate facilities</strong><span>Check the official CPCB portal or add a candidate from a verified local authority page.</span></div> : visibleFacilities.map((facility) => {
            const role = CDW_FACILITY_ROLES.find((item) => item.id === facility.roleId);
            const status = getCdwFacilityStatus(facility);
            return <article className="cdw-facility-card" key={facility.id}>
              <div className="cdw-facility-top"><div><h3>{facility.name}</h3><small>{facility.city}, {facility.state} · {role?.title}</small></div><span className={'cdw-status cdw-status--' + status.status}>{status.label}</span></div>
              <p>{facility.operator} · {facility.address}</p>
              <p className="cdw-muted">Accepted materials: {facility.materials.map((id) => CDW_MATERIALS.find((item) => item.id === id)?.label).filter(Boolean).join(', ')}</p>
              <a href={facility.sourceUrl} target="_blank" rel="noreferrer">Check submitted official source <ExternalLink size={13}/></a>
              <button type="button" className="cdw-button cdw-button--quiet" onClick={() => setFacilities((current) => current.filter((item) => item.id !== facility.id))}><Trash2 size={14}/> Remove candidate</button>
            </article>;
          })}
        </div>
        <form className="cdw-form" onSubmit={addFacility}>
          <h3>Add candidate facility</h3>
          <div className="cdw-form-grid">
            <Field label="Facility / collection point name"><input required value={facilityForm.name} onChange={(event) => updateFacility('name', event.target.value)} maxLength={140}/></Field>
            <Field label="Local authority / legal operator"><input required value={facilityForm.operator} onChange={(event) => updateFacility('operator', event.target.value)} maxLength={140}/></Field>
            <Field label="Facility role"><select value={facilityForm.roleId} onChange={(event) => updateFacility('roleId', event.target.value)}>{CDW_FACILITY_ROLES.map((role) => <option key={role.id} value={role.id}>{role.title}</option>)}</select></Field>
            <Field label="City / local-body area"><input required value={facilityForm.city} onChange={(event) => updateFacility('city', event.target.value)} maxLength={100}/></Field>
            <Field label="State / union territory"><input required value={facilityForm.state} onChange={(event) => updateFacility('state', event.target.value)} maxLength={80}/></Field>
            <Field label="Public facility address"><input required value={facilityForm.address} onChange={(event) => updateFacility('address', event.target.value)} maxLength={240}/></Field>
            <Field label="Official source URL"><input required type="url" placeholder="https://..." value={facilityForm.sourceUrl} onChange={(event) => updateFacility('sourceUrl', event.target.value)}/></Field>
          </div>
          <fieldset className="cdw-material-fieldset"><legend>Materials accepted</legend><div className="cdw-material-grid">{CDW_MATERIALS.map((item) => <label key={item.id}><input type="checkbox" checked={facilityForm.materials.includes(item.id)} onChange={() => toggleMaterial(item.id)}/><span><strong>{item.label}</strong><small>{item.description}</small></span></label>)}</div></fieldset>
          <Field label="Additional notes (optional)"><textarea rows={2} maxLength={240} value={facilityForm.notes} onChange={(event) => updateFacility('notes', event.target.value)}/></Field>
          {facilityErrors.length > 0 && <ul className="cdw-errors" role="alert">{facilityErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="cdw-button">Add unverified candidate</button>
          {facilityNotice && <p className="cdw-success" role="status">{facilityNotice}</p>}
        </form>
      </Panel>

      <Panel eyebrow="Charges and limits" title="Record only notified fees with effective dates">
        <p className="cdw-muted">{getCdwFeeNotice()}</p>
        <form className="cdw-form" onSubmit={addFee}>
          <div className="cdw-form-grid">
            <Field label="Facility candidate"><select required value={feeForm.facilityId} onChange={(event) => updateFee('facilityId', event.target.value)}><option value="">Choose facility</option>{uniqueFacilities.map((facility) => <option key={facility.id} value={facility.id}>{facility.name} — {facility.city}</option>)}</select></Field>
            <Field label="Notified charge (₹)"><input required type="number" min="0" step="0.01" value={feeForm.amount} onChange={(event) => updateFee('amount', event.target.value)}/></Field>
            <Field label="Fee unit"><select value={feeForm.unit} onChange={(event) => updateFee('unit', event.target.value)}><option value="per-trip">Per trip</option><option value="per-tonne">Per tonne</option><option value="per-kg">Per kg</option><option value="per-cubic-metre">Per cubic metre</option><option value="per-item">Per item</option><option value="flat">Flat fee</option></select></Field>
            <Field label="Effective from"><input required type="date" value={feeForm.effectiveFrom} onChange={(event) => updateFee('effectiveFrom', event.target.value)}/></Field>
            <Field label="Effective to (optional)"><input type="date" value={feeForm.effectiveTo} onChange={(event) => updateFee('effectiveTo', event.target.value)}/></Field>
            <Field label="Official fee notice / tariff URL"><input required type="url" placeholder="https://..." value={feeForm.sourceUrl} onChange={(event) => updateFee('sourceUrl', event.target.value)}/></Field>
          </div>
          {feeErrors.length > 0 && <ul className="cdw-errors" role="alert">{feeErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="cdw-button">Add unverified fee record</button>
        </form>
        <div className="cdw-fee-list">{fees.length === 0 ? <p className="cdw-empty-text">No fee schedule has been entered. Check the relevant local authority tariff before booking.</p> : fees.map((fee) => {
          const facility = uniqueFacilities.find((item) => item.id === fee.facilityId);
          const status = getCdwFeeStatus(fee);
          return <article key={fee.id}><div><strong>{facility?.name || 'Unknown facility'}</strong><p>{getCdwFeeDisplay(fee)}</p><small>{status.label}</small></div><a href={fee.sourceUrl} target="_blank" rel="noreferrer">Fee source <ExternalLink size={13}/></a></article>;
        })}</div>
      </Panel>

      <Panel eyebrow="Prepare a collection request" title="Booking preparation — not an actual reservation">
        <p className="cdw-muted">{getCdwBookingNotice()}</p>
        <form className="cdw-form" onSubmit={createBooking}>
          <div className="cdw-form-grid">
            <Field label="Requested collection date"><input required type="date" value={bookingForm.date} onChange={(event) => updateBooking('date', event.target.value)}/></Field>
            <Field label="Facility candidate"><select required value={bookingForm.facilityId} onChange={(event) => updateBooking('facilityId', event.target.value)}><option value="">Choose a candidate</option>{uniqueFacilities.map((facility) => <option key={facility.id} value={facility.id}>{facility.name} — {facility.city}</option>)}</select></Field>
            <Field label="Material category"><select value={bookingForm.materialId} onChange={(event) => updateBooking('materialId', event.target.value)}>{CDW_MATERIALS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
            <Field label="Estimated quantity"><input required type="number" min="0.01" step="0.01" value={bookingForm.quantity} onChange={(event) => updateBooking('quantity', event.target.value)}/></Field>
            <Field label="Quantity unit"><select value={bookingForm.unit} onChange={(event) => updateBooking('unit', event.target.value)}><option value="kg">Kilograms</option><option value="tonnes">Tonnes</option><option value="cubic-metres">Cubic metres</option><option value="trips">Trips</option><option value="bags">Bags</option></select></Field>
            <Field label="Project collection address"><input required value={bookingForm.address} onChange={(event) => updateBooking('address', event.target.value)} maxLength={240}/></Field>
            <Field label="Preferred official contact channel"><select value={bookingForm.contactMethod} onChange={(event) => updateBooking('contactMethod', event.target.value)}><option value="portal">Official portal</option><option value="phone">Published phone number</option><option value="email">Published email</option></select></Field>
          </div>
          <Field label="Non-sensitive notes (optional)"><textarea rows={2} maxLength={240} value={bookingForm.notes} onChange={(event) => updateBooking('notes', event.target.value)}/></Field>
          {bookingErrors.length > 0 && <ul className="cdw-errors" role="alert">{bookingErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="cdw-button"><CalendarDays size={15}/> Prepare booking draft</button>
        </form>
        <div className="cdw-booking-list"><h3>Local booking drafts ({bookings.length})</h3>{bookings.map((booking) => <article key={booking.id}><strong>{CDW_MATERIALS.find((item) => item.id === booking.materialId)?.label}</strong><span>{booking.date} · {booking.quantity} {booking.unit}</span><p>{booking.notice}</p></article>)}</div>
      </Panel>

      <Panel eyebrow="Material segregation and prohibited dumping" title="Prepare the load and use the correct reporting route">
        <div className="cdw-guidance-grid">
          <article><h3>Segregation checklist</h3><ul>{CDW_SEGREGATION_GUIDANCE.map((item) => <li key={item}>{item}</li>)}</ul></article>
          <article><h3>Before collection</h3><ul>{CDW_PREPARATION_CHECKLIST.map((item) => <li key={item}>{item}</li>)}</ul></article>
        </div>
        <div className="cdw-alert cdw-alert--warning"><AlertTriangle size={18}/><p>{getCdwHazardNotice()}</p></div>
        <h3>Report illegal dumping</h3>
        <ol className="cdw-steps">{CDW_ILLEGAL_DUMPING_STEPS.map((item) => <li key={item}>{item}</li>)}</ol>
      </Panel>

      <Panel eyebrow="Handover proof" title="Record the collection or drop-off receipt">
        <p className="cdw-muted">{getCdwReceiptNotice()}</p>
        <form className="cdw-form" onSubmit={addReceipt}>
          <div className="cdw-form-grid">
            <Field label="Booking draft"><select required value={receiptForm.bookingId} onChange={(event) => {
              const booking = bookings.find((item) => item.id === event.target.value);
              updateReceipt('bookingId', event.target.value);
              if (booking) {
                updateReceipt('facilityName', uniqueFacilities.find((item) => item.id === booking.facilityId)?.name || '');
                updateReceipt('quantity', String(booking.quantity));
                updateReceipt('unit', booking.unit);
              }
            }}><option value="">Choose booking draft</option>{bookings.map((item) => <option key={item.id} value={item.id}>{item.date} · {item.materialId}</option>)}</select></Field>
            <Field label="Handover date"><input required type="date" value={receiptForm.handoverDate} onChange={(event) => updateReceipt('handoverDate', event.target.value)}/></Field>
            <Field label="Facility name"><input required value={receiptForm.facilityName} onChange={(event) => updateReceipt('facilityName', event.target.value)}/></Field>
            <Field label="Receipt reference"><input required maxLength={80} value={receiptForm.reference} onChange={(event) => updateReceipt('reference', event.target.value)}/></Field>
            <Field label="Quantity handed over"><input required type="number" min="0.01" step="0.01" value={receiptForm.quantity} onChange={(event) => updateReceipt('quantity', event.target.value)}/></Field>
            <Field label="Unit"><select value={receiptForm.unit} onChange={(event) => updateReceipt('unit', event.target.value)}><option value="kg">Kilograms</option><option value="tonnes">Tonnes</option><option value="cubic-metres">Cubic metres</option><option value="trips">Trips</option><option value="bags">Bags</option></select></Field>
          </div>
          {receiptErrors.length > 0 && <ul className="cdw-errors" role="alert">{receiptErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="cdw-button"><ClipboardCheck size={15}/> Save receipt record</button>
        </form>
        <div className="cdw-receipt-list"><div className="cdw-list-heading"><h3>Session receipts ({receipts.length})</h3><button type="button" className="cdw-button cdw-button--quiet" disabled={!receipts.length} onClick={exportReceipts}><FileCheck2 size={15}/> Export receipts</button></div>
          {receipts.map((receipt) => <article key={receipt.id}><strong>{receipt.facilityName}</strong><span>{receipt.handoverDate} · {receipt.quantity} {receipt.unit} · {receipt.reference}</span></article>)}
        </div>
      </Panel>

      <Panel eyebrow="Directory corrections" title="Report a closed or inaccurate facility listing">
        <form className="cdw-form" onSubmit={buildCorrection}>
          <div className="cdw-form-grid">
            <Field label="Facility name"><input required value={correctionForm.facilityName} onChange={(event) => updateCorrection('facilityName', event.target.value)}/></Field>
            <Field label="Correction type"><select value={correctionForm.issueType} onChange={(event) => updateCorrection('issueType', event.target.value)}><option value="closed">Facility closed</option><option value="wrong-location">Wrong location</option><option value="wrong-materials">Material category incorrect</option><option value="fee-outdated">Fee schedule outdated</option><option value="unauthorised-claim">Authorization claim cannot be verified</option><option value="other">Other factual correction</option></select></Field>
            <Field label="Official source URL (optional)"><input type="url" value={correctionForm.sourceUrl} onChange={(event) => updateCorrection('sourceUrl', event.target.value)}/></Field>
          </div>
          <Field label="Observed facts (10–500 characters)"><textarea required rows={3} maxLength={500} value={correctionForm.details} onChange={(event) => updateCorrection('details', event.target.value)}/></Field>
          {correctionErrors.length > 0 && <ul className="cdw-errors" role="alert">{correctionErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="cdw-button">Prepare correction draft</button>
        </form>
        {correctionDraft && <div className="cdw-correction-draft"><strong>{correctionDraft.facilityName}</strong><p>{correctionDraft.details}</p><small>{correctionDraft.notice}</small></div>}
      </Panel>

      <footer className="cdw-footer"><ShieldCheck size={18}/><p>Charges, quantity limits, collection windows and facility status are local and time-sensitive. Verify them with the responsible local authority and CPCB portal before paying or booking. This page does not book a truck, collect payment or submit an official complaint.</p></footer>
    </main>
  );
}
