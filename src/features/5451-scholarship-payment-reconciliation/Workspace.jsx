import React,{useMemo,useState}from'react';import'./workspace.css';import{buildRecord,getProgress,matchesQuery}from'./engine.js';const cfg={
  "title": "State Scholarship Payment Reconciliation and Institution Verification Workspace",
  "summary": "Organise a scholarship payment reconciliation enquiry and verify institution and installment details through official sources.",
  "tasks": [
    {
      "id": "scheme",
      "label": "Identify the scheme and sanction period",
      "detail": "Confirm the official scheme, academic year, department and sanction communication."
    },
    {
      "id": "institution",
      "label": "Verify the institution on the official list",
      "detail": "Check the institution name, code and recognition status using the scheme authority's current directory."
    },
    {
      "id": "installment",
      "label": "Understand the payment installment",
      "detail": "Record which installment or academic period the official portal says is due."
    },
    {
      "id": "status",
      "label": "Compare official payment status fields",
      "detail": "Distinguish approved, sanctioned, sent to bank, returned, credited and pending states using portal definitions."
    },
    {
      "id": "bank",
      "label": "Check bank validation through the bank",
      "detail": "Verify account status privately with the bank; never enter account or Aadhaar numbers here."
    },
    {
      "id": "mismatch",
      "label": "Record discrepancies for the nodal office",
      "detail": "Note mismatched institution, amount, period or status dates without exposing student identifiers."
    },
    {
      "id": "followup",
      "label": "Keep reconciliation acknowledgement",
      "detail": "Use the scheme grievance channel and retain the reference for follow-up."
    }
  ],
  "prompts": [
    "Is the institution recognised for this scheme and academic year?",
    "Which installment and sanction period does the status refer to?",
    "Does the portal distinguish payment initiated from payment credited?",
    "Who owns the next action for an institution or bank validation mismatch?"
  ],
  "verify": [
    "State scholarship department / official beneficiary portal",
    "Current recognised institution directory for the scheme",
    "Official sanction and installment notice",
    "Bank's official support channel and scheme nodal officer"
  ]
};export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[scheme,Ss]=useState(''),[institution,Si]=useState(''),[date,Sdt]=useState(''),[status,Ss2]=useState('Not checked'),[notes,Sn]=useState(''),[msg,Sm]=useState('');const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:scheme,authority:institution,date,category:status,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[scheme,institution,date,status,notes,done]);const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='scholarship-payment-reconciliation.txt';a.click();URL.revokeObjectURL(u);Sm('Reconciliation note downloaded. No bank or scheme system was accessed.')}return <main className="spr-page"><header className="spr-hero"><span className="spr-kicker">Scholarship services · Payment reconciliation</span><h1>{cfg.title}</h1><p>{cfg.summary}</p><div className="spr-alert" role="note"><b>Security:</b> Never enter Aadhaar, bank account, OTP, PIN or login credentials. This workspace does not verify payment or institution status against government or bank systems.</div><div className="spr-progress"><div><span>Reconciliation checklist</span><b>{p.completed}/{p.total} · {p.percent}%</b></div><div className="spr-track"><i style={{width:p.percent+'%'}}/></div></div></header><div className="spr-grid"><section className="spr-main"><article className="spr-card"><span className="spr-kicker">01 · Compare the records</span><h2>Payment reconciliation checklist</h2><input className="spr-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search checks…"/>{items.map(x=><label className={done.includes(x.id)?'spr-task done':'spr-task'} key={x.id}><input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/><span><b>{x.label}</b><small>{x.detail}</small></span></label>)}</article><article className="spr-card"><span className="spr-kicker">02 · Questions for the nodal office</span><h2>Reconciliation questions</h2><ul>{cfg.prompts.map(x=><li key={x}>{x}</li>)}</ul></article><article className="spr-card"><span className="spr-kicker">03 · Keep non-sensitive details</span><h2>Payment worksheet</h2><div className="spr-fields"><label>Scheme / academic year<input value={scheme} onChange={e=>Ss(e.target.value)} maxLength={140}/></label><label>Institution name / code label<input value={institution} onChange={e=>Si(e.target.value)} maxLength={140}/></label><label>Date portal checked<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/></label><label>Displayed payment stage<select value={status} onChange={e=>Ss2(e.target.value)}><option>Not checked</option><option>Application approved</option><option>Sanctioned</option><option>Payment sent to bank</option><option>Returned / failed</option><option>Credited (portal reports)</option><option>Pending / unclear</option></select></label><label className="spr-wide">Non-sensitive mismatch / official response<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record installment period, status date or institution response. Do not enter student IDs or bank details."/></label></div><div className="spr-actions"><button type="button" onClick={download}>Download reconciliation note</button><button type="button" className="spr-secondary" onClick={()=>{Ss('');Si('');Sdt('');Ss2('Not checked');Sn('');Sd([]);Sm('Worksheet cleared.')}}>Clear</button></div><p className="spr-status" aria-live="polite">{msg||'All entered statuses are user-reported notes, not verified payment records.'}</p></article></section><aside className="spr-side"><article className="spr-card"><h2>Official sources</h2><ul>{cfg.verify.map(x=><li key={x}>{x}</li>)}</ul></article><article className="spr-card"><h2>Reconciliation tips</h2><ul><li>Compare the same academic year and installment.</li><li>Check the institution code, not just a similar name.</li><li>Distinguish payment initiation from credit.</li><li>Keep acknowledgement references private.</li></ul></article></aside></div></main>}
