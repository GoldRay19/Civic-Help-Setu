import { useMemo, useState } from 'react';
import { ExternalLink, Info, Landmark, MapPin, ShieldCheck } from 'lucide-react';
import {
  createFacilityRecord,
  createFeeRecord,
  evaluatePublishedFee,
  filterFacilities,
  getFacilitySourceState,
  getRespectfulDocumentGuidance,
  readCremationWorkspace,
  SERVICE_TYPES,
  writeCremationWorkspace,
} from './cremationDirectoryService';
import './CremationBurialDirectory.css';

const COPY = {
  en: {
    title: 'Public Cremation and Burial Ground Service Fee and Facility Rules Directory',
    subtitle: 'Find source-backed local facility information, understand notified fees and confirm operating arrangements.',
    warning: 'No live municipal facility or fee registry is connected. The directory starts empty; do not rely on an unverified listing.',
    facilities: 'Facilities and services',
    add: 'Add source-backed facility',
    empty: 'No facility records are loaded. Ask the municipal or local authority for its current official directory.',
    unknown: 'Not verified',
  },
  hi: {
    title: 'सार्वजनिक श्मशान और कब्रिस्तान सेवा शुल्क एवं सुविधा नियम निर्देशिका',
    subtitle: 'स्थानीय सुविधा की आधिकारिक जानकारी देखें, प्रकाशित शुल्क समझें और संचालन की पुष्टि करें।',
    warning: 'नगर निकाय की लाइव सुविधा या शुल्क सूची उपलब्ध नहीं है। निर्देशिका खाली है; अप्रमाणित जानकारी पर निर्भर न रहें।',
    facilities: 'सुविधाएँ और सेवाएँ',
    add: 'स्रोत सहित सुविधा जोड़ें',
    empty: 'कोई सुविधा रिकॉर्ड उपलब्ध नहीं है। वर्तमान आधिकारिक सूची के लिए नगर निकाय या स्थानीय प्राधिकरण से संपर्क करें।',
    unknown: 'सत्यापित नहीं',
  },
};

function Field({ label, children }) {
  return <label className="cbd-field"><span>{label}</span>{children}</label>;
}

function FacilityForm({ onSave, onCancel }) {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [district, setDistrict] = useState('');
  const [services, setServices] = useState([]);
  const [status, setStatus] = useState('unknown');
  const [officialContact, setOfficialContact] = useState('');
  const [afterHoursContact, setAfterHoursContact] = useState('');
  const [documents, setDocuments] = useState('');
  const [accessibility, setAccessibility] = useState('');
  const [authority, setAuthority] = useState('');
  const [url, setUrl] = useState('');
  const [checkedAt, setCheckedAt] = useState('');
  const [feeAmount, setFeeAmount] = useState('');
  const [feeLabel, setFeeLabel] = useState('Published service fee');
  const [feeCurrency, setFeeCurrency] = useState('INR');
  const [feeUnit, setFeeUnit] = useState('per service');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [feeUrl, setFeeUrl] = useState('');
  const [feeCheckedAt, setFeeCheckedAt] = useState('');
  const [error, setError] = useState('');
  const toggle = (value) => setServices((current) => current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);

  const submit = (event) => {
    event.preventDefault();
    let fees = [];
    if (feeAmount !== '') {
      const fee = createFeeRecord({ amount: feeAmount, label: feeLabel, currency: feeCurrency, unit: feeUnit, effectiveFrom, sourceUrl: feeUrl, sourceCheckedAt: feeCheckedAt });
      if (!fee.ok) { setError(fee.error); return; }
      fees = [fee.fee];
    }
    const result = createFacilityRecord({
      name, address, district, services, status, officialContact, afterHoursContact,
      documents, accessibility, fees, source: { authority, url, checkedAt },
    });
    if (!result.ok) { setError(result.errors.join(' ')); return; }
    onSave(result.record);
  };

  return (
    <form className="cbd-form" onSubmit={submit}>
      <div className="cbd-heading"><div><small>Official source record</small><h3>Add a cremation / burial facility</h3></div><button type="button" className="cbd-secondary" onClick={onCancel}>Close</button></div>
      <p className="cbd-warning">Only add details from a municipal or other responsible authority source. This record remains a community-entered candidate pending review.</p>
      <div className="cbd-form-grid">
        <Field label="Facility name"><input value={name} onChange={(event) => setName(event.target.value)} maxLength={140} required/></Field>
        <Field label="District"><input value={district} onChange={(event) => setDistrict(event.target.value)} maxLength={100} required/></Field>
        <Field label="Address / public locality"><input value={address} onChange={(event) => setAddress(event.target.value)} maxLength={240} required/></Field>
        <Field label="Operating status"><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="unknown">Unknown</option><option value="open">Open (source must support)</option><option value="temporarily-closed">Temporarily closed</option><option value="closed">Closed</option></select></Field>
      </div>
      <fieldset><legend>Services (as published)</legend><div className="cbd-check-grid">{SERVICE_TYPES.map((item) => <label key={item.value}><input type="checkbox" checked={services.includes(item.value)} onChange={() => toggle(item.value)}/><span>{item.label}</span></label>)}</div></fieldset>
      <div className="cbd-form-grid">
        <Field label="Official contact (if published)"><input value={officialContact} onChange={(event) => setOfficialContact(event.target.value)} maxLength={80}/></Field>
        <Field label="After-hours contact (if published)"><input value={afterHoursContact} onChange={(event) => setAfterHoursContact(event.target.value)} maxLength={80}/></Field>
        <Field label="Document guidance (max 300 characters)"><textarea value={documents} onChange={(event) => setDocuments(event.target.value)} maxLength={300} rows={2}/></Field>
        <Field label="Accessibility / facility details"><textarea value={accessibility} onChange={(event) => setAccessibility(event.target.value)} maxLength={300} rows={2}/></Field>
      </div>
      <h4>Municipal / local authority source</h4>
      <div className="cbd-form-grid">
        <Field label="Authority"><input value={authority} onChange={(event) => setAuthority(event.target.value)} maxLength={120} required/></Field>
        <Field label="Official source URL"><input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://" required/></Field>
        <Field label="Last checked"><input type="date" value={checkedAt} onChange={(event) => setCheckedAt(event.target.value)} required/></Field>
      </div>
      <h4>Notified service fee (optional)</h4>
      <div className="cbd-form-grid">
        <Field label="Fee amount"><input type="number" min="0" step="any" value={feeAmount} onChange={(event) => setFeeAmount(event.target.value)}/></Field>
        <Field label="Fee label"><input value={feeLabel} onChange={(event) => setFeeLabel(event.target.value)} maxLength={80}/></Field>
        <Field label="Currency"><input value={feeCurrency} onChange={(event) => setFeeCurrency(event.target.value)} maxLength={8}/></Field>
        <Field label="Unit"><input value={feeUnit} onChange={(event) => setFeeUnit(event.target.value)} maxLength={40}/></Field>
        <Field label="Effective from"><input type="date" value={effectiveFrom} onChange={(event) => setEffectiveFrom(event.target.value)}/></Field>
        <Field label="Fee source URL"><input type="url" value={feeUrl} onChange={(event) => setFeeUrl(event.target.value)} placeholder="https://"/></Field>
        <Field label="Fee source last checked"><input type="date" value={feeCheckedAt} onChange={(event) => setFeeCheckedAt(event.target.value)}/></Field>
      </div>
      {error && <p className="cbd-error" role="alert">{error}</p>}
      <button type="submit">Save facility candidate</button>
    </form>
  );
}

function FacilityCard({ facility }) {
  const source = getFacilitySourceState(facility.source);
  const fee = facility.fees?.[0] ? evaluatePublishedFee(facility.fees[0]) : null;
  return <article className="cbd-facility"><header><div><small>Community-entered source record</small><h3>{facility.name}</h3><p><MapPin size={14} aria-hidden="true"/> {facility.address}, {facility.district}</p></div><span>{facility.status.replaceAll('-', ' ')}</span></header><p className="cbd-source-status">{source.label} · {source.detail}</p><div className="cbd-services">{facility.services.map((item) => <span key={item}>{SERVICE_TYPES.find((service) => service.value === item)?.label || item}</span>)}</div><dl><div><dt>Official contact</dt><dd>{facility.officialContact || 'Not published'}</dd></div><div><dt>After-hours contact</dt><dd>{facility.afterHoursContact || 'Not published'}</dd></div><div><dt>Document guidance</dt><dd>{facility.documents || 'Confirm with local authority'}</dd></div><div><dt>Accessibility</dt><dd>{facility.accessibility || 'Not published'}</dd></div><div><dt>Fee</dt><dd>{fee ? fee.label + ': ' + fee.status : 'Not published'}</dd></div></dl>{facility.fees?.map((item) => <p className="cbd-fee" key={item.id}>{item.label}: {item.currency} {item.amount} / {item.unit} · effective {item.effectiveFrom} · {evaluatePublishedFee(item).detail}</p>)}<a href={facility.source.url} target="_blank" rel="noreferrer">{facility.source.authority} official source <ExternalLink size={13} aria-hidden="true"/></a><p className="cbd-note">Confirm availability, charges and required documents directly with the authority. Do not use this page to share details of an individual family case.</p></article>;
}

export default function CremationBurialDirectory() {
  const [workspace, setWorkspace] = useState(() => readCremationWorkspace());
  const [language, setLanguage] = useState('en');
  const [panel, setPanel] = useState('');
  const [query, setQuery] = useState('');
  const [service, setService] = useState('');
  const [status, setStatus] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const copy = COPY[language];
  const facilities = useMemo(() => filterFacilities(workspace.facilities, { query, service, status }), [workspace.facilities, query, service, status]);
  const save = (record) => {
    const next = { ...workspace, facilities: [record, ...workspace.facilities] };
    setWorkspace(next);
    const result = writeCremationWorkspace(next);
    setError(result.ok ? '' : result.message);
    setNotice('Facility candidate saved locally and marked pending review.');
    setPanel('');
  };

  return (
    <main className="cbd-page">
      <header className="cbd-hero"><div className="cbd-language"><span>Language / भाषा</span><button type="button" className={language === 'en' ? 'is-active' : ''} onClick={() => setLanguage('en')}>English</button><button type="button" className={language === 'hi' ? 'is-active' : ''} onClick={() => setLanguage('hi')}>हिन्दी</button></div><small>NSOC26 · Public memorial services</small><h1>{copy.title}</h1><p>{copy.subtitle}</p><div className="cbd-warning"><Info size={18} aria-hidden="true"/><span>{copy.warning}</span></div></header>
      <section className="cbd-panel" aria-labelledby="cbd-directory-title"><div className="cbd-heading"><div><small>Source-backed directory workspace</small><h2 id="cbd-directory-title">{copy.facilities}</h2></div><button type="button" onClick={() => setPanel('add')}>{copy.add}</button></div><p className="cbd-muted">Facility availability, service hours, contact details and notified fees may change. The authority source and effective date should be checked before travel or payment.</p><div className="cbd-filters"><Field label="Search facility / district"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or district"/></Field><Field label="Service type"><select value={service} onChange={(event) => setService(event.target.value)}><option value="">All services</option>{SERVICE_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field><Field label="Operating status"><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">Any status</option><option value="open">Open</option><option value="temporarily-closed">Temporarily closed</option><option value="closed">Closed</option><option value="unknown">Unknown</option></select></Field></div>{facilities.length ? <div className="cbd-grid">{facilities.map((facility) => <FacilityCard key={facility.id} facility={facility}/>)}</div> : <p className="cbd-empty">{copy.empty}</p>}</section>
      {panel === 'add' && <section className="cbd-panel"><FacilityForm onSave={save} onCancel={() => setPanel('')}/></section>}
      <section className="cbd-panel cbd-guidance"><h2>Respectful service preparation / सम्मानजनक सेवा तैयारी</h2><p>{getRespectfulDocumentGuidance()}</p><ul><li>Confirm the current notified fee and ask for a printed or digital receipt.</li><li>Ask the authority which services and accessibility arrangements are available at the selected facility.</li><li>Use only official contact details published by the responsible authority.</li><li>Do not publish names, identity details, family circumstances or private contact information.</li></ul></section>
      {error && <p className="cbd-error" role="alert">{error}</p>}{notice && <p className="cbd-success" role="status">{notice}</p>}{workspace.error && <p className="cbd-error" role="alert">{workspace.error}</p>}
      <footer className="cbd-footer"><ShieldCheck size={18} aria-hidden="true"/><p>Community-entered records are not official confirmations. Verify facility availability, fees and local requirements with the municipal authority.</p></footer>
    </main>
  );
}
