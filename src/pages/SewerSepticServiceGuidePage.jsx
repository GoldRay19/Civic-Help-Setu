import React, { useMemo, useState } from 'react';

const CONFIG = {"title":"Sewer Connection & Septic Service Guide","summary":"Understand sewer connection permissions, verified desludging channels and safe sanitation-hazard reporting.","flow":"Sewer connection / septic desludging","steps":["Identify whether the property is connected to a public sewer or uses an on-site septic system; do not open inspection covers.","Check the local authority's official sewer connection and building approval requirements.","Use only a desludging provider or booking channel verified by the competent local body.","Keep people and animals away from overflowing sewage, open chambers and confined spaces; never attempt manual entry.","Record the complaint or service acknowledgement and follow the official escalation process."],"fields":["Service needed","Local body / ward","Property area (general locality)","Hazard or overflow description"],"warning":"Never enter a septic tank or sewer chamber. Do not expose private property details, identity documents or contact numbers publicly."};

function Checklist({ items }) {
  const [checked, setChecked] = useState([]);
  return <section className="civic-card"><div className="civic-heading"><h2>Preparation checklist</h2><span>{checked.length}/{items.length} complete</span></div><div className="civic-progress"><span style={{width: (checked.length / items.length * 100) + '%'}} /></div><ul className="civic-checks">{items.map((item,index)=><li key={item}><label><input type="checkbox" checked={checked.includes(index)} onChange={()=>setChecked(old=>old.includes(index)?old.filter(v=>v!==index):[...old,index])}/><span>{item}</span></label></li>)}</ul></section>;
}

export default function SewerSepticServiceGuidePage() {
  const [jurisdiction,setJurisdiction]=useState({state:'',city:'',ward:''});
  const [service,setService]=useState(CONFIG.flow);
  const [details,setDetails]=useState('');
  const [reference,setReference]=useState('');
  const [publisher,setPublisher]=useState('');
  const [sourceUrl,setSourceUrl]=useState('');
  const [published,setPublished]=useState('');
  const [verified,setVerified]=useState('');
  const [report,setReport]=useState('');
  const [copied,setCopied]=useState(false);
  const stale=verified ? (Date.now()-new Date(verified).getTime())>90*86400000 : true;
  const draft=useMemo(()=>[
    CONFIG.title.toUpperCase()+' — PERSONAL PREPARATION NOTE',
    'State / UT: '+(jurisdiction.state||'Not entered'),
    'City / local body: '+(jurisdiction.city||'Not entered'),
    'Ward / zone: '+(jurisdiction.ward||'Not entered'),
    'Service: '+service,
    'Details: '+(details||'Not entered'),
    'Observation: '+(report||'Not entered'),
    'Reminder: verify the current official authority, requirements and channel before submitting.'
  ].join('\n'),[jurisdiction,service,details,report]);
  const copy=async()=>{try{await navigator.clipboard.writeText(draft);setCopied(true);}catch{setCopied(false);}};
  const update=(key,value)=>setJurisdiction(old=>({...old,[key]:value}));
  return <main className="civic-feature">
    <style>{`
      .civic-feature{max-width:1080px;margin:auto;padding:clamp(16px,3vw,32px);color:var(--text-primary,#172033)}
      .civic-feature *{box-sizing:border-box}.civic-hero{padding:28px;border:1px solid #c9dce9;border-radius:16px;background:linear-gradient(135deg,#eaf4fa,#f5f8fb);color:#17354a}
      .civic-hero h1{font-size:clamp(1.65rem,4vw,2.4rem);line-height:1.15;margin:10px 0}.civic-hero p{line-height:1.6;max-width:780px;margin:0}
      .civic-kicker{text-transform:uppercase;letter-spacing:.08em;font-size:.75rem;font-weight:800;color:#38617a}.civic-alert{margin:18px 0;padding:14px 16px;border-left:4px solid #b7791f;background:#fff8e8;border-radius:8px;line-height:1.55}
      .civic-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:18px 0}.civic-card{padding:20px;border:1px solid var(--border-main,#dce3e9);border-radius:13px;background:var(--surface-card,#fff);margin:16px 0}
      .civic-card h2{font-size:1.1rem;margin:0 0 14px}.civic-heading{display:flex;justify-content:space-between;gap:12px;align-items:center}.civic-heading span,.civic-muted{color:var(--text-secondary,#5c6875);font-size:.88rem}
      .civic-progress{height:6px;border-radius:8px;background:#e8edf2;overflow:hidden;margin:12px 0}.civic-progress span{display:block;height:100%;background:#2874a6}
      .civic-checks{list-style:none;padding:0;margin:0;display:grid;gap:12px}.civic-checks label{display:flex;align-items:flex-start;gap:10px;line-height:1.5;cursor:pointer}.civic-checks input{margin-top:4px;min-width:17px;min-height:17px;accent-color:#176b9b}
      .civic-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.civic-field{display:grid;gap:6px}.civic-field label{font-weight:650;font-size:.9rem}.civic-field input,.civic-field select,.civic-field textarea{width:100%;min-height:44px;padding:10px 12px;border:1px solid #aebbc8;border-radius:8px;background:var(--surface-card,#fff);color:inherit;font:inherit}.civic-field textarea{min-height:100px;resize:vertical}
      .civic-full{grid-column:1/-1}.civic-button{padding:11px 16px;min-height:44px;border:0;border-radius:8px;background:#145b83;color:white;font-weight:700;cursor:pointer}.civic-button:focus-visible,.civic-field :focus-visible,.civic-checks input:focus-visible{outline:3px solid #e2a43b;outline-offset:2px}
      .civic-draft{white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f7f9;border:1px solid #dbe2e8;border-radius:8px;padding:14px;line-height:1.5;font-size:.88rem}
      .civic-source{border-top:1px solid var(--border-main,#e2e7eb);padding:12px 0}.civic-status{display:inline-block;border-radius:99px;background:#eef2f5;padding:4px 9px;font-size:.75rem;font-weight:700}
      @media(max-width:700px){.civic-grid,.civic-fields{grid-template-columns:1fr}.civic-full{grid-column:auto}.civic-card{padding:16px}}
    `}</style>
    <header className="civic-hero"><span className="civic-kicker">Public service guide · Issue #4757</span><h1>{CONFIG.title}</h1><p>{CONFIG.summary}</p></header>
    <p><a className="font-semibold underline" href="/learn/sewer-overflow-reporting">Report sewer overflow and track repeat incidents</a></p>
    <div className="civic-alert" role="note"><strong>Important:</strong> {CONFIG.warning} This guide is informational; it does not submit a request or confirm service availability.</div>
    <div className="civic-grid">
      <section className="civic-card"><h2>1. Select your jurisdiction</h2><p className="civic-muted">Local rules and responsible authorities vary. Enter only enough information to identify the public authority; do not enter a full residential address.</p><div className="civic-fields">
        <div className="civic-field"><label htmlFor="sewer-septic-service-guide-state">State / UT</label><input id="sewer-septic-service-guide-state" value={jurisdiction.state} onChange={e=>update('state',e.target.value)} placeholder="State or Union Territory"/></div>
        <div className="civic-field"><label htmlFor="sewer-septic-service-guide-city">City / local body</label><input id="sewer-septic-service-guide-city" value={jurisdiction.city} onChange={e=>update('city',e.target.value)} placeholder="Municipality / authority"/></div>
        <div className="civic-field civic-full"><label htmlFor="sewer-septic-service-guide-ward">Ward / zone (optional)</label><input id="sewer-septic-service-guide-ward" value={jurisdiction.ward} onChange={e=>update('ward',e.target.value)} placeholder="Enter only if known"/></div>
      </div></section>
      <section className="civic-card"><h2>2. Choose the service pathway</h2><div className="civic-field"><label htmlFor="sewer-septic-service-guide-service">Service category</label><select id="sewer-septic-service-guide-service" value={service} onChange={e=>setService(e.target.value)}><option>{CONFIG.flow}</option><option>Service needed</option><option>Local body / ward</option><option>Property area (general locality)</option><option>Hazard or overflow description</option><option>General enquiry / follow-up</option><option>Report a service problem</option></select></div><div className="civic-field" style={{marginTop:12}}><label htmlFor="sewer-septic-service-guide-details">Relevant details</label><textarea id="sewer-septic-service-guide-details" maxLength={1200} value={details} onChange={e=>setDetails(e.target.value)} placeholder="Describe the issue without sharing passwords, OTPs, payment details or sensitive identifiers."/><span className="civic-muted">{details.length}/1200 characters</span></div></section>
    </div>
    <section className="civic-card"><h2>3. Practical next steps</h2><Checklist items={CONFIG.steps}/></section>
    <section className="civic-card"><h2>4. Record a source you have independently verified</h2><p className="civic-muted">No official source is preloaded for the selected location. Add a URL only after confirming that it belongs to the responsible government, regulator, utility or recognised authority. The status below is based only on the date you enter, not an automatic website check.</p>
      <div className="civic-fields">
        <div className="civic-field"><label htmlFor="sewer-septic-service-guide-publisher">Official publisher / authority</label><input id="sewer-septic-service-guide-publisher" value={publisher} onChange={e=>setPublisher(e.target.value)} placeholder="Name shown on official source"/></div>
        <div className="civic-field"><label htmlFor="sewer-septic-service-guide-url">Official source URL</label><input id="sewer-septic-service-guide-url" type="url" value={sourceUrl} onChange={e=>setSourceUrl(e.target.value)} placeholder="https://..."/></div>
        <div className="civic-field"><label htmlFor="sewer-septic-service-guide-published">Publication / effective date</label><input id="sewer-septic-service-guide-published" type="date" value={published} onChange={e=>setPublished(e.target.value)}/></div>
        <div className="civic-field"><label htmlFor="sewer-septic-service-guide-verified">Date you last checked it</label><input id="sewer-septic-service-guide-verified" type="date" value={verified} onChange={e=>setVerified(e.target.value)}/></div>
      </div>
      <div className="civic-source"><span className="civic-status">{!sourceUrl||!publisher?'Source details incomplete':stale?'Check freshness / potentially stale':'Date entered — not independently verified'}</span><p className="civic-muted">A URL entered here is a personal note only. No external link is certified, crawled or endorsed by this page.</p></div>
    </section>
    <section className="civic-card"><h2>5. Prepare a private follow-up note</h2><div className="civic-field"><label htmlFor="sewer-septic-service-guide-observation">Observation / question for the authority</label><textarea id="sewer-septic-service-guide-observation" maxLength={800} value={report} onChange={e=>setReport(e.target.value)} placeholder="Write a concise, factual note."/></div><div className="civic-field" style={{marginTop:12}}><label htmlFor="sewer-septic-service-guide-reference">Existing acknowledgement reference (optional)</label><input id="sewer-septic-service-guide-reference" value={reference} onChange={e=>setReference(e.target.value)} placeholder="Keep this private"/></div><p className="civic-muted">The reference is held only in this page's current state. It is not sent to a server or saved after leaving the page.</p><div className="civic-draft" aria-live="polite">{draft}</div><p><button className="civic-button" type="button" onClick={copy}>{copied?'Copied':'Copy preparation note'}</button></p></section>
    <section className="civic-card"><h2>6. Status, escalation and privacy</h2><ul className="civic-checks"><li>Use only the current official application, booking, grievance or regulator channel identified for the selected jurisdiction.</li><li>Keep acknowledgements, receipts and correspondence in a private location; do not post reference numbers publicly.</li><li>Check the authority's published process for delays, corrections and escalation. Do not assume a deadline or outcome.</li><li>Distinguish official records from user-submitted reports and personal observations.</li><li>Do not upload identity documents, medical records, credentials, OTPs or payment information to an unofficial page.</li></ul><div className="civic-source"><strong>Unavailable information state</strong><p className="civic-muted">Because no authoritative data feed is connected, fees, contacts, eligibility, live status and service availability are intentionally shown as unavailable rather than guessed.</p></div></section>
  </main>;
}
