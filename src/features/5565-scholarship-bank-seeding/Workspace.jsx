import React,{useMemo,useState}from'react';

import'./workspace.css';

import{buildRecord,getProgress,matchesQuery}from'./engine.js';

const cfg={
  "title": "Government Scholarship Bank Account Seeding Status Enquiry Guide",
  "summary": "Prepare a safe enquiry about scholarship payment account-seeding status, bank validation and payment routing. This guide does not access bank or government databases and cannot confirm payment eligibility.",
  "tasks": [
    {
      "id": "scheme",
      "label": "Identify the scholarship and payment authority",
      "detail": "Use the scheme's official portal or sanction notice to identify the department and payment channel."
    },
    {
      "id": "bank",
      "label": "Confirm the beneficiary account details privately",
      "detail": "Check account ownership and active status directly with the bank; do not enter account numbers here."
    },
    {
      "id": "seeding",
      "label": "Ask what account-seeding method the scheme requires",
      "detail": "Confirm whether the scheme uses Aadhaar-based DBT, another bank validation method or a scheme-specific process."
    },
    {
      "id": "status",
      "label": "Read the portal status carefully",
      "detail": "Distinguish submitted, pending, rejected, validated and payment-processed states using the portal's own definitions."
    },
    {
      "id": "mismatch",
      "label": "Identify the reported validation issue",
      "detail": "Ask the bank or scheme office to explain name mismatch, inactive account, mapping or validation errors."
    },
    {
      "id": "correction",
      "label": "Use the official correction route",
      "detail": "Confirm whether corrections must be made with the bank, scheme institution or department before resubmission."
    },
    {
      "id": "followup",
      "label": "Keep the grievance reference and follow-up date",
      "detail": "Use the official helpdesk and avoid sharing OTPs, PINs, passwords or full account identifiers."
    }
  ],
  "prompts": [
    "Does the scholarship require Aadhaar seeding or a different bank-validation process?",
    "Which institution owns the next action when a status is pending or rejected?",
    "What exact status text and date are shown on the official portal?",
    "How can a beneficiary raise a correction request without sharing credentials?"
  ],
  "verify": [
    "Scholarship scheme's official beneficiary portal / sanction communication",
    "Bank branch or official bank customer-support channel",
    "Scheme department / institution nodal officer",
    "Official DBT / payment grievance instructions applicable to the scheme"
  ]
};

export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[scheme,Ss]=useState(''),[institution,Si]=useState(''),[checked,Sc]=useState(''),[status,Ss2]=useState('Not checked'),[notes,Sn]=useState(''),[msg,Sm]=useState('');

const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:scheme,authority:institution,date:checked,category:status,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[scheme,institution,checked,status,notes,done]);

const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);

function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');

a.href=u;

a.download='scholarship-bank-validation-enquiry.txt';

a.click();

URL.revokeObjectURL(u);

Sm('Enquiry note downloaded. No bank or scheme data was accessed.')}return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Scholarship payments · Bank validation</span>
<h1>{cfg.title}</h1>
<p>{cfg.summary}</p>
<div className="cg-alert" role="note">
<b>Security:</b> Never enter an account number, Aadhaar number, OTP, UPI PIN, card detail or bank password. Check account information only through your bank's official channel.</div><div className="cg-progress"><div><span>Preparation progress</span><b>{p.completed}/{p.total} · {p.percent}%</b></div><div className="cg-track"><i style={{width:p.percent+'%'}}/></div></div></header><div className="cg-grid"><section className="cg-main"><article className="cg-card"><span className="cg-kicker">01 · Understand the status</span><h2>Bank seeding and payment checklist</h2><input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search checks…"/>{items.map(x=><label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}><input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/><span><b>{x.label}</b><small>{x.detail}</small></span></label>)}{!items.length&&<p className="cg-muted">No matching checks.</p>}</article><article className="cg-card"><span className="cg-kicker">02 · Ask the scheme office</span><h2>Questions to clarify</h2><ul>{cfg.prompts.map(x=><li key={x}>{x}</li>)}</ul></article><article className="cg-card"><span className="cg-kicker">03 · Record non-sensitive details</span><h2>Enquiry worksheet</h2><div className="cg-fields"><label>Scholarship / scheme name<input value={scheme} onChange={e=>Ss(e.target.value)} maxLength={140}/></label><label>Institution / nodal office<input value={institution} onChange={e=>Si(e.target.value)} maxLength={140}/></label><label>Date status was checked<input type="date" value={checked} onChange={e=>Sc(e.target.value)}/></label><label>Portal status<select value={status} onChange={e=>Ss2(e.target.value)}><option>Not checked</option><option>Submitted / pending</option><option>Bank validation pending</option><option>Validation failed / rejected</option><option>Validated</option><option>Payment processed</option><option>Status unclear</option></select></label><label className="cg-wide">Exact status wording / questions<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Copy only non-sensitive status text and note the official helpdesk response. Remove account and identity numbers."/></label></div><div className="cg-actions"><button type="button" onClick={download}>Download enquiry note</button><button className="cg-secondary" type="button" onClick={()=>{Ss('');Si('');Sc('');Ss2('Not checked');Sn('');Sd([]);Sm('Worksheet cleared.')}}>Clear</button></div><p className="cg-status" aria-live="polite">{msg||'The status entered here is user-reported and is not verified against a bank or government system.'}</p></article></section><aside className="cg-side"><article className="cg-card"><h2>Where to verify</h2><ul>{cfg.verify.map(x=><li key={x}>{x}</li>)}</ul></article><article className="cg-card"><h2>Never share</h2><ul><li>OTP, PIN, password or UPI credentials.</li><li>Full bank account or card numbers.</li><li>Biometric information or identity scans.</li><li>Remote-access permissions to a caller.</li></ul></article></aside></div></main>}
