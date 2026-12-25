import React,{useMemo,useState}from'react';import'./workspace.css';import{buildRecord,getProgress,matchesQuery}from'./engine.js';const cfg={
  "title": "Government Scheme Application Rejection Reason Classification and Remedy Knowledge Base",
  "summary": "Classify a scheme application's stated rejection or return reason and prepare a rule-based enquiry through the official remedy channel.",
  "tasks": [
    {
      "id": "notice",
      "label": "Read the exact rejection or return notice",
      "detail": "Use the official portal message or written communication and note the date and issuing authority."
    },
    {
      "id": "category",
      "label": "Classify the stated issue",
      "detail": "Separate missing document, eligibility, data mismatch, duplicate record, deadline, verification or technical issue."
    },
    {
      "id": "rule",
      "label": "Find the scheme rule linked to the reason",
      "detail": "Check the current scheme guideline or official FAQ; do not infer eligibility from a generic label."
    },
    {
      "id": "remedy",
      "label": "Confirm the official correction or appeal route",
      "detail": "Ask whether the issue can be corrected, resubmitted, reviewed or appealed and note any deadline."
    },
    {
      "id": "evidence",
      "label": "Prepare only relevant supporting records",
      "detail": "Use the official checklist and keep identity, bank and medical documents private."
    },
    {
      "id": "contact",
      "label": "Identify the responsible office",
      "detail": "Confirm the scheme nodal officer, implementing agency or grievance authority."
    },
    {
      "id": "receipt",
      "label": "Retain the correction or grievance acknowledgement",
      "detail": "Record the reference and follow-up instructions after using the official channel."
    }
  ],
  "prompts": [
    "What exact reason and rule does the rejection notice cite?",
    "Is the application returned for correction or finally rejected?",
    "What is the official review or appeal deadline?",
    "Which office owns the correction and what acknowledgement is issued?"
  ],
  "verify": [
    "Scheme's official portal and rejection notice",
    "Current scheme guidelines / official FAQ",
    "Implementing agency or scheme nodal officer",
    "Official grievance, review or appeal instructions"
  ]
};export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[scheme,Ss]=useState(''),[office,So]=useState(''),[date,Sdt]=useState(''),[reason,Sr]=useState('Not classified'),[notes,Sn]=useState(''),[msg,Sm]=useState('');const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:scheme,authority:office,date,category:reason,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[scheme,office,date,reason,notes,done]);const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='scheme-rejection-remedy-notes.txt';a.click();URL.revokeObjectURL(u);Sm('Remedy preparation note downloaded. Check the official notice and deadline.')}return <main className="srr-page"><header className="srr-hero"><span className="srr-kicker">Government schemes · Application remedies</span><h1>{cfg.title}</h1><p>{cfg.summary}</p><div className="srr-alert" role="note"><b>Notice-first approach:</b> A rejection label alone does not establish the legal reason or remedy. Read the exact official notice and verify the applicable scheme rule and deadline.</div><div className="srr-progress"><div><span>Remedy preparation</span><b>{p.completed}/{p.total} · {p.percent}%</b></div><div className="srr-track"><i style={{width:p.percent+'%'}}/></div></div></header><div className="srr-grid"><section className="srr-main"><article className="srr-card"><span className="srr-kicker">01 · Understand the reason</span><h2>Rejection and remedy checklist</h2><input className="srr-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search reason or remedy…"/>{items.map(x=><label className={done.includes(x.id)?'srr-task done':'srr-task'} key={x.id}><input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/><span><b>{x.label}</b><small>{x.detail}</small></span></label>)}</article><article className="srr-card"><span className="srr-kicker">02 · Ask the scheme office</span><h2>Questions to clarify</h2><ul>{cfg.prompts.map(x=><li key={x}>{x}</li>)}</ul></article><article className="srr-card"><span className="srr-kicker">03 · Keep a private case note</span><h2>Remedy worksheet</h2><div className="srr-fields"><label>Scheme name<input value={scheme} onChange={e=>Ss(e.target.value)} maxLength={140}/></label><label>Implementing office<input value={office} onChange={e=>So(e.target.value)} maxLength={140}/></label><label>Notice date<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/></label><label>Stated reason category<select value={reason} onChange={e=>Sr(e.target.value)}><option>Not classified</option><option>Missing document</option><option>Eligibility / rule condition</option><option>Data mismatch</option><option>Duplicate / prior application</option><option>Deadline / late submission</option><option>Verification pending</option><option>Technical / portal issue</option><option>Reason unclear</option></select></label><label className="srr-wide">Exact non-sensitive notice wording / remedy question<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record the reason text without applicant IDs, Aadhaar, bank details or private documents."/></label></div><div className="srr-actions"><button type="button" onClick={download}>Download remedy note</button><button className="srr-secondary" type="button" onClick={()=>{Ss('');So('');Sdt('');Sr('Not classified');Sn('');Sd([]);Sm('Worksheet cleared.')}}>Clear</button></div><p className="srr-status" aria-live="polite">{msg||'This guide does not decide eligibility or submit an appeal.'}</p></article></section><aside className="srr-side"><article className="srr-card"><h2>Official sources</h2><ul>{cfg.verify.map(x=><li key={x}>{x}</li>)}</ul></article><article className="srr-card"><h2>Before requesting review</h2><ul><li>Keep the original notice and date.</li><li>Check any stated response deadline.</li><li>Use the scheme's official correction route.</li><li>Retain the acknowledgement.</li></ul></article></aside></div></main>}
