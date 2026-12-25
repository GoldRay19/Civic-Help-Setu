import React,{useMemo,useState}from'react';import'./workspace.css';import{buildRecord,getProgress,matchesQuery}from'./engine.js';const cfg={
  "title": "Public Higher Education Examination Accommodation Request and Appeal Navigator",
  "summary": "Organise an examination accommodation request and verify the applicable institutional policy, deadline and review route.",
  "tasks": [
    {
      "id": "policy",
      "label": "Find the current examination accommodation policy",
      "detail": "Check the university, board or examination authority's current regulations and circulars."
    },
    {
      "id": "deadline",
      "label": "Confirm request and appeal deadlines",
      "detail": "Verify submission, supporting-record and review dates for the current examination cycle."
    },
    {
      "id": "request",
      "label": "Identify the permitted accommodation",
      "detail": "Clarify the requested format or support, such as accessible paper, extra time, scribe or assistive arrangement, where allowed."
    },
    {
      "id": "documents",
      "label": "Check supporting-document requirements",
      "detail": "Use only the official list and submit sensitive records through the institution's secure process."
    },
    {
      "id": "authority",
      "label": "Find the authorised decision-maker",
      "detail": "Confirm the examination cell, disability support office, registrar or designated committee."
    },
    {
      "id": "decision",
      "label": "Understand the written decision",
      "detail": "Distinguish acknowledgement, under-review, approved, partially approved and declined states."
    },
    {
      "id": "appeal",
      "label": "Prepare the official review route",
      "detail": "Ask for the reason, appeal window, required format and acknowledgement process."
    }
  ],
  "prompts": [
    "Which policy and examination cycle apply to this request?",
    "What is the last date for an initial request or appeal?",
    "Which office handles confidential supporting records?",
    "How is a decision communicated and reviewed?"
  ],
  "verify": [
    "University / examination authority's current accommodation policy",
    "Examination cell and disability support office",
    "Current examination calendar and published deadlines",
    "Official grievance, review or appeal procedure"
  ]
};export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[institution,Si]=useState(''),[office,So]=useState(''),[date,Sdt]=useState(''),[stage,Ss]=useState('Not submitted'),[notes,Sn]=useState(''),[msg,Sm]=useState('');const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:institution,authority:office,date,category:stage,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[institution,office,date,stage,notes,done]);const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='exam-accommodation-request-notes.txt';a.click();URL.revokeObjectURL(u);Sm('Accommodation request preparation note downloaded.')}return <main className="ean-page"><header className="ean-hero"><span className="ean-kicker">Higher education · Examination access</span><h1>{cfg.title}</h1><p>{cfg.summary}</p><div className="ean-alert" role="note"><b>Confidentiality:</b> Do not enter diagnoses, medical history or disability certificate numbers here. Submit supporting records only through the institution's official confidential process.</div><div className="ean-progress"><div><span>Request preparation</span><b>{p.completed}/{p.total} · {p.percent}%</b></div><div className="ean-track"><i style={{width:p.percent+'%'}}/></div></div></header><div className="ean-grid"><section className="ean-main"><article className="ean-card"><span className="ean-kicker">01 · Understand the policy</span><h2>Accommodation and appeal checklist</h2><input className="ean-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search policy steps…"/>{items.map(x=><label className={done.includes(x.id)?'ean-task done':'ean-task'} key={x.id}><input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/><span><b>{x.label}</b><small>{x.detail}</small></span></label>)}</article><article className="ean-card"><span className="ean-kicker">02 · Ask the examination office</span><h2>Questions to confirm</h2><ul>{cfg.prompts.map(x=><li key={x}>{x}</li>)}</ul></article><article className="ean-card"><span className="ean-kicker">03 · Keep a non-sensitive record</span><h2>Request worksheet</h2><div className="ean-fields"><label>University / examination authority<input value={institution} onChange={e=>Si(e.target.value)} maxLength={140}/></label><label>Examination cell / support office<input value={office} onChange={e=>So(e.target.value)} maxLength={140}/></label><label>Date policy checked<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/></label><label>Request stage<select value={stage} onChange={e=>Ss(e.target.value)}><option>Not submitted</option><option>Policy located</option><option>Request submitted</option><option>Under review</option><option>Approved / partially approved</option><option>Declined — review route needed</option><option>Appeal submitted</option></select></label><label className="ean-wide">Policy reference / questions<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record the policy section, deadline and non-sensitive office response. Do not enter health information."/></label></div><div className="ean-actions"><button type="button" onClick={download}>Download request note</button><button className="ean-secondary" type="button" onClick={()=>{Si('');So('');Sdt('');Ss('Not submitted');Sn('');Sd([]);Sm('Worksheet cleared.')}}>Clear</button></div><p className="ean-status" aria-live="polite">{msg||'This page does not decide accommodation eligibility or submit an appeal.'}</p></article></section><aside className="ean-side"><article className="ean-card"><h2>Official sources</h2><ul>{cfg.verify.map(x=><li key={x}>{x}</li>)}</ul></article><article className="ean-card"><h2>Prepare securely</h2><ul><li>Check deadlines early.</li><li>Use the institution's confidential channel.</li><li>Keep acknowledgement and decision letters.</li><li>Ask for written review instructions.</li></ul></article></aside></div></main>}
