import React,{useMemo,useState}from'react';

import'./workspace.css';

import{buildRecord,getProgress,matchesQuery}from'./engine.js';

const cfg={
  "title": "Municipal Dog Registration and Pet Licence Renewal Guide",
  "summary": "Prepare a municipal pet registration or licence renewal enquiry using the local body's current rules, vaccination requirements and fee schedule. Requirements differ by city and animal category.",
  "tasks": [
    {
      "id": "jurisdiction",
      "label": "Identify the municipal licensing authority",
      "detail": "Confirm the city, ward and department responsible for pet registration or animal control."
    },
    {
      "id": "rules",
      "label": "Check current registration and renewal rules",
      "detail": "Verify age, species, owner eligibility, renewal period and any local restrictions."
    },
    {
      "id": "vaccination",
      "label": "Confirm required veterinary records",
      "detail": "Ask which vaccination or health certificate is accepted and how recent it must be."
    },
    {
      "id": "documents",
      "label": "Prepare the official document checklist",
      "detail": "Use the municipality's current form and avoid uploading owner or pet medical records here."
    },
    {
      "id": "fees",
      "label": "Verify the current fee and late-renewal rules",
      "detail": "Check the official fee notice, payment channel and receipt requirements."
    },
    {
      "id": "tag",
      "label": "Ask about licence number or tag issue",
      "detail": "Confirm how the registration identifier is issued, displayed and replaced if lost."
    },
    {
      "id": "renew",
      "label": "Record renewal and correction steps",
      "detail": "Ask how to update contact details or pet information and how to report a lost licence."
    }
  ],
  "prompts": [
    "Which municipal department handles pet licences in this ward?",
    "What vaccination proof and renewal interval apply locally?",
    "What is the current official fee and payment channel?",
    "How can an owner update a record or replace a lost tag?"
  ],
  "verify": [
    "Municipal corporation / municipality animal-control or veterinary department",
    "Official pet registration portal and current form",
    "Municipal fee schedule and renewal notice",
    "Recognised veterinary clinic for the required certificate"
  ]
};

export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[municipality,Sm]=useState(''),[ward,Sw]=useState(''),[date,Sdt]=useState(''),[action,Sa]=useState('New registration enquiry'),[notes,Sn]=useState(''),[msg,Smsg]=useState('');

const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:municipality,authority:ward,date,category:action,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[municipality,ward,date,action,notes,done]);

const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);

function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');

a.href=u;

a.download='pet-licence-enquiry-notes.txt';

a.click();

URL.revokeObjectURL(u);

Smsg('Pet licence preparation note downloaded.')}return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Municipal services · Pet licensing</span>
<h1>{cfg.title}</h1>
<p>{cfg.summary}</p>
<div className="cg-alert" role="note">
<b>Local rules:</b> Pet licensing rules, required certificates and charges vary by municipality. Verify the latest official notice before applying or renewing.</div>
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
<span className="cg-kicker">01 · Check local requirements</span>
<h2>Registration and renewal checklist</h2>
<input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search requirements…"/>{items.map(x=>
<label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}>
<input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/>
<span>
<b>{x.label}</b>
<small>{x.detail}</small>
</span>
</label>)}{!items.length&&<p className="cg-muted">No matching requirements.</p>}</article>
<article className="cg-card">
<span className="cg-kicker">02 · Ask the municipal office</span>
<h2>Questions to confirm</h2>
<ul>{cfg.prompts.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="cg-card">
<span className="cg-kicker">03 · Keep a reference</span>
<h2>Pet licence worksheet</h2>
<div className="cg-fields">
<label>Municipality<input value={municipality} onChange={e=>Sm(e.target.value)} maxLength={140}/>
</label>
<label>Ward / licensing office<input value={ward} onChange={e=>Sw(e.target.value)} maxLength={140}/>
</label>
<label>Date rules checked<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/>
</label>
<label>Enquiry type<select value={action} onChange={e=>Sa(e.target.value)}>
<option>New registration enquiry</option>
<option>Licence renewal</option>
<option>Lost tag / certificate</option>
<option>Owner or pet detail correction</option>
<option>Fee clarification</option>
</select>
</label>
<label className="cg-wide">Public rule / office response<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record the form name, published rule or non-sensitive response. Do not enter owner identifiers or pet medical details."/>
</label>
</div>
<div className="cg-actions">
<button type="button" onClick={download}>Download licence note</button>
<button className="cg-secondary" type="button" onClick={()=>{Sm('');

Sw('');

Sdt('');

Sa('New registration enquiry');

Sn('');

Sd([]);

Smsg('Worksheet cleared.')}}>Clear</button>
</div>
<p className="cg-status" aria-live="polite">{msg||'This guide does not register a pet or issue a licence.'}</p>
</article>
</section>
<aside className="cg-side">
<article className="cg-card">
<h2>Official sources</h2>
<ul>{cfg.verify.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="cg-card">
<h2>Keep records safely</h2>
<ul>
<li>Use official payment channels only.</li>
<li>Keep vaccination documents private.</li>
<li>Retain the official receipt and licence reference.</li>
<li>Ask how to correct an outdated record.</li>
</ul>
</article>
</aside>
</div>
</main>}
