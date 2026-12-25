import React,{useMemo,useState} from 'react';
import './workspace.css';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';

const config={
  "title": "Public Ferry Service Timetable and Seasonal Suspension Notice Finder",
  "summary": "Organise a route-specific ferry timetable enquiry and verify seasonal suspension notices before travelling. This is a preparation tool, not a live departure board.",
  "tasks": [
    {
      "id": "route",
      "label": "Identify the ferry route and both terminals",
      "detail": "Record the route name, departure terminal, destination terminal and operating authority."
    },
    {
      "id": "season",
      "label": "Check the operating season",
      "detail": "Look for the current seasonal calendar and distinguish routine off-season closure from a temporary suspension."
    },
    {
      "id": "timetable",
      "label": "Verify the latest published timetable",
      "detail": "Check weekday, weekend, holiday and special-service variations on the official operator channel."
    },
    {
      "id": "notice",
      "label": "Review suspension and disruption notices",
      "detail": "Record the notice date, effective period, affected route and issuing authority."
    },
    {
      "id": "access",
      "label": "Confirm passenger and accessibility arrangements",
      "detail": "Ask about boarding assistance, wheelchair access, bicycles, luggage and priority categories."
    },
    {
      "id": "fare",
      "label": "Verify fare and ticket conditions",
      "detail": "Confirm current fare, concessions, booking window, refund and cancellation rules."
    },
    {
      "id": "backup",
      "label": "Plan a safe alternative",
      "detail": "Check an official alternative route or land connection and allow for weather-related changes."
    }
  ],
  "prompts": [
    "Is the timetable current for the intended travel date?",
    "Does the notice apply to the exact route and terminal pair?",
    "Are services affected by tides, weather, maintenance or seasonal restrictions?",
    "Where will the operator publish a revised departure or resumption notice?"
  ],
  "verify": [
    "Official ferry operator / port authority timetable",
    "Published seasonal calendar and service notices",
    "Official ticketing, fare and refund terms",
    "Terminal notice board or verified operator contact"
  ]
};

export default function Workspace(){const[query,setQuery]=useState(''),[done,setDone]=useState([]),[route,setRoute]=useState(''),[travelDate,setTravelDate]=useState(''),[operator,setOperator]=useState(''),[notice,setNotice]=useState('No notice checked'),[notes,setNotes]=useState(''),[message,setMessage]=useState('');
const progress=getProgress(config.tasks,done);
const visible=useMemo(()=>config.tasks.filter(item=>matchesQuery(item,query)),[query]);
const record=useMemo(()=>buildRecord({title:config.title,place:route,date:travelDate,authority:operator,category:notice,notes,completed:config.tasks.filter(item=>done.includes(item.id)).map(item=>item.label)}),[route,travelDate,operator,notice,notes,done]);
const toggle=id=>setDone(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);
function download(){const blob=new Blob([record],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
a.href=url;
a.download='ferry-service-travel-check.txt';
a.click();
URL.revokeObjectURL(url);
setMessage('Travel check downloaded. Confirm the service again before departure.')}return <main className="fws-page">
<header className="fws-hero">
<span className="fws-kicker">Public transport · Ferry services</span>
<h1>{config.title}</h1>
<p>{config.summary}</p>
<div className="fws-alert" role="note">
<b>Timetable freshness:</b> Do not rely on an old screenshot or an unofficial listing. Operators may change services because of season, weather, maintenance or safety conditions.</div>
<div className="fws-progress">
<div>
<span>Verification checklist</span>
<b>{progress.completed}/{progress.total} · {progress.percent}%</b>
</div>
<div className="fws-track">
<span style={{width:progress.percent+'%'}}/>
</div>
</div>
</header>
<div className="fws-layout">
<section className="fws-main">
<article className="fws-card">
<div className="fws-head">
<div>
<span className="fws-kicker">01 · Verify</span>
<h2>Route and notice checklist</h2>
</div>
<strong className="fws-score">{progress.percent}%</strong>
</div>
<label className="fws-search">
<span className="fws-sr">Search checklist</span>
<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search timetable checks…"/>
</label>
<div className="fws-items">{visible.map(item=>
<label className={done.includes(item.id)?'fws-item done':'fws-item'} key={item.id}>
<input type="checkbox" checked={done.includes(item.id)} onChange={()=>toggle(item.id)}/>
<span>
<b>{item.label}</b>
<small>{item.detail}</small>
</span>
</label>)}{!visible.length&&<p className="fws-muted">No matching checks.</p>}</div>
</article>
<article className="fws-card">
<span className="fws-kicker">02 · Ask the operator</span>
<h2>Questions before travel</h2>
<ul>{config.prompts.map(q=>
<li key={q}>{q}</li>)}</ul>
</article>
<article className="fws-card">
<span className="fws-kicker">03 · Save your checks</span>
<h2>Journey worksheet</h2>
<div className="fws-fields">
<label>Route / terminal pair<input value={route} maxLength={160} onChange={e=>setRoute(e.target.value)} placeholder="Origin — destination"/>
</label>
<label>Operator / port authority<input value={operator} maxLength={140} onChange={e=>setOperator(e.target.value)} placeholder="Name from official notice"/>
</label>
<label>Intended travel date<input type="date" value={travelDate} onChange={e=>setTravelDate(e.target.value)}/>
</label>
<label>Notice status<select value={notice} onChange={e=>setNotice(e.target.value)}>
<option>No notice checked</option>
<option>Current timetable located</option>
<option>Seasonal suspension notice found</option>
<option>Temporary disruption notice found</option>
<option>Resumption notice found</option>
<option>Unclear — contact operator</option>
</select>
</label>
<label className="fws-wide">Notice reference / questions<textarea value={notes} maxLength={900} onChange={e=>setNotes(e.target.value)} placeholder="Record notice date, effective dates and official URL or questions. Do not include private travel IDs."/>
</label>
</div>
<div className="fws-actions">
<button type="button" onClick={download}>Download travel check</button>
<button type="button" className="fws-secondary" onClick={()=>{setRoute('');
setTravelDate('');
setOperator('');
setNotice('No notice checked');
setNotes('');
setDone([]);
setMessage('Worksheet cleared.')}}>Clear</button>
</div>
<p className="fws-status" aria-live="polite">{message||'This worksheet stores no live departure data and does not reserve a ticket.'}</p>
</article>
</section>
<aside className="fws-side">
<article className="fws-card">
<h2>Official sources</h2>
<ul>{config.verify.map(x=>
<li key={x}>{x}</li>)}</ul>
<p className="fws-muted">Check the publication date and issuing authority for every notice.</p>
</article>
<article className="fws-card">
<h2>Before leaving</h2>
<ul>
<li>Re-check service status close to departure.</li>
<li>Keep the operator's official contact details.</li><li>Do not assume a replacement service is guaranteed.</li><li>Follow terminal staff safety directions.</li></ul></article></aside></div></main>}
