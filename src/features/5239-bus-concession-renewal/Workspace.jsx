import React,{useMemo,useState}from'react';import'./workspace.css';import{buildRecord,getProgress,matchesQuery}from'./engine.js';const cfg={
  "title": "Public Bus Concession Renewal Status Explanation Guide",
  "summary": "Prepare an enquiry about a public bus concession renewal and understand common application status labels. The operator or transport department must confirm eligibility and live status.",
  "tasks": [
    {
      "id": "scheme",
      "label": "Identify the concession scheme and operator",
      "detail": "Confirm the State/UT, transport corporation and concession category."
    },
    {
      "id": "eligibility",
      "label": "Check current renewal eligibility",
      "detail": "Use the latest official scheme rules, age/student/disability category and validity period."
    },
    {
      "id": "documents",
      "label": "Review the current renewal document list",
      "detail": "Use only the official checklist and keep identity or eligibility documents private."
    },
    {
      "id": "submit",
      "label": "Confirm the official renewal channel",
      "detail": "Check whether renewal is online, at a pass counter or through an authorised institution."
    },
    {
      "id": "status",
      "label": "Understand the displayed status",
      "detail": "Distinguish draft, submitted, under review, returned, approved, printed and dispatched states as defined by the operator."
    },
    {
      "id": "payment",
      "label": "Verify any official fee or concession",
      "detail": "Check the published fee, concession amount, payment receipt and refund terms."
    },
    {
      "id": "followup",
      "label": "Keep the acknowledgement and escalation route",
      "detail": "Use the official helpdesk and retain the renewal reference privately."
    }
  ],
  "prompts": [
    "What validity period and renewal window apply?",
    "Which documents are required for this concession category?",
    "What does the exact portal status mean?",
    "Which office handles a returned or delayed renewal?"
  ],
  "verify": [
    "State/UT transport department or public bus operator portal",
    "Official concession policy and renewal notice",
    "Authorised pass counter / institution contact",
    "Published helpdesk and grievance channel"
  ]
};export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[scheme,Ss]=useState(''),[operator,So]=useState(''),[date,Sdt]=useState(''),[status,Ss2]=useState('Not checked'),[notes,Sn]=useState(''),[msg,Sm]=useState('');const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:scheme,authority:operator,date,category:status,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[scheme,operator,date,status,notes,done]);const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='bus-concession-renewal-notes.txt';a.click();URL.revokeObjectURL(u);Sm('Renewal reference note downloaded.')}return <main className="bcr-page"><header className="bcr-hero"><span className="bcr-kicker">Public transport · Concession renewal</span><h1>{cfg.title}</h1><p>{cfg.summary}</p><div className="bcr-alert" role="note"><b>Status caution:</b> This page does not connect to a transport portal. Application status, concession eligibility and pass validity must be confirmed by the issuing operator.</div><div className="bcr-progress"><div><span>Preparation progress</span><b>{p.completed}/{p.total} · {p.percent}%</b></div><div className="bcr-track"><i style={{width:p.percent+'%'}}/></div></div></header><div className="bcr-grid"><section className="bcr-main"><article className="bcr-card"><span className="bcr-kicker">01 · Check requirements</span><h2>Renewal checklist</h2><input className="bcr-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search requirements…"/>{items.map(x=><label className={done.includes(x.id)?'bcr-task done':'bcr-task'} key={x.id}><input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/><span><b>{x.label}</b><small>{x.detail}</small></span></label>)}</article><article className="bcr-card"><span className="bcr-kicker">02 · Ask the operator</span><h2>Questions to confirm</h2><ul>{cfg.prompts.map(x=><li key={x}>{x}</li>)}</ul></article><article className="bcr-card"><span className="bcr-kicker">03 · Keep a reference</span><h2>Renewal worksheet</h2><div className="bcr-fields"><label>Concession scheme<input value={scheme} onChange={e=>Ss(e.target.value)} maxLength={140}/></label><label>Transport operator / counter<input value={operator} onChange={e=>So(e.target.value)} maxLength={140}/></label><label>Date status checked<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/></label><label>Displayed status<select value={status} onChange={e=>Ss2(e.target.value)}><option>Not checked</option><option>Draft / not submitted</option><option>Submitted / under review</option><option>Returned for correction</option><option>Approved</option><option>Pass printed / dispatched</option><option>Status unclear</option></select></label><label className="bcr-wide">Exact status wording / official response<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record only non-sensitive status text and official instructions. Do not enter pass number or identity details."/></label></div><div className="bcr-actions"><button type="button" onClick={download}>Download renewal note</button><button className="bcr-secondary" type="button" onClick={()=>{Ss('');So('');Sdt('');Ss2('Not checked');Sn('');Sd([]);Sm('Worksheet cleared.')}}>Clear</button></div><p className="bcr-status" aria-live="polite">{msg||'The status entered is user-reported and not verified by this guide.'}</p></article></section><aside className="bcr-side"><article className="bcr-card"><h2>Official sources</h2><ul>{cfg.verify.map(x=><li key={x}>{x}</li>)}</ul></article><article className="bcr-card"><h2>Renewal reminders</h2><ul><li>Check the validity end date.</li><li>Use official payment channels only.</li><li>Keep the application acknowledgement.</li><li>Do not share OTPs or pass credentials.</li></ul></article></aside></div></main>}