import React, { useMemo, useState } from 'react';

import './workspace.css';

import { buildRecord, getProgress, matchesQuery } from './engine.js';

const config = {
  "title": "Public Government Guest House Booking Eligibility and Contact Guide",
  "summary": "Check the usual eligibility questions, booking prerequisites and authority contacts for a government guest house without assuming that a room is available or that a request is confirmed.",
  "tasks": [
    {
      "id": "identify",
      "label": "Identify the guest house and controlling department",
      "detail": "Record the official property name, town, State/UT and department shown on its official listing."
    },
    {
      "id": "eligibility",
      "label": "Confirm the published eligibility category",
      "detail": "Check whether the facility serves government employees, official visitors, public applicants or a restricted category."
    },
    {
      "id": "purpose",
      "label": "Clarify the purpose and permitted stay",
      "detail": "Compare the stated visit purpose, dates and stay limits with the current official rules."
    },
    {
      "id": "documents",
      "label": "Prepare only the listed supporting documents",
      "detail": "Use the current official checklist. Do not upload identity documents or credentials into this guide."
    },
    {
      "id": "fees",
      "label": "Verify room tariff, deposits and cancellation terms",
      "detail": "Confirm current rates, taxes, payment method, refund rules and any concession from the property or department."
    },
    {
      "id": "contact",
      "label": "Confirm the booking office and contact hours",
      "detail": "Use the official department or guest-house directory and record when the information was checked."
    },
    {
      "id": "receipt",
      "label": "Keep the official acknowledgement",
      "detail": "A request reference or receipt is not a room allotment; wait for written confirmation from the authority."
    }
  ],
  "prompts": [
    "Who is eligible to apply for this facility?",
    "Does the authority publish a booking calendar or only accept enquiries?",
    "What cancellation, refund and check-in rules apply?",
    "Which office can confirm the current tariff and availability?"
  ],
  "verify": [
    "Official guest-house / estate-office directory",
    "Controlling ministry, department or State/UT government website",
    "Published booking policy, tariff schedule and cancellation terms",
    "Official contact page or government service portal"
  ]
};

export default function Workspace() {
 const [query,setQuery]=useState(''),[done,setDone]=useState([]),[place,setPlace]=useState(''),[authority,setAuthority]=useState(''),[visitDate,setVisitDate]=useState(''),[category,setCategory]=useState('Not confirmed'),[notes,setNotes]=useState(''),[message,setMessage]=useState('');

 const progress=getProgress(config.tasks,done);

 const visible=useMemo(()=>config.tasks.filter(item=>matchesQuery(item,query)),[query]);

 const record=useMemo(()=>buildRecord({title:config.title,place,authority,date:visitDate,category,notes,completed:config.tasks.filter(item=>done.includes(item.id)).map(item=>item.label)}),[place,authority,visitDate,category,notes,done]);

 const toggle=(id)=>setDone(current=>current.includes(id)?current.filter(value=>value!==id):[...current,id]);

 function download(){const blob=new Blob([record],{type:'text/plain;charset=utf-8'});
const url=URL.createObjectURL(blob);
const a=document.createElement('a');
a.href=url;
a.download='guest-house-booking-enquiry-notes.txt';
a.click();
URL.revokeObjectURL(url);
setMessage('Your local enquiry note is ready. It is not a booking request.');
}
 return <main className="cgw-page">
  <header className="cgw-hero">
<span className="cgw-kicker">Government accommodation · Preparation guide</span>
<h1>{config.title}</h1>
<p>{config.summary}</p>
<div className="cgw-notice" role="note">
<strong>Availability warning:</strong> This workspace does not connect to a booking system. Eligibility, rates, dates and room availability must be confirmed with the controlling authority.</div>
<div className="cgw-progress">
<div>
<span>Preparation progress</span>
<b>{progress.completed}/{progress.total} · {progress.percent}%</b>
</div>
<div className="cgw-track">
<span style={{width:progress.percent+'%'}}/>
</div>
</div>
</header>
  <div className="cgw-grid">
<section className="cgw-main">
   <article className="cgw-card">
<div className="cgw-heading">
<div>
<span className="cgw-kicker">01 · Prepare</span>
<h2>Eligibility and booking checklist</h2>
</div>
<span className="cgw-pct">{progress.percent}%</span>
</div>
<label className="cgw-search">
<span className="cgw-sr">Search checklist</span>
<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search the checklist…"/>
</label>
<div className="cgw-tasks">{visible.map(item=>
<label className={done.includes(item.id)?'cgw-task checked':'cgw-task'} key={item.id}>
<input type="checkbox" checked={done.includes(item.id)} onChange={()=>toggle(item.id)}/>
<span>
<b>{item.label}</b>
<small>{item.detail}</small>
</span>
</label>)}{!visible.length&&<p className="cgw-muted">No matching checklist items.</p>}</div>
</article>
   <article className="cgw-card">
<span className="cgw-kicker">02 · Ask before applying</span>
<h2>Questions to confirm</h2>
<ul className="cgw-list">{config.prompts.map(item=>
<li key={item}>{item}</li>)}</ul>
</article>
   <article className="cgw-card">
<span className="cgw-kicker">03 · Keep a local record</span>
<h2>Enquiry worksheet</h2>
<div className="cgw-fields">
<label>Guest house location<input value={place} maxLength={140} onChange={e=>setPlace(e.target.value)} placeholder="Town / district"/>
</label>
<label>Controlling authority<input value={authority} maxLength={140} onChange={e=>setAuthority(e.target.value)} placeholder="Department, if verified"/>
</label>
<label>Proposed arrival date<input type="date" value={visitDate} onChange={e=>setVisitDate(e.target.value)}/>
</label>
<label>Applicant category<select value={category} onChange={e=>setCategory(e.target.value)}>
<option>Not confirmed</option>
<option>Government employee</option>
<option>Official duty visitor</option>
<option>Public / other category</option>
<option>Special eligibility category</option>
</select>
</label>
<label className="cgw-wide">Questions / response from office<textarea value={notes} maxLength={900} onChange={e=>setNotes(e.target.value)} placeholder="Record non-sensitive questions and verified responses."/>
</label>
</div>
<div className="cgw-actions">
<button onClick={download} type="button">Download enquiry note</button>
<button className="cgw-secondary" type="button" onClick={()=>{setPlace('');
setAuthority('');
setVisitDate('');
setCategory('Not confirmed');
setNotes('');
setDone([]);
setMessage('Worksheet cleared.')}}>Clear</button>
</div>
<p className="cgw-status" aria-live="polite">{message||'Entries stay in this page session. Do not enter passwords, OTPs or identity numbers.'}</p>
</article>
  </section>
<aside className="cgw-aside">
<article className="cgw-card">
<h2>Official sources to check</h2>
<ul>{config.verify.map(item=>
<li key={item}>{item}</li>)}</ul>
<p className="cgw-muted">Use the current official source for the exact property and jurisdiction.</p>
</article>
<article className="cgw-card">
<h2>Remember</h2>
<ul>
<li>An enquiry is not an allotment.</li>
<li>Do not pay to an unverified personal account.</li>
<li>Keep receipts and written confirmation.</li>
<li>Check cancellation and check-in terms before travel.</li>
</ul>
</article>
</aside>
</div>
 </main>;

}
