import React,{useMemo,useState}from'react';

import'./workspace.css';

import{buildRecord,getProgress,matchesQuery}from'./engine.js';

const cfg={
  "title": "Public Municipal Trade Waste Collection Schedule Finder",
  "summary": "Prepare a business-specific enquiry about municipal trade-waste collection days, accepted waste streams and missed-pickup reporting. Collection rules vary by local body and commercial category.",
  "tasks": [
    {
      "id": "ward",
      "label": "Identify the municipal ward and collection zone",
      "detail": "Use the official ward map or municipal service directory to confirm the responsible zone."
    },
    {
      "id": "category",
      "label": "Confirm the business and waste category",
      "detail": "Ask whether the service applies to shops, markets, offices, food businesses or other commercial premises."
    },
    {
      "id": "schedule",
      "label": "Find the published collection schedule",
      "detail": "Check collection days, time windows, holiday changes and the date the schedule was updated."
    },
    {
      "id": "segregation",
      "label": "Verify segregation and accepted material rules",
      "detail": "Confirm wet, dry, recyclable, bulk and restricted waste arrangements with the local body."
    },
    {
      "id": "fee",
      "label": "Check any applicable user charge",
      "detail": "Use the current municipal notification or receipt; do not assume one rate applies to every business."
    },
    {
      "id": "missed",
      "label": "Prepare a missed-collection report",
      "detail": "Record the scheduled date, service location and type of missed pickup without exposing private customer details."
    },
    {
      "id": "followup",
      "label": "Keep the official complaint reference",
      "detail": "Use the ward office or municipal grievance portal and note the follow-up instructions."
    }
  ],
  "prompts": [
    "Which ward and commercial category does the collection route cover?",
    "Are collection days different for markets, food businesses or bulk generators?",
    "What segregation and handover rules are currently in force?",
    "How should a missed or repeated pickup be reported?"
  ],
  "verify": [
    "Municipal solid-waste / sanitation department schedule",
    "Official ward office and collection-zone directory",
    "Current municipal waste segregation and user-charge notification",
    "Official grievance portal or ward complaint register"
  ]
};

export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[ward,Sw]=useState(''),[business,Sb]=useState(''),[day,Sd2]=useState('Not confirmed'),[date,Sdt]=useState(''),[notes,Sn]=useState(''),[msg,Sm]=useState('');

const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:ward,authority:business,date,category:day,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[ward,business,date,day,notes,done]);

const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);

function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');

a.href=u;

a.download='trade-waste-collection-enquiry.txt';

a.click();

URL.revokeObjectURL(u);

Sm('Collection enquiry note downloaded. Confirm the schedule with the ward office.')}return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Municipal services · Commercial waste</span>
<h1>{cfg.title}</h1>
<p>{cfg.summary}</p>
<div className="cg-alert" role="note">
<b>Schedule caution:</b> This page does not show live truck locations or guarantee a pickup. Use the current ward-level municipal schedule and follow local segregation rules.</div>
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
<span className="cg-kicker">01 · Check your route</span>
<h2>Collection schedule checklist</h2>
<input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search checklist…"/>{items.map(x=>
<label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}>
<input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/>
<span>
<b>{x.label}</b>
<small>{x.detail}</small>
</span>
</label>)}{!items.length&&<p className="cg-muted">No matching checks.</p>}</article>
<article className="cg-card">
<span className="cg-kicker">02 · Confirm with the municipality</span>
<h2>Questions to ask</h2>
<ul>{cfg.prompts.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="cg-card">
<span className="cg-kicker">03 · Record the service response</span>
<h2>Collection worksheet</h2>
<div className="cg-fields">
<label>Ward / collection zone<input value={ward} onChange={e=>Sw(e.target.value)} maxLength={140}/>
</label>
<label>Business / premises category<input value={business} onChange={e=>Sb(e.target.value)} maxLength={140} placeholder="e.g. market shop, office"/>
</label>
<label>Scheduled collection date<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/>
</label>
<label>Schedule status<select value={day} onChange={e=>Sd2(e.target.value)}>
<option>Not confirmed</option>
<option>Official schedule located</option>
<option>Holiday variation noted</option>
<option>Missed collection reported</option>
<option>Route details unclear</option>
</select>
</label>
<label className="cg-wide">Waste stream / missed pickup notes<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record waste type, scheduled window and official response. Do not enter customer or employee personal data."/>
</label>
</div>
<div className="cg-actions">
<button type="button" onClick={download}>Download collection note</button>
<button className="cg-secondary" type="button" onClick={()=>{Sw('');

Sb('');

Sdt('');

Sd2('Not confirmed');

Sn('');

Sd([]);

Sm('Worksheet cleared.')}}>Clear</button>
</div>
<p className="cg-status" aria-live="polite">{msg||'This worksheet does not dispatch a vehicle or lodge a municipal request.'}</p>
</article>
</section>
<aside className="cg-side">
<article className="cg-card">
<h2>Official sources</h2>
<ul>{cfg.verify.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="cg-card">
<h2>Good collection practice</h2>
<ul>
<li>Separate waste according to current local rules.</li>
<li>Keep restricted or hazardous waste out of ordinary collection.</li>
<li>Note missed pickups with dates and service references.</li>
<li>Use the verified ward-level complaint route.</li>
</ul>
</article>
</aside>
</div>
</main>}
