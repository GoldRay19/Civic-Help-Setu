import React,{useMemo,useState}from'react';

import'./workspace.css';

import{buildRecord,getProgress,matchesQuery}from'./engine.js';

const cfg={
  "title": "Public Railway Parcel Office Complaint Channel Guide",
  "summary": "Prepare a clear railway parcel-service complaint using consignment details, office jurisdiction and official grievance channels. This tool does not track parcels or determine liability.",
  "tasks": [
    {
      "id": "receipt",
      "label": "Locate the parcel receipt and consignment reference",
      "detail": "Keep the original receipt privately and use only the minimum reference details required by the official channel."
    },
    {
      "id": "office",
      "label": "Identify the booking and delivery offices",
      "detail": "Record the parcel office, station, division or zone shown on the receipt."
    },
    {
      "id": "issue",
      "label": "Classify the service problem",
      "detail": "Distinguish delay, damage, shortage, non-delivery, excess charge or staff-service concern."
    },
    {
      "id": "timeline",
      "label": "Prepare a factual event timeline",
      "detail": "Record booking date, promised or published service information, visits and responses."
    },
    {
      "id": "evidence",
      "label": "Organise supporting records",
      "detail": "Keep receipts, photographs of parcel condition and written communication; avoid uploading personal data here."
    },
    {
      "id": "channel",
      "label": "Confirm the correct official complaint route",
      "detail": "Check the railway parcel office, official railway grievance portal or published helpline instructions."
    },
    {
      "id": "followup",
      "label": "Retain the complaint acknowledgement",
      "detail": "Record the reference and escalation guidance supplied by the official channel."
    }
  ],
  "prompts": [
    "Which office has jurisdiction over the booking or delivery issue?",
    "What parcel service terms and claim deadlines apply?",
    "Which official channel handles this category of complaint?",
    "What proof should be retained before a parcel is opened or repacked?"
  ],
  "verify": [
    "Indian Railways official website and grievance channel",
    "Parcel office / station manager contact published by the railway",
    "Consignment receipt and applicable parcel service conditions",
    "Railway division / zone public grievance instructions"
  ]
};

export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[office,So]=useState(''),[zone,Sz]=useState(''),[date,Sdte]=useState(''),[issue,Si]=useState('Not classified'),[notes,Sn]=useState(''),[msg,Sm]=useState('');

const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:office,authority:zone,date,category:issue,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[office,zone,date,issue,notes,done]);

const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);

function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');

a.href=u;

a.download='railway-parcel-complaint-preparation.txt';

a.click();

URL.revokeObjectURL(u);

Sm('Complaint preparation note downloaded. Keep your original parcel receipt safe.')}return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Railway services · Parcel support</span>
<h1>{cfg.title}</h1>
<p>{cfg.summary}</p>
<div className="cg-alert" role="note">
<b>Reference privacy:</b> Do not place full addresses, phone numbers, identity details or complete consignment identifiers in this worksheet. Use official railway channels for sensitive case information.</div>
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
<span className="cg-kicker">01 · Organise</span>
<h2>Parcel complaint checklist</h2>
<input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search checklist…"/>{items.map(x=>
<label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}>
<input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/>
<span>
<b>{x.label}</b>
<small>{x.detail}</small>
</span>
</label>)}{!items.length&&<p className="cg-muted">No matching items.</p>}</article>
<article className="cg-card">
<span className="cg-kicker">02 · Clarify the route</span>
<h2>Questions for the parcel office</h2>
<ul>{cfg.prompts.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="cg-card">
<span className="cg-kicker">03 · Prepare a factual summary</span>
<h2>Complaint worksheet</h2>
<div className="cg-fields">
<label>Parcel office / station<input value={office} onChange={e=>So(e.target.value)} maxLength={140}/>
</label>
<label>Division / zone<input value={zone} onChange={e=>Sz(e.target.value)} maxLength={140}/>
</label>
<label>Booking / event date<input type="date" value={date} onChange={e=>Sdte(e.target.value)}/>
</label>
<label>Issue category<select value={issue} onChange={e=>Si(e.target.value)}>
<option>Not classified</option>
<option>Delay</option>
<option>Damage</option>
<option>Shortage / missing contents</option>
<option>Non-delivery</option>
<option>Excess charge / receipt issue</option>
<option>Service conduct</option>
</select>
</label>
<label className="cg-wide">Timeline and non-sensitive notes<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record dates, service description and office response. Do not enter the full consignment number or private contact details."/>
</label>
</div>
<div className="cg-actions">
<button type="button" onClick={download}>Download complaint note</button>
<button className="cg-secondary" type="button" onClick={()=>{So('');

Sz('');

Sdte('');

Si('Not classified');

Sn('');

Sd([]);

Sm('Worksheet cleared.')}}>Clear</button>
</div>
<p className="cg-status" aria-live="polite">{msg||'This page does not access parcel tracking or submit a complaint.'}</p>
</article>
</section>
<aside className="cg-side">
<article className="cg-card">
<h2>Official channels to verify</h2>
<ul>{cfg.verify.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="cg-card">
<h2>Before submitting</h2>
<ul>
<li>Keep the original receipt and packaging where relevant.</li>
<li>Use only the official grievance route.</li>
<li>Check claim conditions and time limits.</li>
<li>Save the acknowledgement for follow-up.</li>
</ul>
</article>
</aside>
</div>
</main>}
