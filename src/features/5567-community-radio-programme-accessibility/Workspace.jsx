import React,{useMemo,useState}from'react';
import'./workspace.css';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
const cfg={
  "title": "Public Community Radio Programme Schedule and Accessibility Directory",
  "summary": "Help listeners check a community radio station's published programme schedule, language, accessibility options and official contact details. Schedules may change and are not live broadcast data.",
  "tasks": [
    {
      "id": "station",
      "label": "Identify the station and service area",
      "detail": "Record the station name, call sign or licence identifier if published, frequency, district and operator."
    },
    {
      "id": "schedule",
      "label": "Find the latest programme grid",
      "detail": "Check the publication or update date and note the time zone and weekday/weekend differences."
    },
    {
      "id": "language",
      "label": "Confirm programme language and format",
      "detail": "Check the station's own schedule for language, topic, repeat slots and any age or audience notes."
    },
    {
      "id": "access",
      "label": "Check accessibility options",
      "detail": "Ask whether transcripts, text summaries, captions for online streams or accessible programme notes are available."
    },
    {
      "id": "listen",
      "label": "Verify listening options",
      "detail": "Use the station's official frequency notice or official stream link; avoid unofficial mirrors."
    },
    {
      "id": "feedback",
      "label": "Locate listener feedback and correction routes",
      "detail": "Check the station's published contact, community advisory process or regulator complaint route where relevant."
    },
    {
      "id": "update",
      "label": "Record schedule changes responsibly",
      "detail": "Distinguish a temporary announcement from a permanent schedule change and note when it was published."
    }
  ],
  "prompts": [
    "When was the programme grid last updated?",
    "Are programme times local time and do they vary on holidays?",
    "Does the station publish accessible text alternatives or transcripts?",
    "Which official channel accepts schedule corrections or accessibility requests?"
  ],
  "verify": [
    "Station's official website, schedule or verified social channel",
    "Community radio operator / station office contact",
    "Published accessibility or listener-support information",
    "Relevant Ministry of Information and Broadcasting / regulator guidance"
  ]
};

export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[station,Ss]=useState(''),[area,Sa]=useState(''),[date,Sdte]=useState(''),[channel,Sc]=useState('Not checked'),[notes,Sn]=useState(''),[message,Sm]=useState('');
const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:station,authority:area,date,category:channel,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[station,area,date,channel,notes,done]);
const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);
function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');
a.href=u;
a.download='community-radio-schedule-accessibility-notes.txt';
a.click();
URL.revokeObjectURL(u);
Sm('Station verification note downloaded.')}return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Community information · Radio access</span>
<h1>{cfg.title}</h1>
<p>{cfg.summary}</p>
<div className="cg-alert" role="note">
<b>Schedule note:</b> This directory workspace does not receive broadcast feeds. Confirm programme times, stream links and accessibility arrangements directly with the station.</div>
<div className="cg-progress">
<div>
<span>Verification progress</span>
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
<span className="cg-kicker">01 · Verify the station</span>
<h2>Schedule and accessibility checklist</h2>
<input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search checks…"/>{items.map(x=>
<label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}>
<input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/>
<span>
<b>{x.label}</b>
<small>{x.detail}</small>
</span>
</label>)}{!items.length&&<p className="cg-muted">No matching checks.</p>}</article>
<article className="cg-card">
<span className="cg-kicker">02 · Listener questions</span>
<h2>What to confirm with the station</h2>
<ul>{cfg.prompts.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="cg-card">
<span className="cg-kicker">03 · Keep a reference</span>
<h2>Station enquiry worksheet</h2>
<div className="cg-fields">
<label>Station name<input value={station} onChange={e=>Ss(e.target.value)} maxLength={140} placeholder="Official station name"/>
</label>
<label>District / service area<input value={area} onChange={e=>Sa(e.target.value)} maxLength={140} placeholder="Area served"/>
</label>
<label>Schedule publication date<input type="date" value={date} onChange={e=>Sdte(e.target.value)}/>
</label>
<label>Information status<select value={channel} onChange={e=>Sc(e.target.value)}>
<option>Not checked</option>
<option>Current schedule located</option>
<option>Accessibility information located</option>
<option>Station contact confirmed</option>
<option>Details unclear — ask station</option>
</select>
</label>
<label className="cg-wide">Official schedule URL / accessibility request<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record the public URL, programme name, requested format or response date. Avoid private listener details."/>
</label>
</div>
<div className="cg-actions">
<button type="button" onClick={download}>Download station note</button>
<button className="cg-secondary" type="button" onClick={()=>{Ss('');
Sa('');
Sdte('');
Sc('Not checked');
Sn('');
Sd([]);
Sm('Worksheet cleared.')}}>Clear</button>
</div>
<p className="cg-status" aria-live="polite">{message||'No broadcast or personal listening data is collected by this page.'}</p>
</article>
</section>
<aside className="cg-side">
<article className="cg-card">
<h2>Sources to check</h2>
<ul>{cfg.verify.map(x=>
<li key={x}>{x}</li>)}</ul>
<p className="cg-muted">Prefer a station-published schedule with a visible update date.</p>
</article>
<article className="cg-card">
<h2>Accessible listening</h2>
<ul>
<li>Ask for text alternatives if audio-only content is a barrier.</li>
<li>Confirm the availability of repeat broadcasts.</li>
<li>Do not assume an online stream is official unless linked by the station.</li>
<li>Share corrections through the published station channel.</li>
</ul>
</article>
</aside>
</div>
</main>}
