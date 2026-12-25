import React,{useMemo,useState}from'react';
import'./workspace.css';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
const cfg={
  "title": "Public Community Health Centre Service-Day and Specialist Visit Directory",
  "summary": "Help residents verify a community health centre's published service days, specialist visit schedule and official contact route. This is not a live appointment or clinician-availability system.",
  "tasks": [
    {
      "id": "centre",
      "label": "Identify the health centre and catchment area",
      "detail": "Confirm the CHC name, block, district and managing health authority."
    },
    {
      "id": "service",
      "label": "Check the regular service-day schedule",
      "detail": "Verify outpatient, immunisation, maternal-child health and other published service days."
    },
    {
      "id": "specialist",
      "label": "Confirm specialist visit dates",
      "detail": "Check the official notice or call the centre before travel; visiting schedules may change."
    },
    {
      "id": "referral",
      "label": "Ask about referral requirements",
      "detail": "Confirm whether a referral, prior registration or specific clinic token is needed."
    },
    {
      "id": "access",
      "label": "Check accessibility and patient support",
      "detail": "Ask about accessible entry, language assistance, waiting arrangements and support for older or disabled visitors."
    },
    {
      "id": "contact",
      "label": "Verify official contact and operating hours",
      "detail": "Use the facility notice board or official district health directory."
    },
    {
      "id": "update",
      "label": "Record the date the information was checked",
      "detail": "Distinguish a published schedule from a same-day confirmation by the facility."
    }
  ],
  "prompts": [
    "When was the service-day notice last updated?",
    "Which specialist clinic requires prior referral or registration?",
    "How can a patient confirm a changed visit day before travelling?",
    "Which official district health office handles schedule corrections?"
  ],
  "verify": [
    "CHC facility notice board and official contact",
    "District / block health department public directory",
    "State/UT health department facility listing",
    "Official referral and clinic registration instructions"
  ]
};

export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[centre,Sc]=useState(''),[district,Sd2]=useState(''),[date,Sdt]=useState(''),[service,Ss]=useState('Not checked'),[notes,Sn]=useState(''),[msg,Sm]=useState('');
const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:centre,authority:district,date,category:service,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[centre,district,date,service,notes,done]);
const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);
function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');
a.href=u;
a.download='chc-service-day-enquiry.txt';
a.click();
URL.revokeObjectURL(u);
Sm('Service-day enquiry note downloaded. Confirm availability with the centre before travel.')}return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Public health · Facility directory</span>
<h1>{cfg.title}</h1>
<p>{cfg.summary}</p>
<div className="cg-alert" role="note">
<b>Availability notice:</b> Published service days and specialist visits can change. Confirm the date directly with the CHC before travelling;
 this page does not book appointments or provide medical advice.</div>
<div className="cg-progress">
<div>
<span>Verification progress</span>
<b>{p.completed}/{p.total} · {p.percent}%</b>
</div>
<div className="cg-track">
<i style={{width:p.percent+'%'}}/>
</div>
</div>
</header>
<div className="cg-grid">
<section className="cg-main">
<article className="cg-card">
<span className="cg-kicker">01 · Verify services</span>
<h2>Service-day checklist</h2>
<input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search service checks…"/>{items.map(x=>
<label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}>
<input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/>
<span>
<b>{x.label}</b>
<small>{x.detail}</small>
</span>
</label>)}{!items.length&&<p className="cg-muted">No matching checks.</p>}</article>
<article className="cg-card">
<span className="cg-kicker">02 · Confirm before visiting</span>
<h2>Questions for the health centre</h2>
<ul>{cfg.prompts.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="cg-card">
<span className="cg-kicker">03 · Keep a service reference</span>
<h2>CHC information worksheet</h2>
<div className="cg-fields">
<label>CHC / facility name<input value={centre} onChange={e=>Sc(e.target.value)} maxLength={140}/>
</label>
<label>Block / district<input value={district} onChange={e=>Sd2(e.target.value)} maxLength={140}/>
</label>
<label>Date information checked<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/>
</label>
<label>Information status<select value={service} onChange={e=>Ss(e.target.value)}>
<option>Not checked</option>
<option>Published schedule located</option>
<option>Specialist visit confirmed by centre</option>
<option>Referral requirement confirmed</option>
<option>Schedule unclear — call centre</option>
</select>
</label>
<label className="cg-wide">Service name / official response<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record public clinic days, specialist name only if officially published, and date of confirmation. Do not enter patient details."/>
</label>
</div>
<div className="cg-actions">
<button type="button" onClick={download}>Download service note</button>
<button className="cg-secondary" type="button" onClick={()=>{Sc('');
Sd2('');
Sdt('');
Ss('Not checked');
Sn('');
Sd([]);
Sm('Worksheet cleared.')}}>Clear</button>
</div>
<p className="cg-status" aria-live="polite">{msg||'No appointment or same-day clinician availability is verified by this page.'}</p>
</article>
</section>
<aside className="cg-side">
<article className="cg-card">
<h2>Official sources</h2>
<ul>{cfg.verify.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="cg-card">
<h2>Before travelling</h2>
<ul>
<li>Confirm service days directly with the facility.</li>
<li>Ask whether referral or registration is required.</li>
<li>Carry only the documents the centre requests.</li>
<li>Use emergency services for urgent emergencies.</li>
</ul>
</article>
</aside>
</div>
</main>}
