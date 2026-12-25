import React,{useMemo,useState}from'react';
import'./workspace.css';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
const cfg={
  "title": "Public Cremation and Burial Ground Grievance Contact Locator",
  "summary": "Help residents identify the public authority responsible for a cremation or burial ground concern and prepare a respectful, factual grievance. Contact details must be verified for the specific local body.",
  "tasks": [
    {
      "id": "facility",
      "label": "Identify the facility and local jurisdiction",
      "detail": "Record the public facility name, ward, municipality or panchayat and district."
    },
    {
      "id": "authority",
      "label": "Find the responsible managing authority",
      "detail": "Check the official local-body directory, facility notice board or district administration listing."
    },
    {
      "id": "issue",
      "label": "Classify the grievance clearly",
      "detail": "Separate maintenance, water, sanitation, access, fee disclosure, staff conduct and safety concerns."
    },
    {
      "id": "evidence",
      "label": "Prepare factual, privacy-conscious observations",
      "detail": "Record dates and public-area conditions; do not photograph or identify mourners, families or private ceremonies."
    },
    {
      "id": "channel",
      "label": "Verify the complaint contact",
      "detail": "Confirm office name, working hours, official phone or portal and whether the facility has a grievance register."
    },
    {
      "id": "urgent",
      "label": "Check the urgent-hazard route",
      "detail": "For an immediate safety or public-health hazard, use the locally verified urgent contact rather than waiting for routine follow-up."
    },
    {
      "id": "followup",
      "label": "Retain acknowledgement and escalation information",
      "detail": "Record the complaint reference and the published escalation office."
    }
  ],
  "prompts": [
    "Which authority manages this specific facility?",
    "Is there a dedicated facility manager or municipal grievance desk?",
    "What information is needed to report a maintenance issue without naming visitors?",
    "Where is the official escalation route published?"
  ],
  "verify": [
    "Facility notice board and published manager contact",
    "Municipal / panchayat public-health or cremation-ground department",
    "District administration official contact directory",
    "Official local grievance portal and escalation instructions"
  ]
};

export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[facility,Sf]=useState(''),[locality,Sl]=useState(''),[date,Sdt]=useState(''),[issue,Si]=useState('Not classified'),[notes,Sn]=useState(''),[msg,Sm]=useState('');
const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:facility,authority:locality,date,category:issue,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[facility,locality,date,issue,notes,done]);
const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);
function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');
a.href=u;
a.download='cremation-burial-ground-grievance-notes.txt';
a.click();
URL.revokeObjectURL(u);
Sm('Grievance preparation note downloaded.')}return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Public facilities · Local grievance routing</span>
<h1>{cfg.title}</h1>
<p>{cfg.summary}</p>
<div className="cg-alert" role="note">
<b>Respect and privacy:</b> Describe the facility issue, not the people using it. Avoid collecting names, photographs of mourners, ceremony details or private family information.</div>
<div className="cg-progress">
<div>
<span>Preparation progress</span>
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
<span className="cg-kicker">01 · Identify the route</span>
<h2>Grievance contact checklist</h2>
<input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search checklist…"/>{items.map(x=>
<label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}>
<input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/>
<span>
<b>{x.label}</b>
<small>{x.detail}</small>
</span>
</label>)}{!items.length&&<p className="cg-muted">No matching checks.</p>}</article>
<article className="cg-card">
<span className="cg-kicker">02 · Clarify the contact</span>
<h2>Questions for the local body</h2>
<ul>{cfg.prompts.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="cg-card">
<span className="cg-kicker">03 · Prepare a concise report</span>
<h2>Facility grievance worksheet</h2>
<div className="cg-fields">
<label>Facility name<input value={facility} onChange={e=>Sf(e.target.value)} maxLength={140}/>
</label>
<label>Ward / locality / local body<input value={locality} onChange={e=>Sl(e.target.value)} maxLength={140}/>
</label>
<label>Date observed<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/>
</label>
<label>Grievance category<select value={issue} onChange={e=>Si(e.target.value)}>
<option>Not classified</option>
<option>Maintenance / cleanliness</option>
<option>Water / sanitation</option>
<option>Accessibility</option>
<option>Fee / rate information</option>
<option>Safety hazard</option>
<option>Other public facility issue</option>
</select>
</label>
<label className="cg-wide">Public-area observation<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record location within the facility, date and observed condition. Do not identify visitors or families."/>
</label>
</div>
<div className="cg-actions">
<button type="button" onClick={download}>Download grievance note</button>
<button className="cg-secondary" type="button" onClick={()=>{Sf('');
Sl('');
Sdt('');
Si('Not classified');
Sn('');
Sd([]);
Sm('Worksheet cleared.')}}>Clear</button>
</div>
<p className="cg-status" aria-live="polite">{msg||'This tool does not publish or verify local phone numbers and does not submit grievances.'}</p>
</article>
</section>
<aside className="cg-side">
<article className="cg-card">
<h2>Where to verify contacts</h2>
<ul>{cfg.verify.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="cg-card">
<h2>Reporting safely</h2>
<ul>
<li>Use official contact details only.</li>
<li>Keep the report factual and respectful.</li>
<li>Do not confront staff or visitors.</li>
<li>Retain the official acknowledgement.</li>
</ul>
</article>
</aside>
</div>
</main>}
