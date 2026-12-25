import React,{useMemo,useState}from'react';

import'./workspace.css';

import{buildRecord,getProgress,matchesQuery}from'./engine.js';

const cfg={
  "title": "Public Water Tanker Request and Delivery Complaint Guide",
  "summary": "Prepare a municipal water-tanker request or missed-delivery complaint using the local service rules and verified ward contact. This workspace does not dispatch tankers or show live delivery status.",
  "tasks": [
    {
      "id": "eligibility",
      "label": "Check tanker-service eligibility and trigger",
      "detail": "Verify whether the local body provides tanker service for shortages, outages, remote areas or defined emergencies."
    },
    {
      "id": "ward",
      "label": "Identify the ward and supply authority",
      "detail": "Confirm the local water department, ward office or approved service operator."
    },
    {
      "id": "request",
      "label": "Find the official request method",
      "detail": "Check whether requests are accepted through a portal, helpline, ward office or designated register."
    },
    {
      "id": "details",
      "label": "Prepare a safe delivery location description",
      "detail": "Use a public landmark or ward description; avoid posting a private household address in this workspace."
    },
    {
      "id": "schedule",
      "label": "Confirm the delivery window and quantity",
      "detail": "Ask the authority how timing, quantity, priority and any applicable charges are communicated."
    },
    {
      "id": "complaint",
      "label": "Record a missed or incomplete delivery",
      "detail": "Note the request date, official reference and observed issue without assuming a vehicle was dispatched."
    },
    {
      "id": "followup",
      "label": "Keep acknowledgement and escalation details",
      "detail": "Use the official water-supply grievance route and record the next follow-up step."
    }
  ],
  "prompts": [
    "What shortage or outage qualifies for tanker support locally?",
    "Which ward office or department accepts the request?",
    "How are delivery time, quantity and any fee confirmed?",
    "What official route handles missed, delayed or incomplete delivery?"
  ],
  "verify": [
    "Municipal / panchayat water-supply department",
    "Ward office and official tanker-request channel",
    "Published water-supply disruption and tanker service notice",
    "Official municipal grievance portal / helpline"
  ]
};

export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[ward,Sw]=useState(''),[authority,Sa]=useState(''),[date,Sdt]=useState(''),[kind,Sk]=useState('Request not lodged'),[notes,Sn]=useState(''),[msg,Sm]=useState('');

const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:ward,authority,date,category:kind,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[ward,authority,date,kind,notes,done]);

const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);

function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');

a.href=u;

a.download='water-tanker-request-notes.txt';

a.click();

URL.revokeObjectURL(u);

Sm('Tanker request note downloaded. This does not dispatch a vehicle.')}return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Water supply · Tanker service</span>
<h1>{cfg.title}</h1>
<p>{cfg.summary}</p>
<div className="cg-alert" role="note">
<b>Service limitation:</b> This tool does not create a tanker booking, dispatch a vehicle or verify a delivery. Confirm local eligibility, request acknowledgement and delivery details with the official water-supply authority.</div>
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
<span className="cg-kicker">01 · Prepare the request</span>
<h2>Tanker request checklist</h2>
<input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search steps…"/>{items.map(x=>
<label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}>
<input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/>
<span>
<b>{x.label}</b>
<small>{x.detail}</small>
</span>
</label>)}{!items.length&&<p className="cg-muted">No matching steps.</p>}</article>
<article className="cg-card">
<span className="cg-kicker">02 · Confirm with the water office</span>
<h2>Questions to ask</h2>
<ul>{cfg.prompts.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="cg-card">
<span className="cg-kicker">03 · Keep a local record</span>
<h2>Request / delivery worksheet</h2>
<div className="cg-fields">
<label>Ward / public landmark<input value={ward} onChange={e=>Sw(e.target.value)} maxLength={140} placeholder="Ward or public landmark only"/>
</label>
<label>Water-supply authority<input value={authority} onChange={e=>Sa(e.target.value)} maxLength={140}/>
</label>
<label>Request / delivery date<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/>
</label>
<label>Request status<select value={kind} onChange={e=>Sk(e.target.value)}>
<option>Request not lodged</option>
<option>Eligibility confirmed</option>
<option>Request acknowledged</option>
<option>Delivery scheduled by authority</option>
<option>Missed / delayed delivery</option>
<option>Quantity / quality concern</option>
<option>Status unclear</option>
</select>
</label>
<label className="cg-wide">Official reference / delivery notes<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record a partial reference, published timing or issue. Do not enter a private home address or phone number."/>
</label>
</div>
<div className="cg-actions">
<button type="button" onClick={download}>Download request note</button>
<button className="cg-secondary" type="button" onClick={()=>{Sw('');

Sa('');

Sdt('');

Sk('Request not lodged');

Sn('');

Sd([]);

Sm('Worksheet cleared.')}}>Clear</button>
</div>
<p className="cg-status" aria-live="polite">{msg||'No tanker request is transmitted from this page.'}</p>
</article>
</section>
<aside className="cg-side">
<article className="cg-card">
<h2>Official sources</h2>
<ul>{cfg.verify.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="cg-card">
<h2>Safe request details</h2>
<ul>
<li>Use a ward or public landmark here, not a private address.</li>
<li>Keep the official request acknowledgement.</li>
<li>Confirm quantity and any fee before payment.</li>
<li>Report urgent public-health concerns through the verified local route.</li>
</ul>
</article>
</aside>
</div>
</main>}
