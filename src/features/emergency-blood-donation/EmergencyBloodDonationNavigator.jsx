import { useMemo, useState } from 'react';
import { AlertTriangle, BadgeCheck, ClipboardCheck, Droplet, HeartPulse, MapPin, Phone, Search, ShieldCheck } from 'lucide-react';
import { BLOOD_CENTRES, CHECKLIST, BLOOD_GROUPS } from './data';
import { filterCentres, validateRequest, createRequestReference } from './logic';
import './style.css';

function CentreCard({ centre }) {
  const [expanded, setExpanded] = useState(false);
  return <article className="bd-card">
    <div className="bd-card-line"><span><ShieldCheck size={14}/> Licence must be independently checked</span><b>{centre.status}</b></div>
    <h3>{centre.name}</h3><p className="bd-muted"><MapPin size={15}/> {centre.city}, {centre.district}</p>
    <p>{centre.components.join(' · ')}</p><p className="bd-muted">{centre.note}</p>
    <div className="bd-actions"><a href={centre.phoneLink}><Phone size={15}/> Call</a><button onClick={()=>setExpanded(!expanded)}>{expanded?'Hide checks':'Before you travel'}</button></div>
    {expanded && <div className="bd-detail"><strong>Confirm directly with the hospital</strong><p>Current licence, component availability, eligibility, operating hours, required documents and official charges. This directory does not guarantee stock.</p><small>Licence reference: {centre.licenceRef}</small></div>}
  </article>;
}

export default function EmergencyBloodDonationNavigator() {
  const [query,setQuery]=useState('');
  const [district,setDistrict]=useState('All districts');
  const [component,setComponent]=useState('All components');
  const [tab,setTab]=useState('centres');
  const [form,setForm]=useState({patient:'',group:'O+',units:'1',district:'',hospital:'',phone:'',consent:false});
  const [errors,setErrors]=useState({});
  const [reference,setReference]=useState('');
  const districts=useMemo(()=>['All districts',...new Set(BLOOD_CENTRES.map(x=>x.district))],[ ]);
  const centres=useMemo(()=>filterCentres(BLOOD_CENTRES,{query,district,component}),[query,district,component]);
  const change=(e)=>setForm(old=>({...old,[e.target.name]:e.target.type==='checkbox'?e.target.checked:e.target.value}));
  function submit(e){e.preventDefault();const next=validateRequest(form);setErrors(next);if(!Object.keys(next).length)setReference(createRequestReference());}
  return <main className="bd-page">
    <header className="bd-hero"><div><span className="bd-kicker"><HeartPulse size={16}/> PUBLIC EMERGENCY SUPPORT</span><h1>Emergency blood donation and authorised centre navigator</h1><p>Find candidate blood-centre contacts, prepare a consent-based request and review fraud-prevention checks. Always confirm availability with the treating hospital.</p><a className="bd-primary" href="#bd-directory">Find a centre <MapPin size={16}/></a></div><aside><ShieldCheck size={28}/><h2>Verify before acting</h2><p>Do not trust forwarded payment links, personal UPI requests or unverified social posts.</p></aside></header>
    <div className="bd-warning"><AlertTriangle/><div><strong>Medical emergency?</strong><p>Contact the treating hospital immediately. This tool does not arrange transfusions, reserve blood or replace emergency services or clinical advice.</p></div></div>
    <nav className="bd-tabs" aria-label="Navigator sections"><button aria-pressed={tab==='centres'} onClick={()=>setTab('centres')}>Authorised centres</button><button aria-pressed={tab==='request'} onClick={()=>setTab('request')}>Prepare request</button><button aria-pressed={tab==='safety'} onClick={()=>setTab('safety')}>Safety checklist</button></nav>
    {tab==='centres'&&<section id="bd-directory"><div className="bd-heading"><div><span className="bd-kicker">DIRECTORY</span><h2>Find a blood centre</h2><p>Seed entries are not a live registry. Verify licence, contact details and availability through official channels.</p></div><b>{centres.length} results</b></div>
      <div className="bd-filters"><label className="bd-search"><Search/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search centre or city"/></label><label>District<select value={district} onChange={e=>setDistrict(e.target.value)}>{districts.map(x=><option key={x}>{x}</option>)}</select></label><label>Component<select value={component} onChange={e=>setComponent(e.target.value)}>{['All components','Whole blood','Red cells','Platelets','Plasma'].map(x=><option key={x}>{x}</option>)}</select></label></div>
      <div className="bd-grid">{centres.map(c=><CentreCard key={c.id} centre={c}/>)}</div>{!centres.length&&<p>No matching centres. Try clearing your filters.</p>}
    </section>}
    {tab==='request'&&<section className="bd-request"><div><span className="bd-kicker">REQUEST INTAKE</span><h2>Prepare a request summary</h2><p>Use minimum necessary information. Obtain permission before sharing patient identity or contact details. This demo does not send data to a server.</p></div><form onSubmit={submit} noValidate><div className="bd-form-grid">
      <label>Patient name or initials<input name="patient" value={form.patient} onChange={change}/>{errors.patient&&<small>{errors.patient}</small>}</label>
      <label>Blood group<select name="group" value={form.group} onChange={change}>{BLOOD_GROUPS.map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Units<input type="number" min="1" max="20" name="units" value={form.units} onChange={change}/>{errors.units&&<small>{errors.units}</small>}</label>
      <label>District / city<input name="district" value={form.district} onChange={change}/>{errors.district&&<small>{errors.district}</small>}</label>
      <label className="bd-wide">Treating hospital<input name="hospital" value={form.hospital} onChange={change}/>{errors.hospital&&<small>{errors.hospital}</small>}</label>
      <label>Coordinator phone<input name="phone" value={form.phone} onChange={change}/>{errors.phone&&<small>{errors.phone}</small>}</label>
    </div><label className="bd-consent"><input type="checkbox" name="consent" checked={form.consent} onChange={change}/> I have permission to share these details with the intended coordinator.</label>{errors.consent&&<small>{errors.consent}</small>}<button className="bd-primary" type="submit">Validate request <ClipboardCheck size={16}/></button>
    {reference&&<div className="bd-success" role="status"><BadgeCheck/><div><strong>Summary prepared · {reference}</strong><p>{form.group} · {form.units} unit(s) · {form.hospital}, {form.district}</p><button type="button" onClick={()=>navigator.clipboard?.writeText('Blood request '+reference+': '+form.group+', '+form.units+' unit(s), '+form.hospital+', '+form.district+'. Confirm with the treating hospital.')}>Copy shareable summary</button></div></div>}</form></section>}
    {tab==='safety'&&<section><span className="bd-kicker">ANTI-FRAUD</span><h2>Verify before sharing or travelling</h2><div className="bd-checks">{CHECKLIST.map(x=><article key={x.id}><BadgeCheck/><div><strong>{x.title}</strong><p>{x.detail}</p></div></article>)}</div><div className="bd-official"><p>Use official state blood-transfusion council, hospital and national blood-bank resources to independently verify registration and contact information.</p><a href="https://eraktkosh.mohfw.gov.in/" target="_blank" rel="noreferrer">Open e-RaktKosh</a></div></section>}
    <footer>Information aid only. Clinical and operational decisions belong to qualified hospital staff.</footer>
  </main>;
}
