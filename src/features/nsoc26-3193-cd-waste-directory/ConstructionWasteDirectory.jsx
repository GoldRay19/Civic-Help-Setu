import { useMemo, useState } from 'react';
import { AlertCircle, FileCheck2, MapPin, Recycle, Search, ShieldCheck, Truck, BookOpen } from 'lucide-react';
import {
  CD_GUIDE_AREAS,
  CD_PERMISSION_SOURCES,
  CD_ROLE_GUIDANCE,
  CD_MATERIALS,
  createBookingChecklist,
  createDumpingReport,
  createFacilityLead,
  createReceipt,
  evaluateFacilityState,
  evaluateFee,
  filterFacilities,
  findFacilityDuplicates,
  getCdwAreaSources,
  getCdwGuideArea,
  resolveCdwServiceArea,
  readWorkspace,
  validateFeeRecord,
  writeWorkspace,
} from './cdWasteDirectoryService';
import './ConstructionWasteDirectory.css';

function Field({ label, children, hint }) {
  return <label className="cdw-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

function FacilityCard({ facility, onSelect }) {
  const state = evaluateFacilityState(facility);
  const fee = facility.fees?.[0] ? evaluateFee(facility.fees[0]) : null;
  return (
    <article className="cdw-facility">
      <header>
        <div><small>Community-submitted lead</small><h3>{facility.name}</h3><p><MapPin size={14} aria-hidden="true"/> {facility.address}, {facility.city}</p></div>
        <span className={`cdw-status cdw-status--${state.status}`}>{state.label}</span>
      </header>
      <div className="cdw-materials">{facility.materials.map((material) => <span key={material}>{CD_MATERIALS.find((item) => item.value === material)?.label || material}</span>)}</div>
      <dl>
        <div><dt>Operating conditions</dt><dd>{facility.operatingConditions || 'Not published'}</dd></div>
        <div><dt>Quantity limit</dt><dd>{facility.quantityLimit || 'Not published'}</dd></div>
        <div><dt>Booking instructions</dt><dd>{facility.bookingInstructions || 'Confirm with the responsible local body'}</dd></div>
        <div><dt>Notified fee</dt><dd>{fee ? fee.status === 'current' ? `${facility.fees[0].currency} ${facility.fees[0].amount} / ${facility.fees[0].unit}` : fee.label : 'Not published'}</dd></div>
      </dl>
      <p className="cdw-source-note">{facility.source?.publisher || 'No official source attached'} · {facility.source?.checkedAt || 'Not verified'}</p>
      <p className="cdw-warning">A community lead is not an authority-approved facility listing. Confirm status, accepted materials, fee and booking availability before travel.</p>
      <button type="button" onClick={() => onSelect(facility.id)}>Prepare booking checklist / receipt</button>
    </article>
  );
}

function FacilityForm({ onSave, onCancel }) {
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [materials, setMaterials] = useState([]);
  const [status, setStatus] = useState('unknown');
  const [bookingInstructions, setBookingInstructions] = useState('');
  const [operatingConditions, setOperatingConditions] = useState('');
  const [quantityLimit, setQuantityLimit] = useState('');
  const [publisher, setPublisher] = useState('');
  const [url, setUrl] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [checkedAt, setCheckedAt] = useState('');
  const [feeAmount, setFeeAmount] = useState('');
  const [feeCurrency, setFeeCurrency] = useState('INR');
  const [feeUnit, setFeeUnit] = useState('per trip');
  const [feeError, setFeeError] = useState('');
  const [error, setError] = useState('');

  const toggleMaterial = (value) => setMaterials((current) => current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);

  const submit = (event) => {
    event.preventDefault();
    const hasSource = Boolean(publisher || url || effectiveFrom || checkedAt);
    const source = hasSource ? { publisher, url, effectiveFrom, checkedAt } : null;
    const fees = [];
    if (feeAmount !== '') {
      const fee = { amount: Number(feeAmount), currency: feeCurrency, unit: feeUnit, source };
      const feeErrors = validateFeeRecord(fee);
      if (feeErrors.length) {
        setFeeError(feeErrors.join(' '));
        return;
      }
      fees.push(fee);
    }
    const result = createFacilityLead({ name, city, address, materials, status, bookingInstructions, operatingConditions, quantityLimit, source, fees });
    if (!result.ok) {
      setError(result.errors.join(' '));
      return;
    }
    onSave(result.record);
  };

  return (
    <form className="cdw-form" onSubmit={submit}>
      <div className="cdw-heading"><div><small>Community lead</small><h3>Add a C&D collection or drop-off lead</h3></div><button type="button" className="cdw-secondary" onClick={onCancel}>Close</button></div>
      <p className="cdw-warning">This lead is not a verified authority facility. Only source-backed records can be assessed for freshness, and all community entries remain labelled as leads.</p>
      <div className="cdw-form-grid">
        <Field label="Facility name"><input value={name} onChange={(event) => setName(event.target.value)} required maxLength={120}/></Field>
        <Field label="City / district"><input value={city} onChange={(event) => setCity(event.target.value)} required maxLength={100}/></Field>
        <Field label="Facility address / public locality"><input value={address} onChange={(event) => setAddress(event.target.value)} required maxLength={180}/></Field>
        <Field label="Operating status"><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="unknown">Unknown</option><option value="open">Open (source required)</option><option value="temporarily-closed">Temporarily closed</option><option value="closed">Closed</option></select></Field>
      </div>
      <fieldset><legend>Accepted material categories</legend><div className="cdw-material-options">{CD_MATERIALS.map((item) => <label key={item.value}><input type="checkbox" checked={materials.includes(item.value)} onChange={() => toggleMaterial(item.value)}/><span>{item.label}</span></label>)}</div></fieldset>
      <div className="cdw-form-grid">
        <Field label="Booking instructions"><textarea value={bookingInstructions} onChange={(event) => setBookingInstructions(event.target.value)} maxLength={500} rows={2}/></Field>
        <Field label="Operating conditions"><textarea value={operatingConditions} onChange={(event) => setOperatingConditions(event.target.value)} maxLength={500} rows={2}/></Field>
        <Field label="Quantity limit"><input value={quantityLimit} onChange={(event) => setQuantityLimit(event.target.value)} maxLength={120} placeholder="Not known? Leave blank."/></Field>
      </div>
      <h4>Official source details</h4>
      <div className="cdw-form-grid">
        <Field label="Publisher / local authority"><input value={publisher} onChange={(event) => setPublisher(event.target.value)} maxLength={120}/></Field>
        <Field label="HTTPS source URL"><input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://"/></Field>
        <Field label="Effective from"><input type="date" value={effectiveFrom} onChange={(event) => setEffectiveFrom(event.target.value)}/></Field>
        <Field label="Last checked"><input type="date" value={checkedAt} onChange={(event) => setCheckedAt(event.target.value)}/></Field>
      </div>
      <h4>Notified charge (optional)</h4>
      <div className="cdw-form-grid">
        <Field label="Amount"><input type="number" min="0" step="any" value={feeAmount} onChange={(event) => setFeeAmount(event.target.value)}/></Field>
        <Field label="Currency"><input value={feeCurrency} onChange={(event) => setFeeCurrency(event.target.value)} maxLength={8}/></Field>
        <Field label="Unit"><input value={feeUnit} onChange={(event) => setFeeUnit(event.target.value)} maxLength={40}/></Field>
      </div>
      {feeError && <p className="cdw-error" role="alert">{feeError}</p>}
      {error && <p className="cdw-error" role="alert">{error}</p>}
      <button type="submit">Save community lead</button>
    </form>
  );
}

export default function ConstructionWasteDirectory() {
  const initial = useMemo(() => readWorkspace(), []);
  const [workspace, setWorkspace] = useState(initial);
  const [query, setQuery] = useState('');
  const [material, setMaterial] = useState('');
  const [status, setStatus] = useState('');
  const [panel, setPanel] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [checklist, setChecklist] = useState([]);
  const [receiptReference, setReceiptReference] = useState('');
  const [receiptDate, setReceiptDate] = useState(new Date().toISOString().slice(0, 10));
  const [receiptNotes, setReceiptNotes] = useState('');
  const [dumpLocality, setDumpLocality] = useState('');
  const [dumpType, setDumpType] = useState('roadside');
  const [dumpDate, setDumpDate] = useState(new Date().toISOString().slice(0, 10));
  const [dumpDetails, setDumpDetails] = useState('');
  const [guideAreaId, setGuideAreaId] = useState('national');
  const [localityCheck, setLocalityCheck] = useState('');
  const facilities = useMemo(() => filterFacilities(workspace.facilities, { query, material, status }), [workspace.facilities, query, material, status]);
  const duplicates = useMemo(() => findFacilityDuplicates(workspace.facilities), [workspace.facilities]);
  const selected = workspace.facilities.find((item) => item.id === selectedId) || null;

  const saveWorkspace = (next, message) => {
    setWorkspace(next);
    const saved = writeWorkspace(next);
    setError(saved.ok ? '' : saved.message);
    setNotice(message);
  };

  const saveFacility = (record) => {
    saveWorkspace({ ...workspace, facilities: [record, ...workspace.facilities] }, 'Community lead saved locally; it is not an official directory entry.');
    setPanel('');
  };

  const openChecklist = (id) => {
    setSelectedId(id);
    setChecklist(createBookingChecklist(workspace.facilities.find((item) => item.id === id)?.materials || []));
    setPanel('booking');
  };

  const toggleTask = (id) => setChecklist((current) => current.map((item) => item.id === id ? { ...item, done: !item.done } : item));

  const saveReceipt = (event) => {
    event.preventDefault();
    const result = createReceipt({ facilityId: selectedId, date: receiptDate, reference: receiptReference, notes: receiptNotes });
    if (!result.ok) {
      setError(result.errors.join(' '));
      return;
    }
    saveWorkspace({ ...workspace, receipts: [result.receipt, ...workspace.receipts] }, 'Private booking / collection receipt saved.');
    setReceiptReference('');
    setReceiptNotes('');
  };

  const saveDumpingReport = (event) => {
    event.preventDefault();
    const result = createDumpingReport({ locality: dumpLocality, locationType: dumpType, observedAt: dumpDate, details: dumpDetails });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    saveWorkspace({ ...workspace, dumpingReports: [result.report, ...workspace.dumpingReports] }, 'Draft disposal report saved locally. Submit it through the official municipal complaint channel.');
    setDumpDetails('');
  };

  const selectedFacility = selected;
  const guideArea = getCdwGuideArea(guideAreaId);
  const areaSources = getCdwAreaSources(guideAreaId);
  const boundary = resolveCdwServiceArea(guideAreaId, localityCheck);
  const exportReceipts = () => {
    const rows = [['Date', 'Facility', 'Reference', 'Notes'], ...workspace.receipts.map((receipt) => [
      receipt.date,
      workspace.facilities.find((item) => item.id === receipt.facilityId)?.name || 'Facility removed',
      receipt.reference,
      receipt.notes,
    ])];
    const csv = rows.map((row) => row.map((cell) => '"' + String(cell ?? '').replace(/"/g, '""') + '"').join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'cd-waste-receipt-log.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="cdw-page">
      <header className="cdw-hero">
        <small>NSOC26 · Construction and demolition waste</small>
        <h1>Construction-and-Demolition Waste Collection Booking and Facility Directory</h1>
        <p>Prepare a lawful debris collection or drop-off, check material acceptance and keep a booking receipt record.</p>
        <div className="cdw-warning"><AlertCircle size={18} aria-hidden="true"/><span>No live municipal facility or fee registry is connected. The list starts empty; community leads are not verified facilities.</span></div>
      </header>

      <section className="cdw-panel cdw-permission-guide" aria-labelledby="cdw-permission-title">
        <div className="cdw-heading">
          <div><small>Local authority navigator · Rules effective 1 April 2026</small><h2 id="cdw-permission-title">Permission, collection and complaint guide</h2></div>
          <BookOpen size={22} aria-hidden="true" />
        </div>
        <p>Start with the local or development authority responsible for the site. The national rules set duties, while collection points, permissions, service areas and charges depend on current local notices.</p>
        <div className="cdw-guide-grid">
          <Field label="Select the local authority or service area">
            <select value={guideAreaId} onChange={(event) => { setGuideAreaId(event.target.value); setLocalityCheck(''); }}>
              {CD_GUIDE_AREAS.map((area) => <option value={area.id} key={area.id}>{area.label}</option>)}
            </select>
          </Field>
          <Field label="Check a city or locality against this area" hint="Only exact catalogued area names are matched. Unlisted wards and boundary cases need confirmation from the authority.">
            <input value={localityCheck} onChange={(event) => setLocalityCheck(event.target.value)} maxLength={100} placeholder="For example, Mumbai" />
          </Field>
        </div>
        {boundary.status === 'within_selected_area' && <p className="cdw-boundary cdw-boundary--ok" role="status">The locality matches this catalogued service-area label. Confirm the exact ward and property boundary with the local authority.</p>}
        {boundary.status === 'outside_selected_area' && <p className="cdw-boundary cdw-boundary--warning" role="status">This locality matches another catalogued area. Do not use the selected authority for collection or permissions until the site boundary is confirmed.</p>}
        {boundary.status === 'unverified' && <p className="cdw-boundary cdw-boundary--warning" role="status">This locality is not mapped in the catalog. The responsible local body is unverified here. Check the official ward or service-area map before applying.</p>}
        {guideArea.providerStatus === 'unavailable' && <p className="cdw-boundary cdw-boundary--warning" role="status"><strong>Collection provider unavailable:</strong> no current, authority-confirmed C&amp;D pickup provider, facility availability or booking channel is listed for {guideArea.label}. Ask the local authority for its authorised collection point or agency. Community leads below are not approvals.</p>}
        <div className="cdw-role-grid">
          {CD_ROLE_GUIDANCE.map((item) => <article key={item.role}><h3>{item.role}</h3><small>{item.rule}</small><p>{item.summary}</p></article>)}
        </div>
        <h3>How to request collection</h3>
        <ol>
          <li>Confirm which local or development authority covers the work site and ask for its current C&amp;D collection point or authorised agency.</li>
          <li>Ask whether the authority accepts a pickup request or requires delivery to a designated collection point. Confirm accepted material streams, quantity rules, vehicle access and any published fee before moving waste.</li>
          <li>Use the official request channel named in the current local notice and keep its acknowledgement and any handover receipt privately. This guide does not place a booking or confirm a pickup slot.</li>
        </ol>
        <p><strong>Fees:</strong> No current local fee schedule is confirmed here. Use only a fee amount, unit and effective date published by the responsible authority. A contractor quote or community entry is not an official fee notice.</p>
        <p><strong>Possible illegal dumping:</strong> Report the public locality and observation through the responsible local authority’s official complaint route. The State Pollution Control Board or Pollution Control Committee handles enforcement under the national rules. Do not confront suspected dumpers or publish private addresses or identifying details.</p>
        <div className="cdw-guide-sources">
          <h3>Official sources and dates</h3>
          <p>National rules published 2 April 2025 and effective 1 April 2026. Local records below may be historical and do not confirm current service availability.</p>
          <ul>
            <li><a href={CD_PERMISSION_SOURCES.rules2025.url} target="_blank" rel="noopener noreferrer">{CD_PERMISSION_SOURCES.rules2025.title}</a> · India · published {CD_PERMISSION_SOURCES.rules2025.publishedAt} · last checked {CD_PERMISSION_SOURCES.rules2025.lastVerifiedAt}</li>
            {areaSources.filter((source) => source !== CD_PERMISSION_SOURCES.rules2025).map((source) => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a> · {source.jurisdiction} · last checked {source.lastVerifiedAt}. {source.title.includes('historical') ? 'Historical reference only.' : 'Does not establish current pickup availability or fees.'}</li>)}
          </ul>
        </div>
      </section>

      <section className="cdw-panel" aria-labelledby="cdw-directory-title">
        <div className="cdw-heading"><div><small>City-specific directory workspace</small><h2 id="cdw-directory-title">Collection and drop-off facilities</h2></div><button type="button" onClick={() => setPanel('add')}><Recycle size={15} aria-hidden="true"/> Add community lead</button></div>
        <div className="cdw-filters">
          <Field label="Search name, city or address"><span className="cdw-search"><Search size={15} aria-hidden="true"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search facilities"/></span></Field>
          <Field label="Material"><select value={material} onChange={(event) => setMaterial(event.target.value)}><option value="">All materials</option>{CD_MATERIALS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field>
          <Field label="Facility status"><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">Any status</option><option value="open">Open</option><option value="temporarily-closed">Temporarily closed</option><option value="closed">Closed</option><option value="unknown">Unknown</option></select></Field>
        </div>
        <p className="cdw-meta">{facilities.length} local lead(s) · {duplicates.length} possible duplicate(s)</p>
        {facilities.length ? <div className="cdw-grid">{facilities.map((facility) => <FacilityCard key={facility.id} facility={facility} onSelect={openChecklist}/>)}</div> : <div className="cdw-empty"><Recycle size={25} aria-hidden="true"/><h3>No facilities in this workspace</h3><p>Use the local authority’s published C&D waste facility list. You can save a lead here, but it remains unverified until the responsible authority confirms it.</p></div>}
      </section>

      {panel === 'add' && <section className="cdw-panel"><FacilityForm onSave={saveFacility} onCancel={() => setPanel('')}/></section>}

      {panel === 'booking' && selectedFacility && (
        <section className="cdw-panel" aria-labelledby="cdw-booking-title">
          <div className="cdw-heading"><div><small>Collection preparation</small><h2 id="cdw-booking-title">{selectedFacility.name}</h2></div><button type="button" className="cdw-secondary" onClick={() => setPanel('')}>Close</button></div>
          <p className="cdw-warning">Confirm booking availability, accepted materials, vehicle access, charges and quantity limits with the authority before arranging transport.</p>
          <h3>Preparation checklist</h3>
          <ul className="cdw-checklist">{checklist.map((item) => <li key={item.id}><label><input type="checkbox" checked={item.done} onChange={() => toggleTask(item.id)}/><span>{item.label}</span></label></li>)}</ul>
          <form className="cdw-form" onSubmit={saveReceipt}>
            <h3>Save booking / collection receipt</h3>
            <Field label="Collection or drop-off date"><input type="date" value={receiptDate} onChange={(event) => setReceiptDate(event.target.value)}/></Field>
            <Field label="Booking / receipt reference"><input value={receiptReference} onChange={(event) => setReceiptReference(event.target.value)} maxLength={100} required/></Field>
            <Field label="Private notes"><textarea value={receiptNotes} onChange={(event) => setReceiptNotes(event.target.value)} maxLength={500} rows={2}/></Field>
            <button type="submit"><FileCheck2 size={15} aria-hidden="true"/> Save receipt</button>
          </form>
          {workspace.receipts.length > 0 && <button type="button" className="cdw-secondary" onClick={exportReceipts}>Export receipt log CSV</button>}
        </section>
      )}

      <section className="cdw-panel cdw-guidance" aria-labelledby="cdw-rules-title">
        <div className="cdw-heading"><div><small>Segregation and prohibited dumping</small><h2 id="cdw-rules-title">Before collection</h2></div><Truck size={22} aria-hidden="true"/></div>
        <ol>
          <li>Keep C&D debris separate from household waste and routine municipal solid waste.</li>
          <li>Sort concrete, bricks, soil, wood, metal, glass and gypsum according to the local facility’s acceptance rules.</li>
          <li>Do not mix hazardous or potentially hazardous materials into an ordinary C&D load. Ask the authority for a separate handling route.</li>
          <li>Do not dump debris on roads, drains, vacant land, waterbody edges or public spaces.</li>
          <li>Use the local authority’s official complaint portal or ward office to report illegal dumping. Do not confront suspected dumpers.</li>
        </ol>
        <p className="cdw-warning">This page does not provide an emergency hotline or submit an official complaint. Use the contact details published by your municipal authority.</p>
      </section>

      <section className="cdw-panel" aria-labelledby="cdw-dumping-title">
        <div className="cdw-heading"><div><small>Private reporting preparation</small><h2 id="cdw-dumping-title">Prepare an illegal-dumping report</h2></div><MapPin size={21} aria-hidden="true"/></div>
        <form className="cdw-form" onSubmit={saveDumpingReport}>
          <Field label="Public locality / landmark only"><input value={dumpLocality} onChange={(event) => setDumpLocality(event.target.value)} maxLength={100} placeholder="Ward or public landmark" required/></Field>
          <Field label="Location type"><select value={dumpType} onChange={(event) => setDumpType(event.target.value)}><option value="roadside">Roadside</option><option value="waterbody-edge">Waterbody edge</option><option value="vacant-land">Vacant public land</option><option value="other">Other public location</option></select></Field>
          <Field label="Observed date"><input type="date" value={dumpDate} onChange={(event) => setDumpDate(event.target.value)}/></Field>
          <Field label="Details (max 400 characters)"><textarea value={dumpDetails} onChange={(event) => setDumpDetails(event.target.value)} maxLength={400} rows={3}/></Field>
          <button type="submit">Save report draft locally</button>
        </form>
        <p className="cdw-muted">The draft is stored in this browser only. Submit it through the municipal authority’s official reporting route; do not post private addresses or personal details publicly.</p>
      </section>

      {workspace.receipts.length > 0 && <section className="cdw-panel"><h2>Saved receipt log</h2>{workspace.receipts.map((receipt) => <p key={receipt.id}>{receipt.date.slice(0, 10)} · {receipt.reference} · {workspace.facilities.find((item) => item.id === receipt.facilityId)?.name || 'Facility removed'}</p>)}</section>}
      {error && <p className="cdw-error" role="alert">{error}</p>}
      {notice && <p className="cdw-success" role="status">{notice}</p>}
      {workspace.storageError && <p className="cdw-error" role="alert">{workspace.storageError}</p>}
      <footer className="cdw-footer"><ShieldCheck size={18} aria-hidden="true"/><p>Use notified municipal booking channels and retain a receipt. Community leads, fee entries and reporting drafts in this browser are not official facility or complaint records.</p></footer>
    </main>
  );
}
