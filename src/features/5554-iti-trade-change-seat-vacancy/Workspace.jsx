import React,{useMemo,useState}from'react';
import'./workspace.css';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
const cfg={
  "title": "Government ITI Trade Change and Seat Vacancy Enquiry Checklist",
  "summary": "Prepare an enquiry about changing an ITI trade or checking seat vacancies using the institute's current admission rules, counselling schedule and official vacancy notices.",
  "tasks": [
    {
      "id": "institute",
      "label": "Identify the ITI and admission authority",
      "detail": "Confirm the institute, State/UT admission portal and current session."
    },
    {
      "id": "policy",
      "label": "Check whether trade change is permitted",
      "detail": "Ask about the official window, eligibility, attendance, merit and approval requirements."
    },
    {
      "id": "vacancy",
      "label": "Verify the seat vacancy notice",
      "detail": "Check trade, unit, shift, category, institute and publication date; old vacancy lists may be stale."
    },
    {
      "id": "eligibility",
      "label": "Confirm category and qualification conditions",
      "detail": "Use the current prospectus or admission authority instructions."
    },
    {
      "id": "documents",
      "label": "Prepare the official document checklist",
      "detail": "Check transfer, marks, identity and category documents only as listed by the authority."
    },
    {
      "id": "fees",
      "label": "Ask about fee adjustment and refund",
      "detail": "Confirm whether any fee difference, refund or fresh payment applies before making a payment."
    },
    {
      "id": "receipt",
      "label": "Keep the application acknowledgement",
      "detail": "Record the official reference, submission date and counselling or reporting instructions."
    }
  ],
  "prompts": [
    "Is a trade change allowed after admission in this session?",
    "Which portal or office publishes the current seat matrix?",
    "How are vacancies allocated and what merit or category rules apply?",
    "Will fees or scholarship status change after a trade transfer?"
  ],
  "verify": [
    "State/UT ITI admission portal and current prospectus",
    "Government ITI principal / admission office",
    "Official counselling, seat-matrix and vacancy notice",
    "Published fee, refund and trade-transfer rules"
  ]
};

export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[iti,Si]=useState(''),[trade,St]=useState(''),[date,Sdt]=useState(''),[status,Ss]=useState('Not checked'),[notes,Sn]=useState(''),[msg,Sm]=useState('');
const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:iti,authority:trade,date,category:status,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[iti,trade,date,status,notes,done]);
const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);
function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');
a.href=u;
a.download='iti-trade-change-enquiry.txt';
a.click();
URL.revokeObjectURL(u);
Sm('Trade-change enquiry note downloaded. Verify current vacancies with the ITI.')}return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Vocational education · ITI admission</span>
<h1>{cfg.title}</h1>
<p>{cfg.summary}</p>
<div className="cg-alert" role="note">
<b>Vacancy caution:</b> This page does not show live seat availability or guarantee a trade change. Use the current session's official seat matrix and institute instructions.</div><div className="cg-progress"><div><span>Preparation progress</span><b>{p.completed}/{p.total} · {p.percent}%</b></div><div className="cg-track"><i style={{width:p.percent+'%'}}/></div></div></header><div className="cg-grid"><section className="cg-main"><article className="cg-card"><span className="cg-kicker">01 · Check admission rules</span><h2>Trade change and vacancy checklist</h2><input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search requirements…"/>{items.map(x=><label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}><input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/><span><b>{x.label}</b><small>{x.detail}</small></span></label>)}{!items.length&&<p className="cg-muted">No matching requirements.</p>}</article><article className="cg-card"><span className="cg-kicker">02 · Ask the admission office</span><h2>Questions to confirm</h2><ul>{cfg.prompts.map(x=><li key={x}>{x}</li>)}</ul></article><article className="cg-card"><span className="cg-kicker">03 · Keep a reference</span><h2>Trade enquiry worksheet</h2><div className="cg-fields"><label>ITI / institute<input value={iti} onChange={e=>Si(e.target.value)} maxLength={140}/></label><label>Current → requested trade<input value={trade} onChange={e=>St(e.target.value)} maxLength={140} placeholder="Trade names only"/></label><label>Date vacancy information checked<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/></label><label>Information status<select value={status} onChange={e=>Ss(e.target.value)}><option>Not checked</option><option>Current prospectus located</option><option>Vacancy notice located</option><option>Trade-change window confirmed</option><option>Office clarification pending</option></select></label><label className="cg-wide">Notice reference / office response<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record the notice date, unit, shift or non-sensitive response. Do not enter student identifiers."/></label></div><div className="cg-actions"><button type="button" onClick={download}>Download enquiry note</button><button className="cg-secondary" type="button" onClick={()=>{Si('');St('');Sdt('');Ss('Not checked');Sn('');Sd([]);Sm('Worksheet cleared.')}}>Clear</button></div><p className="cg-status" aria-live="polite">{msg||'No admission or trade-transfer request is submitted here.'}</p></article></section><aside className="cg-side"><article className="cg-card"><h2>Official sources</h2><ul>{cfg.verify.map(x=><li key={x}>{x}</li>)}</ul></article><article className="cg-card"><h2>Before accepting a seat</h2><ul><li>Confirm trade, unit and shift from the current notice.</li><li>Ask about attendance and syllabus implications.</li><li>Verify fee adjustment in writing.</li><li>Keep the counselling acknowledgement.</li></ul></article></aside></div></main>}
