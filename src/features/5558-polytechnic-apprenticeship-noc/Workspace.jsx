import React,{useMemo,useState}from'react';

import'./workspace.css';

import{buildRecord,getProgress,matchesQuery}from'./engine.js';

const cfg={
  "title": "Government Polytechnic Apprenticeship NOC Request Preparation Guide",
  "summary": "Help polytechnic students prepare a request for an apprenticeship no-objection certificate by checking institute rules, training details and approval contacts. The institute alone can confirm its current process.",
  "tasks": [
    {
      "id": "policy",
      "label": "Find the institute's current NOC policy",
      "detail": "Check the academic office, training and placement cell or official student handbook."
    },
    {
      "id": "apprenticeship",
      "label": "Confirm the apprenticeship offer details",
      "detail": "Record the organisation, role, proposed start date and duration from the offer letter."
    },
    {
      "id": "attendance",
      "label": "Check attendance and academic conditions",
      "detail": "Ask whether attendance, examinations, practical work or pending dues affect approval."
    },
    {
      "id": "documents",
      "label": "Prepare the listed supporting documents",
      "detail": "Use only the current institute checklist and avoid sharing private offer letters in this workspace."
    },
    {
      "id": "authority",
      "label": "Identify the approving signatory",
      "detail": "Confirm whether the principal, department head, training officer or another authority signs the NOC."
    },
    {
      "id": "format",
      "label": "Verify the required request format",
      "detail": "Ask whether the institute requires a prescribed form, parent consent or employer undertaking."
    },
    {
      "id": "receipt",
      "label": "Track the application acknowledgement",
      "detail": "Keep the inward number, submission date and collection instructions."
    }
  ],
  "prompts": [
    "Does the institute have a prescribed NOC form?",
    "Which academic or attendance conditions apply?",
    "Who is authorised to sign the certificate?",
    "What is the expected processing and collection method?"
  ],
  "verify": [
    "Polytechnic academic office / principal's office",
    "Training and placement cell or apprenticeship coordinator",
    "Official institute handbook, circular and prescribed form",
    "Apprenticeship employer's written offer and joining instructions"
  ]
};

export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[institute,Si]=useState(''),[department,Sdpt]=useState(''),[start,Sst]=useState(''),[status,Ss]=useState('Not submitted'),[notes,Sn]=useState(''),[msg,Sm]=useState('');

const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:institute,authority:department,date:start,category:status,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[institute,department,start,status,notes,done]);

const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);

function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');

a.href=u;

a.download='polytechnic-apprenticeship-noc-request.txt';

a.click();

URL.revokeObjectURL(u);

Sm('NOC preparation note downloaded.')}return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Technical education · Apprenticeship</span>
<h1>{cfg.title}</h1>
<p>{cfg.summary}</p>
<div className="cg-alert" role="note">
<b>Institute approval:</b> This guide does not issue an NOC or guarantee approval. Confirm the current academic rules, signatory and application format with your polytechnic.</div>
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
<span className="cg-kicker">01 · Check the rules</span>
<h2>NOC request checklist</h2>
<input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search requirements…"/>{items.map(x=>
<label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}>
<input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/>
<span>
<b>{x.label}</b>
<small>{x.detail}</small>
</span>
</label>)}{!items.length&&<p className="cg-muted">No matching requirements.</p>}</article>
<article className="cg-card">
<span className="cg-kicker">02 · Confirm with the institute</span>
<h2>Questions for the academic office</h2>
<ul>{cfg.prompts.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="cg-card">
<span className="cg-kicker">03 · Prepare a request record</span>
<h2>Application worksheet</h2>
<div className="cg-fields">
<label>Polytechnic / institute<input value={institute} onChange={e=>Si(e.target.value)} maxLength={140}/>
</label>
<label>Department / approving office<input value={department} onChange={e=>Sdpt(e.target.value)} maxLength={140}/>
</label>
<label>Proposed apprenticeship start date<input type="date" value={start} onChange={e=>Sst(e.target.value)}/>
</label>
<label>Request status<select value={status} onChange={e=>Ss(e.target.value)}>
<option>Not submitted</option>
<option>Policy / form located</option>
<option>Documents being prepared</option>
<option>Submitted to institute</option>
<option>Clarification requested</option>
<option>Decision received</option>
</select>
</label>
<label className="cg-wide">Non-sensitive questions / follow-up notes<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record office instructions and collection details. Do not enter student ID, personal phone or confidential employer information."/>
</label>
</div>
<div className="cg-actions">
<button type="button" onClick={download}>Download NOC request note</button>
<button className="cg-secondary" type="button" onClick={()=>{Si('');

Sdpt('');

Sst('');

Ss('Not submitted');

Sn('');

Sd([]);

Sm('Worksheet cleared.')}}>Clear</button>
</div>
<p className="cg-status" aria-live="polite">{msg||'The certificate must be issued by the authorised institute office.'}</p>
</article>
</section>
<aside className="cg-side">
<article className="cg-card">
<h2>Official sources</h2>
<ul>{cfg.verify.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="cg-card">
<h2>Before submission</h2>
<ul>
<li>Check the apprenticeship start date carefully.</li>
<li>Keep a copy of the submitted request.</li>
<li>Ask whether exams or practical attendance are affected.</li>
<li>Collect the signed certificate through the official process.</li>
</ul>
</article>
</aside>
</div>
</main>}
