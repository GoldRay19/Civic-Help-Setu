import React,{useMemo,useState}from'react';
import'./workspace.css';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
const cfg={
  "title": "Public Cremation Wood and Essential Service Rate Disclosure Guide",
  "summary": "Prepare a transparent enquiry about published cremation wood and essential service rates, itemised receipts and complaint channels. Rates vary by local authority and must be verified locally.",
  "tasks": [
    {
      "id": "list",
      "label": "Identify the facility and rate-setting authority",
      "detail": "Record the facility name, local body and department responsible for publishing or approving rates."
    },
    {
      "id": "schedule",
      "label": "Request the current itemised rate list",
      "detail": "Ask for the effective date, unit of measurement and separate prices for each service or material."
    },
    {
      "id": "optional",
      "label": "Distinguish essential, optional and privately supplied items",
      "detail": "Ask which items are mandatory under local rules and which are optional or separately arranged."
    },
    {
      "id": "display",
      "label": "Check whether rates are displayed publicly",
      "detail": "Record where the approved rate board or official tariff document can be viewed."
    },
    {
      "id": "receipt",
      "label": "Request an itemised receipt",
      "detail": "Check that quantities, service descriptions, amounts and payment method are clearly shown."
    },
    {
      "id": "compare",
      "label": "Compare a quotation with the published schedule",
      "detail": "Record any difference neutrally and ask the issuing office to explain it before alleging overcharging."
    },
    {
      "id": "grievance",
      "label": "Confirm the official grievance route",
      "detail": "Use the local authority's verified complaint channel and retain the acknowledgement."
    }
  ],
  "prompts": [
    "What is the latest approved rate schedule and its effective date?",
    "Are wood quantity and measurement units clearly stated?",
    "Which essential services are included in a published fee?",
    "Who handles a billing discrepancy or missing receipt?"
  ],
  "verify": [
    "Official local-body tariff / fee schedule",
    "Facility rate board and receipt format",
    "Municipal or district grievance portal",
    "Order or circular showing rate approval and effective date"
  ]
};

export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[facility,Sf]=useState(''),[authority,Sa]=useState(''),[effective,Se]=useState(''),[quoted,Sqv]=useState(''),[published,Sp]=useState(''),[notes,Sn]=useState(''),[msg,Sm]=useState('');
const p=getProgress(cfg.tasks,done),visible=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:facility,authority,date:effective,category:'Quoted amount: '+(quoted||'Not entered')+'; published amount: '+(published||'Not entered'),notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[facility,authority,effective,quoted,published,notes,done]);
const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);
function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');
a.href=u;
a.download='cremation-rate-enquiry.txt';
a.click();
URL.revokeObjectURL(u);
Sm('Local rate enquiry note downloaded.')}return <main className="crw-page">
<header className="crw-hero">
<span className="crw-kicker">Public facility fees · Rate transparency</span>
<h1>{cfg.title}</h1>
<p>{cfg.summary}</p>
<div className="crw-alert" role="note">
<b>Rate caution:</b> This guide does not publish or estimate local prices. Confirm the current approved schedule, units, effective date and issuing authority before relying on any amount.</div>
<div className="crw-progress">
<span>Preparation progress</span>
<b>{p.completed}/{p.total} · {p.percent}%</b>
<div>
<i style={{width:p.percent+'%'}}/>
</div>
</div>
</header>
<div className="crw-grid">
<section className="crw-main">
<article className="crw-card">
<span className="crw-kicker">01 · Verify</span>
<h2>Rate disclosure checklist</h2>
<input className="crw-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search checklist…"/>{visible.map(x=>
<label className={done.includes(x.id)?'crw-task done':'crw-task'} key={x.id}>
<input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/>
<span>
<b>{x.label}</b>
<small>{x.detail}</small>
</span>
</label>)}{!visible.length&&<p>No matching items.</p>}</article>
<article className="crw-card">
<span className="crw-kicker">02 · Ask clearly</span>
<h2>Questions for the facility or authority</h2>
<ul>{cfg.prompts.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="crw-card">
<span className="crw-kicker">03 · Record the response</span>
<h2>Rate enquiry worksheet</h2>
<div className="crw-fields">
<label>Facility / locality<input value={facility} onChange={e=>Sf(e.target.value)} maxLength={140}/>
</label>
<label>Rate-setting authority<input value={authority} onChange={e=>Sa(e.target.value)} maxLength={140}/>
</label>
<label>Schedule effective date<input type="date" value={effective} onChange={e=>Se(e.target.value)}/>
</label>
<label>Quoted amount (optional)<input value={quoted} onChange={e=>Sqv(e.target.value)} maxLength={80} placeholder="Amount and unit"/>
</label>
<label>Published amount (optional)<input value={published} onChange={e=>Sp(e.target.value)} maxLength={80} placeholder="Amount and unit"/>
</label>
<label className="crw-wide">Source, receipt or clarification notes<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record the document title, date, unit, receipt reference or question. Do not enter personal identifiers."/>
</label>
</div>
<div className="crw-actions">
<button onClick={download} type="button">Download enquiry note</button>
<button type="button" className="crw-secondary" onClick={()=>{Sf('');
Sa('');
Se('');
Sqv('');
Sp('');
Sn('');
Sd([]);
Sm('Worksheet cleared.')}}>Clear</button>
</div>
<p className="crw-status" aria-live="polite">{msg||'Amounts are user-entered notes, not verified or endorsed by this guide.'}</p>
</article>
</section>
<aside className="crw-side">
<article className="crw-card">
<h2>Where to verify</h2>
<ul>{cfg.verify.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="crw-card">
<h2>Good record keeping</h2>
<ul>
<li>Keep the tariff and receipt together.</li>
<li>Compare like-for-like units and services.</li>
<li>Ask for clarification before drawing conclusions.</li>
<li>Use only official complaint channels.</li>
</ul>
</article>
</aside>
</div>
</main>}
