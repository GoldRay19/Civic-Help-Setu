import { useMemo, useState } from 'react';
import { ExternalLink, Info, Landmark, MapPin, ShieldCheck } from 'lucide-react';
import {
  createFacilityRecord,
  createFeeRecord,
  evaluatePublishedFee,
  filterFacilities,
  getFacilityFeeNote,
  getFacilityRecordLabel,
  getFacilitySourceState,
  getMcdClosureNoticeState,
  getMcdFacilityAvailabilityState,
  getRespectfulDocumentGuidance,
  MCD_ACCESSIBILITY_POLICY,
  MCD_DOCUMENT_NOTE,
  MCD_FEE_POLICY,
  MCD_FACILITY_SOURCE,
  MCD_OFFICIAL_CLOSURE_NOTICES,
  MCD_OFFICIAL_CONTACT,
  MCD_OFFICIAL_FACILITY_RECORDS,
  MCD_RBD_REGISTRATION_URL,
  readCremationWorkspace,
  SERVICE_TYPES,
  writeCremationWorkspace,
} from './cremationDirectoryService';
import './CremationBurialDirectory.css';

const COPY = {
  en: {
    title: 'Public Cremation and Burial Ground Service Fee and Facility Rules Directory',
    subtitle: 'Find source-backed local facility information, understand notified fees and confirm operating arrangements.',
    warning: 'Facility entries below come from a historical South Delhi Municipal Corporation (SDMC) official list. Current operation, availability and fees are not live-verified; confirm with MCD before travel or payment.',
    facilities: 'Facilities and services',
    add: 'Add source-backed facility',
    empty: 'No facility records are loaded. Ask the municipal or local authority for its current official directory.',
    unknown: 'Not verified',
    mcdTitle: 'Historical SDMC facility list — South Delhi, Delhi',
    mcdData: 'The 41 seeded facility names and locality descriptions come from a South Delhi Municipal Corporation Public Health Department list published in 2021. The source link was checked on 28 December 2026, but the underlying facility data is historical and marked stale. It is not a live availability list.',
    feePolicy: 'Fee policy',
    accessibilityPolicy: 'Accessibility policy',
    documentPolicy: 'Document guidance',
    contact: 'MCD Call Centre',
    afterHours: 'After-hours contact is not published in this source.',
  },
  hi: {
    title: 'सार्वजनिक श्मशान और कब्रिस्तान सेवा शुल्क एवं सुविधा नियम निर्देशिका',
    subtitle: 'स्थानीय सुविधा की आधिकारिक जानकारी देखें, प्रकाशित शुल्क समझें और संचालन की पुष्टि करें।',
    warning: 'नीचे दी गई MCD सुविधा जानकारी पुरानी आधिकारिक सूची से ली गई है। वर्तमान संचालन, उपलब्धता और शुल्क की लाइव पुष्टि नहीं है; यात्रा या भुगतान से पहले MCD से पुष्टि करें।',
    facilities: 'सुविधाएँ और सेवाएँ',
    add: 'स्रोत सहित सुविधा जोड़ें',
    empty: 'कोई सुविधा रिकॉर्ड उपलब्ध नहीं है। वर्तमान आधिकारिक सूची के लिए नगर निकाय या स्थानीय प्राधिकरण से संपर्क करें।',
    unknown: 'सत्यापित नहीं',
    mcdTitle: 'दक्षिण दिल्ली नगर निगम (SDMC) की ऐतिहासिक सूची — दिल्ली',
    mcdData: 'सुविधाओं के नाम और स्थान-विवरण दक्षिण दिल्ली नगर निगम के जन स्वास्थ्य विभाग की 2021 में प्रकाशित सूची से लिए गए हैं। स्रोत लिंक 28 दिसंबर 2026 को जाँचा गया, लेकिन मूल सुविधा डेटा पुराना है और इसे पुराना चिह्नित किया गया है। यह लाइव उपलब्धता सूची नहीं है।',
    feePolicy: 'शुल्क नीति',
    accessibilityPolicy: 'सुगम्यता नीति',
    documentPolicy: 'दस्तावेज़ मार्गदर्शन',
    contact: 'MCD कॉल सेंटर',
    afterHours: 'इस स्रोत में कार्यालय समय के बाद का संपर्क प्रकाशित नहीं है।',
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

function FacilityCard({ facility, language = 'en' }) {
  const source = getFacilitySourceState(facility.source);
  const fee = facility.fees?.[0] ? evaluatePublishedFee(facility.fees[0]) : null;
  const availability = getMcdFacilityAvailabilityState(facility);
  const recordLabel = getFacilityRecordLabel(facility);
  const labels = language === 'hi' ? { contact: 'आधिकारिक संपर्क', afterHours: 'कार्यालय समय के बाद', documents: 'दस्तावेज़ मार्गदर्शन', accessibility: 'सुगम्यता', fee: 'शुल्क', availability: 'उपलब्धता', status: 'सत्यापित नहीं' } : { contact: 'Official contact', afterHours: 'After-hours contact', documents: 'Document guidance', accessibility: 'Accessibility', fee: 'Fee', availability: 'Availability', status: 'Not verified' };
  return <article className="cbd-facility"><header><div><small>{recordLabel}</small><h3>{facility.name}</h3><p><MapPin size={14} aria-hidden="true"/> {facility.address}, {facility.district}</p></div><span>{facility.status === 'unknown' ? labels.status : facility.status.replaceAll('-', ' ')}</span></header><p className="cbd-source-status">{source.label} · {source.detail}</p><p className="cbd-source-status">{labels.availability}: {availability.label} · {availability.detail}</p><div className="cbd-services">{facility.services.map((item) => <span key={item}>{SERVICE_TYPES.find((service) => service.value === item)?.label || item}</span>)}</div><dl><div><dt>{labels.contact}</dt><dd>{facility.officialContact || 'Not published'}</dd></div><div><dt>{labels.afterHours}</dt><dd>{facility.afterHoursContact || 'Not published'}</dd></div><div><dt>{labels.documents}</dt><dd>{facility.documents || 'Confirm with local authority'}</dd></div><div><dt>{labels.accessibility}</dt><dd>{facility.accessibility || 'Not published'}</dd></div><div><dt>{labels.fee}</dt><dd>{fee ? fee.label + ': ' + fee.status : getFacilityFeeNote(facility)}</dd></div></dl>{facility.fees?.map((item) => <p className="cbd-fee" key={item.id}>{item.label}: {item.currency} {item.amount} / {item.unit} · effective {item.effectiveFrom} · {evaluatePublishedFee(item).detail}</p>)}<a href={facility.source.url} target="_blank" rel="noreferrer">{facility.source.authority} official source <ExternalLink size={13} aria-hidden="true"/></a><p className="cbd-note">Confirm availability, charges and required documents directly with the authority. Do not use this page to share details of an individual family case.</p></article>;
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
      <section className="cbd-panel cbd-official-coverage" aria-labelledby="cbd-mcd-title">
        <h2 id="cbd-mcd-title">{copy.mcdTitle}</h2>
        <p className="cbd-muted">{copy.mcdData}</p>
        <div className="cbd-policy-grid">
          <article><strong>{copy.feePolicy}</strong><p>{MCD_FEE_POLICY}</p><a href={MCD_FACILITY_SOURCE.feePolicyUrl} target="_blank" rel="noreferrer">Open MCD operator terms <ExternalLink size={12}/></a></article>
          <article><strong>{copy.accessibilityPolicy}</strong><p>{MCD_ACCESSIBILITY_POLICY}</p></article>
          <article><strong>{copy.documentPolicy}</strong><p>{MCD_DOCUMENT_NOTE}</p><a href={MCD_RBD_REGISTRATION_URL} target="_blank" rel="noreferrer">Open MCD death-registration checklist <ExternalLink size={12}/></a></article>
          <article><strong>{copy.contact}</strong><p>{MCD_OFFICIAL_CONTACT.label}: {MCD_OFFICIAL_CONTACT.phone}</p><a href={MCD_OFFICIAL_CONTACT.url} target="_blank" rel="noreferrer">MCD official contact page <ExternalLink size={12}/></a><p>{copy.afterHours}</p></article>
        </div>
        <p className="cbd-muted">Historical SDMC entries: {MCD_OFFICIAL_FACILITY_RECORDS.length}. This is not a complete current Delhi-wide directory. All are marked “availability not verified”; no fee amount or opening-hours claim is inferred.</p>
        <p className="cbd-muted">MCD fee-policy source date: 21 April 2025. {getMcdClosureNoticeState().label}. <a href={MCD_OFFICIAL_CLOSURE_NOTICES.sourceUrl} target="_blank" rel="noreferrer">Check MCD cremation status page <ExternalLink size={12}/></a></p>
      </section>
      <section className="cbd-panel" aria-labelledby="cbd-directory-title"><div className="cbd-heading"><div><small>Source-backed directory workspace</small><h2 id="cbd-directory-title">{copy.facilities}</h2></div><button type="button" onClick={() => setPanel('add')}>{copy.add}</button></div><p className="cbd-muted">Facility availability, service hours, contact details and notified fees may change. The authority source and effective date should be checked before travel or payment.</p><div className="cbd-filters"><Field label="Search facility / zone"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or zone"/></Field><Field label="Service type"><select value={service} onChange={(event) => setService(event.target.value)}><option value="">All services</option>{SERVICE_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field><Field label="Operating status"><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">Any status</option><option value="open">Open</option><option value="temporarily-closed">Temporarily closed</option><option value="closed">Closed</option><option value="unknown">Unknown</option></select></Field></div>{facilities.length ? <div className="cbd-grid">{facilities.map((facility) => <FacilityCard key={facility.id} facility={facility} language={language}/>)}</div> : <p className="cbd-empty">{copy.empty}</p>}</section>
      {panel === 'add' && <section className="cbd-panel"><FacilityForm onSave={save} onCancel={() => setPanel('')}/></section>}
      <section className="cbd-panel cbd-guidance"><h2>Respectful service preparation / सम्मानजनक सेवा तैयारी</h2><p>{getRespectfulDocumentGuidance()}</p><ul><li>Confirm the current notified fee and ask for a printed or digital receipt.</li><li>Ask the authority which services and accessibility arrangements are available at the selected facility.</li><li>Use only official contact details published by the responsible authority.</li><li>Do not publish names, identity details, family circumstances or private contact information.</li></ul></section>
      {error && <p className="cbd-error" role="alert">{error}</p>}{notice && <p className="cbd-success" role="status">{notice}</p>}{workspace.error && <p className="cbd-error" role="alert">{workspace.error}</p>}
      <footer className="cbd-footer"><ShieldCheck size={18} aria-hidden="true"/><p>Community-entered records are not official confirmations. Verify facility availability, fees and local requirements with the municipal authority.</p></footer>
    </main>
  );
}
