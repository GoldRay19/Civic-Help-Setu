import React,{useMemo,useState}from'react'; import'./workspace.css'; import{buildRecord,getProgress,matchesQuery}from'./engine.js'; const cfg={
  "title": "Public Birth Certificate Download Availability and Digital Copy Access Guide",
  "summary": "Help residents identify the official birth-certificate portal, check whether a digital copy is available and prepare for an access or correction enquiry. Availability and verification methods depend on the registering authority and record period.",
  "tasks": [
    {
      "id": "authority",
      "label": "Identify the issuing registrar and jurisdiction",
      "detail": "Confirm the local Registrar of Births and Deaths, municipality or panchayat responsible for the original entry."
    },
    {
      "id": "portal",
      "label": "Find the official certificate access portal",
      "detail": "Use the State/UT civil registration portal or local authority site; avoid third-party download pages."
    },
    {
      "id": "record",
      "label": "Check whether the birth entry is digitised",
      "detail": "Ask the registrar about the record period, legacy register search and any migration delay."
    },
    {
      "id": "details",
      "label": "Review the minimum search information required",
      "detail": "Use only the official portal and do not place full names, registration numbers or identity data in this workspace."
    },
    {
      "id": "download",
      "label": "Confirm the digital copy download process",
      "detail": "Check whether login, fee, OTP or an in-person request is required and use only the official portal."
    },
    {
      "id": "verify",
      "label": "Understand the official verification method",
      "detail": "Confirm whether a QR code, digital signature, certificate number or registrar verification is provided."
    },
    {
      "id": "unavailable",
      "label": "Prepare an enquiry if no copy is available",
      "detail": "Ask about archive search, delayed digitisation, certified copy request or correction route and retain the acknowledgement."
    }
  ],
  "prompts": [
    "Which authority holds the original birth register?",
    "Are records for the relevant year available digitally?",
    "What official verification feature appears on a downloaded copy?",
    "What is the process when the entry is not found or is not digitised?"
  ],
  "verify": [
    "State/UT civil registration portal and Registrar of Births and Deaths",
    "Municipal / panchayat birth registration office",
    "Official certificate verification instructions and QR / digital-signature guidance",
    "National Government Services Portal as a discovery starting point"
  ]
}; export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[registrar,Sr]=useState(''),[locality,Sl]=useState(''),[date,Sdt]=useState(''),[status,Ss]=useState('Not checked'),[notes,Sn]=useState(''),[msg,Sm]=useState(''); const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:registrar,authority:locality,date,category:status,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[registrar,locality,date,status,notes,done]); const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]); function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain; charset=utf-8'})),a=document.createElement('a'); a.href=u; a.download='birth-certificate-digital-access-notes.txt'; a.click();
  URL.revokeObjectURL(u);
  Sm('Certificate access note downloaded. Use the official registrar portal for the actual record.')}
  return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Civil registration · Digital certificate access
</span>
<h1>{cfg.title}
</h1>
<p>{cfg.summary}
</p>
<div className="cg-alert" role="note">
<b>Official access only:</b> This page does not search birth records or download certificates. Use the issuing registrar's official portal and never enter full identity details or certificate numbers in this worksheet.
</div>
<div className="cg-progress">
<div>
<span>Preparation progress
</span>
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
<span className="cg-kicker">01 · Locate the record
</span>
<h2>Digital copy access checklist
</h2>
<input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search access steps…"/>{items.map(x=>
<label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}>
<input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/>
<span>
<b>{x.label}
</b>
<small>{x.detail}
</small>
</span>
</label>)}{!items.length&&<p className="cg-muted">No matching steps.
</p>}
</article>
<article className="cg-card">
<span className="cg-kicker">02 · Ask the registrar
</span>
<h2>Questions to confirm
</h2>
<ul>{cfg.prompts.map(x=>
<li key={x}>{x}
</li>)}
</ul>
</article>
<article className="cg-card">
<span className="cg-kicker">03 · Record the access route
</span>
<h2>Certificate access worksheet
</h2>
<div className="cg-fields">
<label>Registrar / issuing authority<input value={registrar} onChange={e=>Sr(e.target.value)} maxLength={140}/>
</label>
<label>Municipality / district<input value={locality} onChange={e=>Sl(e.target.value)} maxLength={140}/>
</label>
<label>Date portal checked<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/>
</label>
<label>Access status<select value={status} onChange={e=>Ss(e.target.value)}>
<option>Not checked</option>
<option>Official portal located</option>
<option>Digital entry available</option>
<option>Legacy record search required</option>
<option>Certified copy request required</option>
<option>Record not found — registrar enquiry</option>
</select>
</label>
<label className="cg-wide">Portal name / non-sensitive response<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record the official portal name, update date and instructions. Do not enter names, registration numbers or identity data."/>
</label>
</div>
<div className="cg-actions">
<button type="button" onClick={download}>Download access note</button>
<button className="cg-secondary" type="button" onClick={()=>{Sr('');
  Sl('');
  Sdt('');
  Ss('Not checked');
  Sn('');
  Sd([]);
  Sm('Worksheet cleared.')}}>Clear</button>
</div>
<p className="cg-status" aria-live="polite">{msg||'No birth record is searched, retrieved, verified or downloaded by this workspace.'}
</p>
</article>
</section>
<aside className="cg-side">
<article className="cg-card">
<h2>Official sources
</h2>
<ul>{cfg.verify.map(x=>
<li key={x}>{x}
</li>)}
</ul>
</article>
<article className="cg-card">
<h2>Certificate safety
</h2>
<ul>
<li>Use the issuing authority's official domain.
</li>
<li>Do not upload certificates to unofficial websites.
</li>
<li>Verify QR or digital-signature instructions independently.
</li>
<li>Keep the downloaded document private.
</li>
</ul>
</article>
</aside>
</div>
</main>}
