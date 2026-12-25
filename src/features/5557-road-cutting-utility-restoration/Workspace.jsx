import React,{useMemo,useState}from'react';

import'./workspace.css';

import{buildRecord,getProgress,matchesQuery}from'./engine.js';

const cfg={
  "title": "Public Road Cutting Permission and Utility Restoration Enquiry Guide",
  "summary": "Prepare an enquiry about road-cutting permission, utility coordination, reinstatement standards and restoration complaints. Permit authority and conditions depend on the road owner and local jurisdiction.",
  "tasks": [
    {
      "id": "owner",
      "label": "Identify the road owner and competent authority",
      "detail": "Confirm whether the road is municipal, panchayat, State PWD, national highway or another agency's asset."
    },
    {
      "id": "work",
      "label": "Describe the proposed or observed work",
      "detail": "Record the location, purpose, contractor or utility agency if publicly displayed, and the affected road section."
    },
    {
      "id": "permit",
      "label": "Verify the permit or work order",
      "detail": "Ask the road-owning authority for the applicable permission, validity period and approved work limits."
    },
    {
      "id": "utilities",
      "label": "Check utility coordination",
      "detail": "Confirm whether water, sewer, electricity, telecom and other utility owners have been consulted where required."
    },
    {
      "id": "safety",
      "label": "Review traffic and pedestrian safety arrangements",
      "detail": "Check barriers, diversions, warning signs, night visibility and safe access for pedestrians."
    },
    {
      "id": "restore",
      "label": "Confirm reinstatement requirements",
      "detail": "Ask about surface restoration, compaction, drainage, inspection and defect-liability responsibilities."
    },
    {
      "id": "complaint",
      "label": "Prepare a restoration or damage report",
      "detail": "Record the date and visible condition and use the road owner's official grievance route."
    }
  ],
  "prompts": [
    "Who owns and maintains this road segment?",
    "Which authority issues road-cutting permission?",
    "What restoration specification and inspection process apply?",
    "Who is responsible if the reinstated surface fails or damages nearby access?"
  ],
  "verify": [
    "Road-owning authority (municipal body, PWD, NHAI or panchayat)",
    "Official road-cutting permit / work-order register",
    "Relevant utility provider's coordination and restoration conditions",
    "Road authority's public works and grievance portal"
  ]
};

export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[road,Sr]=useState(''),[owner,So]=useState('Not identified'),[date,Sdt]=useState(''),[work,Sw]=useState('Enquiry'),[notes,Sn]=useState(''),[msg,Sm]=useState('');

const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:road,authority:owner,date,category:work,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[road,owner,date,work,notes,done]);

const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);

function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');

a.href=u;

a.download='road-cutting-restoration-enquiry.txt';

a.click();

URL.revokeObjectURL(u);

Sm('Road-work enquiry note downloaded.')}return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Public works · Utility coordination</span>
<h1>{cfg.title}</h1>
<p>{cfg.summary}</p>
<div className="cg-alert" role="note">
<b>Authority check:</b> A utility provider, municipal body and road owner may be different entities. Confirm the road owner and permit issuer before directing a complaint.</div>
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
<span className="cg-kicker">01 · Confirm responsibility</span>
<h2>Permission and restoration checklist</h2>
<input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search checklist…"/>{items.map(x=>
<label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}>
<input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/>
<span>
<b>{x.label}</b>
<small>{x.detail}</small>
</span>
</label>)}{!items.length&&<p className="cg-muted">No matching checks.</p>}</article>
<article className="cg-card">
<span className="cg-kicker">02 · Ask the road owner</span>
<h2>Questions for the authority</h2>
<ul>{cfg.prompts.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="cg-card">
<span className="cg-kicker">03 · Record the work details</span>
<h2>Road-work worksheet</h2>
<div className="cg-fields">
<label>Road / public landmark<input value={road} onChange={e=>Sr(e.target.value)} maxLength={160}/>
</label>
<label>Road owner / permit authority<select value={owner} onChange={e=>So(e.target.value)}>
<option>Not identified</option>
<option>Municipal body</option>
<option>State PWD</option>
<option>National highway authority</option>
<option>Panchayat / rural works authority</option>
<option>Other / to verify</option>
</select>
</label>
<label>Work / observation date<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/>
</label>
<label>Enquiry type<select value={work} onChange={e=>Sw(e.target.value)}>
<option>Enquiry</option>
<option>Permission verification</option>
<option>Utility coordination</option>
<option>Traffic / pedestrian safety</option>
<option>Surface restoration complaint</option>
<option>Drainage / access damage</option>
</select>
</label>
<label className="cg-wide">Permit reference / restoration observation<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record public notice details, dates and visible surface condition. Do not enter private resident information."/>
</label>
</div>
<div className="cg-actions">
<button type="button" onClick={download}>Download work note</button>
<button className="cg-secondary" type="button" onClick={()=>{Sr('');

So('Not identified');

Sdt('');

Sw('Enquiry');

Sn('');

Sd([]);

Sm('Worksheet cleared.')}}>Clear</button>
</div>
<p className="cg-status" aria-live="polite">{msg||'This guide does not issue permits or certify road restoration.'}</p>
</article>
</section>
<aside className="cg-side">
<article className="cg-card">
<h2>Official sources</h2>
<ul>{cfg.verify.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="cg-card">
<h2>Safe access checks</h2>
<ul>
<li>Do not enter a work zone to inspect it.</li>
<li>Report immediate hazards through the verified urgent channel.</li>
<li>Record the public location and date.</li>
<li>Keep copies of official work notices.</li>
</ul>
</article>
</aside>
</div>
</main>}
