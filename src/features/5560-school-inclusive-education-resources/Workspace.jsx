import React,{useMemo,useState}from'react';
import'./workspace.css';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
const cfg={
  "title": "Government School Inclusive Education Resource Contact Directory",
  "summary": "Help families identify the public-school or district office responsible for inclusive education support and prepare a resource enquiry. Availability, eligibility and support plans must be confirmed by the competent education authority.",
  "tasks": [
    {
      "id": "school",
      "label": "Identify the school and education authority",
      "detail": "Record the school, block, district and relevant State/UT education department."
    },
    {
      "id": "resource",
      "label": "Clarify the support being requested",
      "detail": "Describe the learning, communication, mobility, classroom-access or assistive-resource need without entering a diagnosis."
    },
    {
      "id": "contact",
      "label": "Find the designated inclusive-education contact",
      "detail": "Check the school office, block resource centre, district inclusive-education coordinator or official department directory."
    },
    {
      "id": "availability",
      "label": "Ask what support is currently available",
      "detail": "Confirm whether a resource teacher, special educator, assistive device or accessible learning material is available."
    },
    {
      "id": "process",
      "label": "Verify assessment and referral requirements",
      "detail": "Ask which official process is required and whether parent/guardian consent or a school meeting is needed."
    },
    {
      "id": "access",
      "label": "Check reasonable accommodation arrangements",
      "detail": "Discuss accessible formats, classroom access, examination support and transport arrangements with the school."
    },
    {
      "id": "followup",
      "label": "Record the agreed next step",
      "detail": "Keep the meeting date, responsible office and follow-up route without publishing sensitive student information."
    }
  ],
  "prompts": [
    "Who is the designated inclusive-education contact for this school or block?",
    "Which support resources are available and how are they allocated?",
    "What consent or referral process applies?",
    "How can a family request an accessible format or classroom accommodation?"
  ],
  "verify": [
    "School head / inclusion coordinator and school management",
    "Block Resource Centre / district education office",
    "State/UT education department's inclusive-education directory",
    "Official Samagra Shiksha or relevant education-scheme guidance"
  ]
};

export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[school,Ss]=useState(''),[district,Sd2]=useState(''),[date,Sdt]=useState(''),[resource,Sr]=useState('Not specified'),[notes,Sn]=useState(''),[msg,Sm]=useState('');
const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:school,authority:district,date,category:resource,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[school,district,date,resource,notes,done]);
const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);
function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');
a.href=u;
a.download='inclusive-education-resource-enquiry.txt';
a.click();
URL.revokeObjectURL(u);
Sm('Resource enquiry note downloaded.')}return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Education access · Inclusive learning</span>
<h1>{cfg.title}</h1>
<p>{cfg.summary}</p>
<div className="cg-alert" role="note">
<b>Student privacy:</b> Do not enter a student's name, diagnosis, disability certificate number or medical record in this workspace. Discuss individual support through the school's confidential official process.</div>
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
<span className="cg-kicker">01 · Identify support</span>
<h2>Inclusive education checklist</h2>
<input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search resources…"/>{items.map(x=>
<label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}>
<input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/>
<span>
<b>{x.label}</b>
<small>{x.detail}</small>
</span>
</label>)}{!items.length&&<p className="cg-muted">No matching resources.</p>}</article>
<article className="cg-card">
<span className="cg-kicker">02 · Ask the school</span>
<h2>Questions for the inclusion contact</h2>
<ul>{cfg.prompts.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="cg-card">
<span className="cg-kicker">03 · Prepare a non-sensitive enquiry</span>
<h2>Resource worksheet</h2>
<div className="cg-fields">
<label>School name<input value={school} onChange={e=>Ss(e.target.value)} maxLength={140}/>
</label>
<label>Block / district<input value={district} onChange={e=>Sd2(e.target.value)} maxLength={140}/>
</label>
<label>Date of enquiry<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/>
</label>
<label>Resource category<select value={resource} onChange={e=>Sr(e.target.value)}>
<option>Not specified</option>
<option>Special educator / resource teacher</option>
<option>Accessible learning material</option>
<option>Assistive device / technology</option>
<option>Classroom / campus access</option>
<option>Examination accommodation</option>
<option>Referral / assessment process</option>
</select>
</label>
<label className="cg-wide">Questions / agreed next step<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record the public resource requested and the responsible office. Do not enter student identifiers or health information."/>
</label>
</div>
<div className="cg-actions">
<button type="button" onClick={download}>Download enquiry note</button>
<button className="cg-secondary" type="button" onClick={()=>{Ss('');
Sd2('');
Sdt('');
Sr('Not specified');
Sn('');
Sd([]);
Sm('Worksheet cleared.')}}>Clear</button>
</div>
<p className="cg-status" aria-live="polite">{msg||'This workspace does not determine eligibility or allocate educational support.'}</p>
</article>
</section>
<aside className="cg-side">
<article className="cg-card">
<h2>Where to verify contacts</h2>
<ul>{cfg.verify.map(x=>
<li key={x}>{x}</li>)}</ul>
</article>
<article className="cg-card">
<h2>Confidential support</h2>
<ul>
<li>Use the school's confidential contact process.</li><li>Ask before sharing documents or assessments.</li><li>Request accessible communication where needed.</li><li>Keep meeting notes private.</li></ul></article></aside></div></main>}
