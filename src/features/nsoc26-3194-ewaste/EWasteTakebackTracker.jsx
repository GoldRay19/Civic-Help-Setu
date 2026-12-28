import { useMemo, useState } from 'react';
import { AlertTriangle, BatteryWarning, CheckCircle2, ClipboardCheck, ExternalLink, FileCheck2, Recycle, Search, ShieldCheck, Trash2 } from 'lucide-react';
import {
  BATTERY_SAFETY_GUIDANCE,
  createFacilityCorrection,
  createReceiptExport,
  DATA_WIPING_GUIDANCE,
  deduplicateFacilities,
  EWASTE_CATEGORIES,
  EWASTE_OFFICIAL_SOURCES,
  EWASTE_ROLES,
  filterFacilities,
  findProducerBrandMatches,
  getAuthorizationStatus,
  getBatteryBoundaryNotice,
  getDirectoryLimitations,
  getFacilityDirectorySummary,
  getRoleBoundaryNotice,
  getSafeHandoverNotice,
  getSourceFreshness,
  getStateNames,
  RECEIPT_CHECKLIST,
  RECEIPT_RETENTION_NOTICE,
  validateFacilityRecord,
  validateReceipt,
} from './ewasteTakebackService';
import './EWasteTakebackTracker.css';

const EMPTY_FACILITY = {
  name: '',
  entityName: '',
  roleId: 'collection-centre',
  state: '',
  address: '',
  sourceUrl: '',
  categories: [],
  registrationNumber: '',
  expiresAt: '',
  publicPhone: '',
  publicEmail: '',
  notes: '',
};

function Panel({ eyebrow, title, children }) {
  return <section className="ewt-panel"><div className="ewt-panel-heading"><div><small>{eyebrow}</small><h2>{title}</h2></div></div>{children}</section>;
}

function Field({ label, children, hint }) {
  return <label className="ewt-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export default function EWasteTakebackTracker() {
  const [facilities, setFacilities] = useState([]);
  const [facilityForm, setFacilityForm] = useState(EMPTY_FACILITY);
  const [facilityErrors, setFacilityErrors] = useState([]);
  const [facilityNotice, setFacilityNotice] = useState('');
  const [filters, setFilters] = useState({ query: '', state: '', roleId: '', categoryId: '', status: '' });
  const [receipts, setReceipts] = useState([]);
  const [receiptForm, setReceiptForm] = useState({
    handoverDate: new Date().toISOString().slice(0, 10),
    facilityName: '',
    roleId: 'producer',
    reference: '',
    categoryId: 'computers',
    quantity: '1',
    unit: 'items',
    notes: '',
  });
  const [receiptErrors, setReceiptErrors] = useState([]);
  const [receiptNotice, setReceiptNotice] = useState('');
  const [correctionForm, setCorrectionForm] = useState({
    facilityName: '',
    issueType: 'closed',
    sourceUrl: '',
    details: '',
  });
  const [correctionErrors, setCorrectionErrors] = useState([]);
  const [correctionDraft, setCorrectionDraft] = useState(null);
  const [brandQuery, setBrandQuery] = useState('');
  const [brandAliases, setBrandAliases] = useState([]);
  const [brandNotice, setBrandNotice] = useState('');

  const uniqueFacilities = useMemo(() => deduplicateFacilities(facilities), [facilities]);
  const visibleFacilities = useMemo(() => filterFacilities(uniqueFacilities, filters), [uniqueFacilities, filters]);
  const directorySummary = getFacilityDirectorySummary(uniqueFacilities);
  const brandMatches = useMemo(() => findProducerBrandMatches(brandAliases, brandQuery), [brandAliases, brandQuery]);

  const setFacilityField = (name, value) => setFacilityForm((current) => ({ ...current, [name]: value }));
  const setReceiptField = (name, value) => setReceiptForm((current) => ({ ...current, [name]: value }));
  const setCorrectionField = (name, value) => setCorrectionForm((current) => ({ ...current, [name]: value }));

  const toggleCategory = (categoryId) => {
    setFacilityForm((current) => {
      const selected = new Set(current.categories);
      if (selected.has(categoryId)) selected.delete(categoryId);
      else selected.add(categoryId);
      return { ...current, categories: [...selected] };
    });
  };

  const addFacility = (event) => {
    event.preventDefault();
    if (facilities.length >= 100) {
      setFacilityErrors(['This session can hold at most 100 candidate facility records.']);
      return;
    }
    const result = validateFacilityRecord({ ...facilityForm, status: 'unverified', provenance: 'User-submitted candidate; awaiting regulator verification' });
    if (!result.ok) {
      setFacilityErrors(result.errors);
      setFacilityNotice('');
      return;
    }
    setFacilities((current) => [...current, result.record]);
    setFacilityForm(EMPTY_FACILITY);
    setFacilityErrors([]);
    setFacilityNotice('Candidate listing added as UNVERIFIED. It is not an official directory endorsement.');
  };

  const addReceipt = (event) => {
    event.preventDefault();
    const result = validateReceipt(receiptForm);
    if (!result.ok) {
      setReceiptErrors(result.errors);
      setReceiptNotice('');
      return;
    }
    setReceipts((current) => [...current, result.receipt]);
    setReceiptErrors([]);
    setReceiptNotice('Handover record saved in this page session only.');
    setReceiptForm((current) => ({ ...current, facilityName: '', reference: '', notes: '' }));
  };

  const exportReceipts = () => {
    const content = createReceiptExport(receipts);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'e-waste-handover-records.txt';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const buildCorrection = (event) => {
    event.preventDefault();
    const result = createFacilityCorrection(correctionForm);
    if (!result.ok) {
      setCorrectionErrors(result.errors);
      setCorrectionDraft(null);
      return;
    }
    setCorrectionDraft(result.correction);
    setCorrectionErrors([]);
  };

  const addBrandAlias = (event) => {
    event.preventDefault();
    const brand = brandQuery.trim();
    if (brand.length < 2 || brand.length > 100) {
      setBrandNotice('Enter a producer or brand name between 2 and 100 characters.');
      return;
    }
    if (brandAliases.some((item) => item.brand.toLowerCase() === brand.toLowerCase())) {
      setBrandNotice('That brand is already in this session list.');
      return;
    }
    setBrandAliases((current) => [...current, { brand, aliases: [] }]);
    setBrandNotice('Brand added to your local comparison list. This does not confirm CPCB registration.');
    setBrandQuery('');
  };

  return (
    <main className="ewt-page">
      <header className="ewt-hero">
        <div className="ewt-kicker"><Recycle size={16} aria-hidden="true"/> NSOC26 · Circular economy and safe disposal</div>
        <h1>E-Waste Producer Take-Back, Collection-Centre Authorization and Recycling Receipt Tracker</h1>
        <p>Find the official verification route, distinguish producer take-back from collection points, refurbishers and recyclers, prepare a safe handover and keep a private receipt record.</p>
        <div className="ewt-critical"><AlertTriangle size={19} aria-hidden="true"/><p>This is not a live CPCB facility feed. No facility is pre-labelled as authorised. Verify the legal operator, current registration and accepted equipment with the official regulator before handing over a device.</p></div>
      </header>

      <Panel eyebrow="Understand the regulated roles" title="Four different parts of the take-back chain">
        <div className="ewt-role-grid">{EWASTE_ROLES.map((role) => <article className="ewt-role-card" key={role.id}>
          <span className="ewt-role-tag">{role.title}</span><p>{role.description}</p><small>{role.verifyAt}</small><p className="ewt-role-caution">{role.caution}</p>
        </article>)}</div>
        <div className="ewt-note"><ShieldCheck size={18} aria-hidden="true"/><p>{getRoleBoundaryNotice()}</p></div>
      </Panel>

      <Panel eyebrow="Official verification" title="Check the CPCB E-Waste EPR Portal and state regulator">
        <div className="ewt-source-grid">{EWASTE_OFFICIAL_SOURCES.map((source) => {
          const freshness = getSourceFreshness(source);
          return <article className="ewt-source-card" key={source.id}>
            <strong>{source.title}</strong><p>{source.summary}</p><small>{freshness.label} · link check {source.verifiedAt}</small>
            <a href={source.url} target="_blank" rel="noreferrer">Open official source <ExternalLink size={13} aria-hidden="true"/></a>
          </article>;
        })}</div>
        <div className="ewt-portal-callout">
          <strong>What to verify before visiting</strong>
          <ul>
            <li>Exact legal entity name and current CPCB portal registration category.</li>
            <li>Facility address, registration reference and current validity / status.</li>
            <li>Whether the operator accepts your device category and quantity.</li>
            <li>Whether the drop-off location is operated by or linked to the registered entity.</li>
            <li>Receipt format, downstream recycler / refurbisher and data-destruction service, if needed.</li>
          </ul>
        </div>
        <p className="ewt-muted">{getDirectoryLimitations()}</p>
      </Panel>

      <Panel eyebrow="Candidate directory" title="Filter or add a facility candidate">
        <p className="ewt-muted">The initial directory is intentionally empty rather than showing invented addresses. You can add a candidate from an official public source. Every user-added entry remains unverified and is stored only in this page session.</p>
        <div className="ewt-stat-row">
          <div><strong>{directorySummary.total}</strong><span>Candidate listings</span></div>
          <div><strong>{directorySummary.verified}</strong><span>Marked verified</span></div>
          <div><strong>{directorySummary.unverified}</strong><span>Unverified</span></div>
          <div><strong>{directorySummary.expired}</strong><span>Expired</span></div>
        </div>
        <div className="ewt-filter-grid">
          <Field label="Search name, entity or address"><input value={filters.query} onChange={(event) => setFilters((current) => ({ ...current, query: event.target.value }))} placeholder="Search facility"/></Field>
          <Field label="State / union territory"><select value={filters.state} onChange={(event) => setFilters((current) => ({ ...current, state: event.target.value }))}><option value="">All states</option>{getStateNames().map((state) => <option key={state}>{state}</option>)}</select></Field>
          <Field label="Role"><select value={filters.roleId} onChange={(event) => setFilters((current) => ({ ...current, roleId: event.target.value }))}><option value="">All roles</option>{EWASTE_ROLES.map((role) => <option key={role.id} value={role.id}>{role.title}</option>)}</select></Field>
          <Field label="Equipment category"><select value={filters.categoryId} onChange={(event) => setFilters((current) => ({ ...current, categoryId: event.target.value }))}><option value="">All categories</option>{EWASTE_CATEGORIES.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}</select></Field>
          <Field label="Verification status"><select value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}><option value="">All statuses</option><option value="verified">Verified</option><option value="unverified">Unverified</option><option value="expired">Expired</option><option value="closed">Closed</option><option value="disputed">Disputed</option></select></Field>
        </div>
        <div className="ewt-directory-list">
          {visibleFacilities.length === 0 ? <div className="ewt-empty"><Search size={24} aria-hidden="true"/><strong>No candidate listings match these filters</strong><span>Open the official CPCB portal to verify current registered entities or add a candidate below.</span></div> : visibleFacilities.map((facility) => {
            const role = EWASTE_ROLES.find((item) => item.id === facility.roleId);
            const status = getAuthorizationStatus(facility);
            return <article className="ewt-facility-card" key={facility.id}>
              <div className="ewt-facility-top"><div><h3>{facility.name}</h3><small>{role?.title} · {facility.state}</small></div><span className={'ewt-status ewt-status--' + status.status}>{status.label}</span></div>
              <p>{facility.entityName} · {facility.address}</p>
              <p className="ewt-muted">Registration reference: {facility.registrationNumber || 'Not supplied'} · Expiry: {facility.expiresAt || 'Not supplied'}</p>
              <p className="ewt-muted">Accepted: {facility.categories.map((id) => EWASTE_CATEGORIES.find((item) => item.id === id)?.label).filter(Boolean).join(', ')}</p>
              <a href={facility.sourceUrl} target="_blank" rel="noreferrer">Review submitted source <ExternalLink size={13} aria-hidden="true"/></a>
              <button type="button" className="ewt-button ewt-button--quiet" onClick={() => setFacilities((current) => current.filter((item) => item.id !== facility.id))}><Trash2 size={14} aria-hidden="true"/> Remove from session</button>
            </article>;
          })}
        </div>
        <form className="ewt-form" onSubmit={addFacility}>
          <h3>Add a candidate listing</h3>
          <p className="ewt-muted">All entries added here are automatically labelled unverified. Only official regulator checks can establish current authorization.</p>
          <div className="ewt-form-grid">
            <Field label="Public facility / take-back name"><input required maxLength={140} value={facilityForm.name} onChange={(event) => setFacilityField('name', event.target.value)} /></Field>
            <Field label="Legal operator / receiving entity"><input required maxLength={140} value={facilityForm.entityName} onChange={(event) => setFacilityField('entityName', event.target.value)} /></Field>
            <Field label="Role"><select value={facilityForm.roleId} onChange={(event) => setFacilityField('roleId', event.target.value)}>{EWASTE_ROLES.map((role) => <option key={role.id} value={role.id}>{role.title}</option>)}</select></Field>
            <Field label="State / union territory"><select required value={facilityForm.state} onChange={(event) => setFacilityField('state', event.target.value)}><option value="">Choose state</option>{getStateNames().map((state) => <option key={state}>{state}</option>)}</select></Field>
            <Field label="Public address"><input required maxLength={240} value={facilityForm.address} onChange={(event) => setFacilityField('address', event.target.value)} /></Field>
            <Field label="Official source URL (HTTPS)"><input required type="url" placeholder="https://..." value={facilityForm.sourceUrl} onChange={(event) => setFacilityField('sourceUrl', event.target.value)} /></Field>
            <Field label="Registration / authorization reference"><input maxLength={100} value={facilityForm.registrationNumber} onChange={(event) => setFacilityField('registrationNumber', event.target.value)} /></Field>
            <Field label="Authorization expiry date (if published)"><input type="date" value={facilityForm.expiresAt} onChange={(event) => setFacilityField('expiresAt', event.target.value)} /></Field>
            <Field label="Public phone (optional)"><input type="tel" maxLength={30} value={facilityForm.publicPhone} onChange={(event) => setFacilityField('publicPhone', event.target.value)} /></Field>
            <Field label="Public email (optional)"><input type="email" maxLength={120} value={facilityForm.publicEmail} onChange={(event) => setFacilityField('publicEmail', event.target.value)} /></Field>
          </div>
          <fieldset className="ewt-category-fieldset"><legend>Accepted equipment categories</legend><div className="ewt-category-grid">{EWASTE_CATEGORIES.map((category) => <label key={category.id}><input type="checkbox" checked={facilityForm.categories.includes(category.id)} onChange={() => toggleCategory(category.id)}/><span><strong>{category.label}</strong><small>{category.examples}</small></span></label>)}</div></fieldset>
          <Field label="Additional public notes (optional)"><textarea rows={2} maxLength={240} value={facilityForm.notes} onChange={(event) => setFacilityField('notes', event.target.value)} /></Field>
          {facilityErrors.length > 0 && <ul className="ewt-errors" role="alert">{facilityErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="ewt-button"><CheckCircle2 size={16} aria-hidden="true"/> Add unverified candidate</button>
          {facilityNotice && <p className="ewt-success" role="status">{facilityNotice}</p>}
        </form>
      </Panel>

      <Panel eyebrow="Producer brand aliases" title="Compare brand names without implying registration">
        <p className="ewt-muted">Brand names may appear with legal suffixes or common aliases. Add names from an official producer disclosure to compare them locally. This tool does not fetch or certify the CPCB producer register.</p>
        <form className="ewt-inline-form" onSubmit={addBrandAlias}>
          <Field label="Producer / brand name"><input value={brandQuery} onChange={(event) => setBrandQuery(event.target.value)} placeholder="Enter the name shown on official source"/></Field>
          <button type="submit" className="ewt-button">Add brand</button>
        </form>
        {brandNotice && <p className="ewt-muted" role="status">{brandNotice}</p>}
        {brandAliases.length > 0 && <div className="ewt-brand-list">{brandAliases.map((item) => <div key={item.brand}><strong>{item.brand}</strong><span>Session comparison entry · not a verified producer listing</span><button type="button" className="ewt-button ewt-button--quiet" onClick={() => setBrandAliases((current) => current.filter((brand) => brand.brand !== item.brand))}>Remove</button></div>)}</div>}
        {brandQuery.trim().length > 0 && <div className="ewt-muted">Matching local aliases: {brandMatches.length ? brandMatches.map((item) => item.brand).join(', ') : 'No local alias match. Check the exact registered legal name on CPCB.'}</div>}
      </Panel>

      <Panel eyebrow="Prepare the device" title="Data wiping and safe handover">
        <div className="ewt-safety-grid">
          <article><h3><ShieldCheck size={17} aria-hidden="true"/> Personal-data preparation</h3><ul>{DATA_WIPING_GUIDANCE.map((item) => <li key={item}>{item}</li>)}</ul></article>
          <article><h3><BatteryWarning size={17} aria-hidden="true"/> Battery handling</h3><p>{getBatteryBoundaryNotice()}</p><ul>{BATTERY_SAFETY_GUIDANCE.map((item) => <li key={item}>{item}</li>)}</ul></article>
        </div>
        <div className="ewt-note"><AlertTriangle size={18} aria-hidden="true"/><p>{getSafeHandoverNotice()}</p></div>
      </Panel>

      <Panel eyebrow="Handover proof" title="Record the receipt or collection acknowledgement">
        <p className="ewt-muted">{RECEIPT_RETENTION_NOTICE}</p>
        <ul className="ewt-checklist">{RECEIPT_CHECKLIST.map((item) => <li key={item}>{item}</li>)}</ul>
        <form className="ewt-form" onSubmit={addReceipt}>
          <div className="ewt-form-grid">
            <Field label="Handover date"><input type="date" required value={receiptForm.handoverDate} onChange={(event) => setReceiptField('handoverDate', event.target.value)} /></Field>
            <Field label="Receiving facility / producer channel"><input required maxLength={140} value={receiptForm.facilityName} onChange={(event) => setReceiptField('facilityName', event.target.value)} /></Field>
            <Field label="Receiving role"><select value={receiptForm.roleId} onChange={(event) => setReceiptField('roleId', event.target.value)}>{EWASTE_ROLES.map((role) => <option key={role.id} value={role.id}>{role.title}</option>)}</select></Field>
            <Field label="Receipt / reference number"><input required maxLength={80} value={receiptForm.reference} onChange={(event) => setReceiptField('reference', event.target.value)} /></Field>
            <Field label="Equipment category"><select value={receiptForm.categoryId} onChange={(event) => setReceiptField('categoryId', event.target.value)}>{EWASTE_CATEGORIES.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}</select></Field>
            <Field label="Quantity"><input type="number" min="0.01" max="100000" step="0.01" value={receiptForm.quantity} onChange={(event) => setReceiptField('quantity', event.target.value)} /></Field>
            <Field label="Unit"><select value={receiptForm.unit} onChange={(event) => setReceiptField('unit', event.target.value)}><option value="items">Items</option><option value="kg">Kilograms</option><option value="boxes">Boxes</option></select></Field>
          </div>
          <Field label="Optional note (do not include personal identifiers)"><textarea rows={2} maxLength={240} value={receiptForm.notes} onChange={(event) => setReceiptField('notes', event.target.value)} /></Field>
          {receiptErrors.length > 0 && <ul className="ewt-errors" role="alert">{receiptErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="ewt-button"><ClipboardCheck size={16} aria-hidden="true"/> Save handover record</button>
          {receiptNotice && <p className="ewt-success" role="status">{receiptNotice}</p>}
        </form>
        <div className="ewt-receipt-list">
          <div className="ewt-list-heading"><h3>Session handover records ({receipts.length})</h3><button type="button" className="ewt-button ewt-button--quiet" disabled={!receipts.length} onClick={exportReceipts}><FileCheck2 size={15} aria-hidden="true"/> Export records</button></div>
          {receipts.length === 0 ? <p className="ewt-muted">No handover receipts recorded in this session yet.</p> : receipts.map((receipt) => <article key={receipt.id}>
            <div><strong>{receipt.facilityName}</strong><span>{receipt.handoverDate} · {receipt.categoryId} · {receipt.quantity} {receipt.unit}</span></div>
            <code>{receipt.reference}</code>
            <button type="button" className="ewt-button ewt-button--quiet" onClick={() => setReceipts((current) => current.filter((item) => item.id !== receipt.id))}>Remove</button>
          </article>)}
        </div>
      </Panel>

      <Panel eyebrow="Directory corrections" title="Prepare a correction for a closed or inaccurate listing">
        <p className="ewt-muted">Use this route when a public facility listing is closed, duplicated, has an incorrect address or has an expired / disputed authorization. The form prepares a draft only; it does not transmit a complaint.</p>
        <form className="ewt-form" onSubmit={buildCorrection}>
          <div className="ewt-form-grid">
            <Field label="Public facility name"><input required maxLength={140} value={correctionForm.facilityName} onChange={(event) => setCorrectionField('facilityName', event.target.value)} /></Field>
            <Field label="Observed issue"><select value={correctionForm.issueType} onChange={(event) => setCorrectionField('issueType', event.target.value)}><option value="closed">Facility closed</option><option value="duplicate">Duplicate listing</option><option value="wrong-address">Wrong address</option><option value="expired-authorization">Expired authorization</option><option value="wrong-role">Incorrect role / registration category</option><option value="other">Other factual correction</option></select></Field>
            <Field label="Public source URL (optional)"><input type="url" value={correctionForm.sourceUrl} onChange={(event) => setCorrectionField('sourceUrl', event.target.value)} placeholder="https://..."/></Field>
          </div>
          <Field label="Observed facts (10–500 characters)"><textarea required rows={3} maxLength={500} value={correctionForm.details} onChange={(event) => setCorrectionField('details', event.target.value)} placeholder="Describe what you observed and when. Avoid personal details or unverified accusations."/></Field>
          {correctionErrors.length > 0 && <ul className="ewt-errors" role="alert">{correctionErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="ewt-button">Prepare correction draft</button>
        </form>
        {correctionDraft && <article className="ewt-correction-draft"><h3>Correction draft prepared</h3><p><strong>{correctionDraft.facilityName}</strong> · {correctionDraft.issueType}</p><p>{correctionDraft.details}</p><p className="ewt-muted">{correctionDraft.notice}</p><button type="button" className="ewt-button ewt-button--quiet" onClick={() => setCorrectionDraft(null)}>Clear draft</button></article>}
      </Panel>

      <footer className="ewt-footer"><p>Official registration and authorization status can change. Confirm every record with CPCB and the relevant SPCB / PCC before visiting or transferring equipment. This tool does not certify a facility, guarantee recycling, or certify data destruction.</p></footer>
    </main>
  );
}
