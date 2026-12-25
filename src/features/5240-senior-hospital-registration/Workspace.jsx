import React,{useMemo,useState}from'react';import'./workspace.css';import{buildRecord,getProgress,matchesQuery}from'./engine.js';const cfg={
  "title": "Senior Citizen Government Hospital Registration Assistance Checklist",
  "summary": "Prepare a hospital registration visit and verify senior-citizen support, accessibility and official requirements.",
  "tasks": [
    {
      "id": "facility",
      "label": "Identify the government hospital and registration counter",
      "detail": "Confirm the hospital, department, registration hours and official patient-help desk."
    },
    {
      "id": "documents",
      "label": "Check the current registration document list",
      "detail": "Use only the hospital's published requirements; avoid sharing identity documents in this workspace."
    },
    {
      "id": "priority",
      "label": "Ask about senior-citizen assistance",
      "detail": "Confirm whether a help desk, queue support, accessible counter or attendant assistance is available."
    },
    {
      "id": "records",
      "label": "Prepare existing hospital record details privately",
      "detail": "Keep any patient ID or prior visit details private and provide them only through the hospital's official process."
    },
    {
      "id": "access",
      "label": "Check accessibility and language support",
      "detail": "Ask about ramps, lifts, seating, wheelchair support and language assistance."
    },
    {
      "id": "fees",
      "label": "Verify registration and service charges",
      "detail": "Confirm whether registration is free or chargeable and request an official receipt where applicable."
    },
    {
      "id": "followup",
      "label": "Keep the registration acknowledgement",
      "detail": "Ask how to correct an entry or retrieve the hospital registration number."
    }
  ],
  "prompts": [
    "Where is the official registration counter and what are its hours?",
    "What senior-citizen assistance is currently available?",
    "Which documents are required for a first visit or record lookup?",
    "How can an incorrect registration entry be corrected?"
  ],
  "verify": [
    "Hospital's official patient registration notice",
    "Hospital help desk / medical superintendent office",
    "State/UT health department hospital directory",
    "Official patient-rights and grievance contact"
  ]
};export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[hospital,Sh]=useState(''),[district,Sd2]=useState(''),[date,Sdt]=useState(''),[status,Ss]=useState('Not checked'),[notes,Sn]=useState(''),[msg,Sm]=useState('');const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:hospital,authority:district,date,category:status,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[hospital,district,date,status,notes,done]);const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='senior-hospital-registration-notes.txt';a.click();URL.revokeObjectURL(u);Sm('Visit preparation note downloaded.')}return <main className="shw-page"><header className="shw-hero"><span className="shw-kicker">Hospital access · Senior citizen support</span><h1>{cfg.title}</h1><p>{cfg.summary}</p><div className="shw-alert" role="note"><b>Privacy:</b> Do not enter patient names, Aadhaar numbers, medical history or hospital ID numbers. Confirm support arrangements with the hospital before travelling.</div><div className="shw-progress"><div><span>Visit preparation</span><b>{p.completed}/{p.total} · {p.percent}%</b></div><div className="shw-track"><i style={{width:p.percent+'%'}}/></div></div></header><div className="shw-grid"><section className="shw-main"><article className="shw-card"><span className="shw-kicker">01 · Prepare</span><h2>Registration checklist</h2><input aria-label="Search checklist" className="shw-search" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search checklist…"/>{items.map(x=><label className={done.includes(x.id)?'shw-task done':'shw-task'} key={x.id}><input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/><span><b>{x.label}</b><small>{x.detail}</small></span></label>)}</article><article className="shw-card"><span className="shw-kicker">02 · Ask the hospital</span><h2>Questions for the help desk</h2><ul>{cfg.prompts.map(x=><li key={x}>{x}</li>)}</ul></article><article className="shw-card"><span className="shw-kicker">03 · Keep a reference</span><h2>Visit worksheet</h2><div className="shw-fields"><label>Hospital name<input value={hospital} onChange={e=>Sh(e.target.value)} maxLength={140}/></label><label>City / district<input value={district} onChange={e=>Sd2(e.target.value)} maxLength={140}/></label><label>Date of visit / enquiry<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/></label><label>Information status<select value={status} onChange={e=>Ss(e.target.value)}><option>Not checked</option><option>Registration requirements located</option><option>Senior help desk confirmed</option><option>Accessibility information confirmed</option><option>Office clarification pending</option></select></label><label className="shw-wide">Non-sensitive office instructions<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record counter location, published hours or questions. Do not enter patient identifiers."/></label></div><div className="shw-actions"><button onClick={download} type="button">Download visit note</button><button className="shw-secondary" onClick={()=>{Sh('');Sd2('');Sdt('');Ss('Not checked');Sn('');Sd([]);Sm('Worksheet cleared.')}} type="button">Clear</button></div><p className="shw-status" aria-live="polite">{msg||'This page does not register a patient or access hospital records.'}</p></article></section><aside className="shw-side"><article className="shw-card"><h2>Official sources</h2><ul>{cfg.verify.map(x=><li key={x}>{x}</li>)}</ul></article><article className="shw-card"><h2>Accessible visit tips</h2><ul><li>Ask about step-free access and seating.</li><li>Confirm counter hours before leaving.</li><li>Use only official patient-help contacts.</li><li>Keep documents private and secure.</li></ul></article></aside></div></main>}