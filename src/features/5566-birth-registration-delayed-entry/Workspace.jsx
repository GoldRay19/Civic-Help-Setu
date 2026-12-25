import React,{useMemo,useState}from'react';
import'./workspace.css';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
const cfg={
  "title": "Public Municipal Birth Registration Delayed Entry Enquiry Checklist",
  "summary": "Prepare an enquiry about delayed birth registration, the local registrar's jurisdiction and supporting records. Required steps and competent authorities vary by State/UT and the circumstances of the birth.",
  "tasks": [
    {
      "id": "jurisdiction",
      "label": "Identify the local birth registrar",
      "detail": "Confirm the municipality, panchayat or other registrar responsible for the place where the birth occurred."
    },
    {
      "id": "delay",
      "label": "Establish the delay category",
      "detail": "Record the date of birth and approximate registration delay; do not assume one procedure applies to every delay period."
    },
    {
      "id": "record",
      "label": "Check whether an earlier record exists",
      "detail": "Ask the registrar how to search the register and what to do if a hospital or facility record is unavailable."
    },
    {
      "id": "evidence",
      "label": "Request the current supporting-document list",
      "detail": "Verify acceptable proof of birth, parent details and residence evidence from the local registrar."
    },
    {
      "id": "approval",
      "label": "Confirm any required permission or order",
      "detail": "Ask whether the case requires an authorised approval, magistrate order or additional verification under applicable rules."
    },
    {
      "id": "fees",
      "label": "Verify fees, forms and appointment requirements",
      "detail": "Use the current official fee schedule and application instructions."
    },
    {
      "id": "receipt",
      "label": "Keep acknowledgement and correction route",
      "detail": "Retain the official receipt and ask how to follow up if the entry or certificate is delayed."
    }
  ],
  "prompts": [
    "Which registrar has jurisdiction over the place of birth?",
    "What delay category applies under the current local rules?",
    "Which documents are accepted when institutional records are missing?",
    "Is a separate approval or order required for this case?"
  ],
  "verify": [
    "Local Registrar of Births and Deaths / municipal or panchayat office",
    "State/UT Chief Registrar and official civil registration portal",
    "Current local rules, forms and fee schedule",
    "Official district administration guidance where an order is required"
  ]
};

export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[place,Sp]=useState(''),[registrar,Sr]=useState(''),[birth,Sb]=useState(''),[delay,Sdly]=useState('Not assessed'),[notes,Sn]=useState(''),[msg,Sm]=useState('');
const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place,authority:registrar,date:birth,category:delay,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[place,registrar,birth,delay,notes,done]);
const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);
function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');
a.href=u;
a.download='delayed-birth-registration-enquiry.txt';
a.click();
URL.revokeObjectURL(u);
Sm('Enquiry checklist downloaded. Verify the procedure with the registrar.')}return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Civil registration · Birth records</span>
<h1>{cfg.title}</h1>
<p>{cfg.summary}</p>
<div className="cg-alert" role="note">
<b>Jurisdiction warning:</b> Do not assume a single national checklist covers every delayed-entry case. Confirm the applicable delay category, registrar and approval route for the place of birth.</div>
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
<span className="cg-kicker">01 · Prepare</span>
<h2>Delayed-entry checklist</h2>
<input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search steps…"/>{items.map(x=>
<label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}>
<input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/>
<span>
<b>{x.label}</b>
<small>{x.detail}</small>
</span>
</label>)}{!items.length&&<p className="cg-muted">No matching steps.</p>}</article>
<article className="cg-card">
<span className="cg-kicker">02 · Confirm with registrar</span>
<h2>Questions to ask</h2>
<ul>{cfg.prompts.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="cg-card">
<span className="cg-kicker">03 · Keep a private reference</span>
<h2>Enquiry worksheet</h2>
<div className="cg-fields">
<label>Place of birth (town / ward)<input value={place} onChange={e=>Sp(e.target.value)} maxLength={140} placeholder="Locality only"/>
</label>
<label>Registrar / local authority<input value={registrar} onChange={e=>Sr(e.target.value)} maxLength={140} placeholder="Office name, if confirmed"/>
</label>
<label>Date of birth<input type="date" value={birth} onChange={e=>Sb(e.target.value)}/>
</label>
<label>Delay category<select value={delay} onChange={e=>Sdly(e.target.value)}>
<option>Not assessed</option>
<option>Within local short-delay window</option>
<option>Beyond local short-delay window</option>
<option>Very old / historical entry</option>
<option>Registrar advised additional approval</option>
</select>
</label>
<label className="cg-wide">Questions / missing record notes<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record the registrar's published instructions or questions. Do not enter Aadhaar numbers, full parent identifiers or private documents."/>
</label>
</div>
<div className="cg-actions">
<button type="button" onClick={download}>Download enquiry note</button>
<button className="cg-secondary" type="button" onClick={()=>{Sp('');
Sr('');
Sb('');
Sdly('Not assessed');
Sn('');
Sd([]);
Sm('Worksheet cleared.')}}>Clear</button>
</div>
<p className="cg-status" aria-live="polite">{msg||'This tool does not create, amend or certify a birth record.'}</p>
</article>
</section>
<aside className="cg-side">
<article className="cg-card">
<h2>Official sources</h2>
<ul>{cfg.verify.map(x=>
<li key={x}>{x}</li>)}</ul>
<p className="cg-muted">Use the rules and form issued by the competent local registrar.</p>
</article>
<article className="cg-card">
<h2>Privacy reminder</h2>
<ul>
<li>Do not upload certificates or identity documents here.</li>
<li>Share records only through an official channel.</li>
<li>Keep application receipts private.</li>
<li>Ask for a written reason if an application is returned.</li>
</ul>
</article>
</aside>
</div>
</main>}
