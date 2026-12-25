import React,{useMemo,useState}from'react';
import'./workspace.css';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
const cfg={
  "title": "Government Old Age Home Admission Enquiry and Inspection Information Guide",
  "summary": "Prepare an enquiry about a government old age home's admission process, eligibility, published facilities and inspection information. Admission availability and care arrangements must be confirmed directly with the responsible authority.",
  "tasks": [
    {
      "id": "home",
      "label": "Identify the home and managing department",
      "detail": "Confirm the facility name, district, ownership and responsible social welfare or senior-citizen department."
    },
    {
      "id": "eligibility",
      "label": "Check admission eligibility and priority rules",
      "detail": "Verify age, residency, income, support needs and any priority criteria from the current official notice."
    },
    {
      "id": "vacancy",
      "label": "Ask how vacancies and waiting lists are updated",
      "detail": "Do not assume a published directory or old vacancy notice reflects current capacity."
    },
    {
      "id": "fees",
      "label": "Verify charges and included services",
      "detail": "Check whether accommodation, meals, healthcare support and other services have separate charges."
    },
    {
      "id": "inspection",
      "label": "Locate public inspection and compliance information",
      "detail": "Ask which inspection reports or facility standards are publicly available and their publication dates."
    },
    {
      "id": "safeguarding",
      "label": "Review grievance and safeguarding arrangements",
      "detail": "Confirm the official complaint contact, visitor policy and emergency escalation process without requesting resident identities."
    },
    {
      "id": "visit",
      "label": "Confirm a safe enquiry or visit process",
      "detail": "Check visiting hours, appointment rules, accessibility and what information a prospective resident or family may bring."
    }
  ],
  "prompts": [
    "Who is eligible under the current admission rules?",
    "How are vacancies and waiting lists confirmed?",
    "Are inspection reports and service standards publicly available?",
    "What is the official grievance and safeguarding route?"
  ],
  "verify": [
    "State/UT social welfare or senior-citizen department",
    "District social welfare office and official old-age-home directory",
    "Facility's published admission, fee and visitor rules",
    "Public inspection / monitoring reports and grievance channel"
  ]
};

export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[home,Sh]=useState(''),[district,Sd2]=useState(''),[date,Sdt]=useState(''),[status,Ss]=useState('Not confirmed'),[notes,Sn]=useState(''),[msg,Sm]=useState('');
const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:home,authority:district,date,category:status,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[home,district,date,status,notes,done]);
const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);
function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');
a.href=u;
a.download='old-age-home-admission-enquiry.txt';
a.click();
URL.revokeObjectURL(u);
Sm('Facility enquiry note downloaded. Confirm admission and visit details with the department.')}return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Senior citizen services · Residential care</span>
<h1>{cfg.title}</h1>
<p>{cfg.summary}</p>
<div className="cg-alert" role="note">
<b>Resident dignity:</b> Do not enter residents' names, health details, room numbers or private family information. Confirm current admission and safeguarding arrangements through the official facility process.</div><div className="cg-progress"><div><span>Preparation progress</span><b>{p.completed}/{p.total} · {p.percent}%</b></div><div className="cg-track"><i style={{width:p.percent+'%'}}/></div></div></header><div className="cg-grid"><section className="cg-main"><article className="cg-card"><span className="cg-kicker">01 · Verify the facility</span><h2>Admission and inspection checklist</h2><input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search checks…"/>{items.map(x=><label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}><input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/><span><b>{x.label}</b><small>{x.detail}</small></span></label>)}{!items.length&&<p className="cg-muted">No matching checks.</p>}</article><article className="cg-card"><span className="cg-kicker">02 · Ask the facility</span><h2>Questions before an enquiry or visit</h2><ul>{cfg.prompts.map(x=><li key={x}>{x}</li>)}</ul></article><article className="cg-card"><span className="cg-kicker">03 · Keep a reference</span><h2>Facility worksheet</h2><div className="cg-fields"><label>Home / facility name<input value={home} onChange={e=>Sh(e.target.value)} maxLength={140}/></label><label>District / managing department<input value={district} onChange={e=>Sd2(e.target.value)} maxLength={140}/></label><label>Date information checked<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/></label><label>Enquiry status<select value={status} onChange={e=>Ss(e.target.value)}><option>Not confirmed</option><option>Admission notice located</option><option>Vacancy / waiting-list information located</option><option>Inspection report located</option><option>Visit process confirmed by office</option><option>Details unclear</option></select></label><label className="cg-wide">Public facility information / questions<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record public admission rules, fee details, report date or questions. Do not include resident details."/></label></div><div className="cg-actions"><button type="button" onClick={download}>Download enquiry note</button><button className="cg-secondary" type="button" onClick={()=>{Sh('');Sd2('');Sdt('');Ss('Not confirmed');Sn('');Sd([]);Sm('Worksheet cleared.')}}>Clear</button></div><p className="cg-status" aria-live="polite">{msg||'No vacancy, admission decision or inspection result is verified by this workspace.'}</p></article></section><aside className="cg-side"><article className="cg-card"><h2>Official sources</h2><ul>{cfg.verify.map(x=><li key={x}>{x}</li>)}</ul></article><article className="cg-card"><h2>Respectful facility checks</h2><ul><li>Ask permission before visiting or taking photographs.</li><li>Do not publish resident identities.</li><li>Request written fee and service information.</li><li>Use the official safeguarding contact for concerns.</li></ul></article></aside></div></main>}
