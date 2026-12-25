import React,{useMemo,useState}from'react';

import'./workspace.css';

import{buildRecord,getProgress,matchesQuery}from'./engine.js';

const cfg={
  "title": "Government Women’s Working Hostel Enquiry and Facility Checklist",
  "summary": "Prepare an enquiry about a government women's working hostel, published eligibility, accommodation terms and safety or accessibility facilities. Availability and admission rules must be confirmed with the responsible authority.",
  "tasks": [
    {
      "id": "facility",
      "label": "Identify the hostel and managing authority",
      "detail": "Confirm the official hostel name, location, department and whether it serves working women or another defined group."
    },
    {
      "id": "eligibility",
      "label": "Check current eligibility and priority rules",
      "detail": "Verify age, employment, income, residency and any priority conditions from the current official notice."
    },
    {
      "id": "vacancy",
      "label": "Ask how vacancy and waiting lists are communicated",
      "detail": "Do not treat an old vacancy notice or directory entry as current room availability."
    },
    {
      "id": "fees",
      "label": "Verify rent, deposit and included services",
      "detail": "Check the current written fee schedule, utility terms, refund conditions and payment method."
    },
    {
      "id": "safety",
      "label": "Review published safety and visitor arrangements",
      "detail": "Ask about entry procedures, emergency contacts, grievance handling and visitor rules without exposing resident details."
    },
    {
      "id": "access",
      "label": "Check accessibility and essential facilities",
      "detail": "Confirm water, sanitation, transport access, mobility support and any accommodation needs with the manager."
    },
    {
      "id": "admission",
      "label": "Prepare the official application and visit process",
      "detail": "Use only the current application form and confirm office hours and appointment requirements."
    }
  ],
  "prompts": [
    "Who is eligible under the latest admission notice?",
    "How are vacancies and waiting-list updates published?",
    "What safety, emergency and grievance arrangements are documented?",
    "Which fees and services are included in the written hostel rules?"
  ],
  "verify": [
    "State/UT women and child development / social welfare department",
    "Official working-women hostel scheme or facility notice",
    "Hostel manager's published contact and admission rules",
    "Current fee schedule, grievance and emergency information"
  ]
};

export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[hostel,Sh]=useState(''),[district,Sd2]=useState(''),[date,Sdt]=useState(''),[status,Ss]=useState('Not confirmed'),[notes,Sn]=useState(''),[msg,Sm]=useState('');

const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:hostel,authority:district,date,category:status,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[hostel,district,date,status,notes,done]);

const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);

function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');

a.href=u;

a.download='working-hostel-enquiry-checklist.txt';

a.click();

URL.revokeObjectURL(u);

Sm('Hostel enquiry checklist downloaded.')}return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Accommodation · Working women</span>
<h1>{cfg.title}</h1>
<p>{cfg.summary}</p>
<div className="cg-alert" role="note">
<b>Resident privacy:</b> Do not request or publish residents' names, room numbers, phone numbers or security arrangements. Confirm safety information directly with the responsible authority.</div><div className="cg-progress"><div><span>Preparation progress</span><b>{p.completed}/{p.total} · {p.percent}%</b></div><div className="cg-track"><i style={{width:p.percent+'%'}}/></div></div></header><div className="cg-grid"><section className="cg-main"><article className="cg-card"><span className="cg-kicker">01 · Prepare</span><h2>Hostel enquiry checklist</h2><input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search checklist…"/>{items.map(x=><label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}><input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/><span><b>{x.label}</b><small>{x.detail}</small></span></label>)}{!items.length&&<p className="cg-muted">No matching items.</p>}</article><article className="cg-card"><span className="cg-kicker">02 · Confirm before visiting</span><h2>Questions for the hostel office</h2><ul>{cfg.prompts.map(x=><li key={x}>{x}</li>)}</ul></article><article className="cg-card"><span className="cg-kicker">03 · Keep an enquiry record</span><h2>Facility worksheet</h2><div className="cg-fields"><label>Hostel / facility name<input value={hostel} onChange={e=>Sh(e.target.value)} maxLength={140}/></label><label>District / managing department<input value={district} onChange={e=>Sd2(e.target.value)} maxLength={140}/></label><label>Date information checked<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/></label><label>Enquiry status<select value={status} onChange={e=>Ss(e.target.value)}><option>Not confirmed</option><option>Eligibility notice located</option><option>Vacancy information located</option><option>Visit / appointment confirmed by office</option><option>Details unclear — contact department</option></select></label><label className="cg-wide">Questions / facility information<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record public eligibility, fee or facility information. Do not enter resident details or security-sensitive information."/></label></div><div className="cg-actions"><button type="button" onClick={download}>Download enquiry note</button><button className="cg-secondary" type="button" onClick={()=>{Sh('');Sd2('');Sdt('');Ss('Not confirmed');Sn('');Sd([]);Sm('Worksheet cleared.')}}>Clear</button></div><p className="cg-status" aria-live="polite">{msg||'No application is submitted and no vacancy is confirmed by this workspace.'}</p></article></section><aside className="cg-side"><article className="cg-card"><h2>Official sources</h2><ul>{cfg.verify.map(x=><li key={x}>{x}</li>)}</ul></article><article className="cg-card"><h2>Before sharing information</h2><ul><li>Use only official application channels.</li><li>Ask how documents are handled and retained.</li><li>Do not send money to personal accounts.</li><li>Keep emergency contacts from official notices.</li></ul></article></aside></div></main>}
