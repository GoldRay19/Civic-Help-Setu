import React,{useMemo,useState}from'react';
import'./workspace.css';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
const cfg={
  "title": "Public District Consumer Commission Case Status Access Guide",
  "summary": "Help consumers identify the correct District Consumer Disputes Redressal Commission and prepare to access case-status information through the official e-Jagriti or commission channel. This guide does not access case records or provide legal advice.",
  "tasks": [
    {
      "id": "forum",
      "label": "Identify the correct commission and jurisdiction",
      "detail": "Confirm the district commission shown on the case filing or official commission directory."
    },
    {
      "id": "reference",
      "label": "Locate the case reference and filing receipt",
      "detail": "Keep case numbers and party details private; enter only a non-sensitive short label in this workspace."
    },
    {
      "id": "portal",
      "label": "Use the official case-status portal",
      "detail": "Confirm the current portal address from the Department of Consumer Affairs or commission notice."
    },
    {
      "id": "status",
      "label": "Understand the displayed case stage",
      "detail": "Distinguish filing, scrutiny, admission, notice, hearing, order and disposal as defined by the portal."
    },
    {
      "id": "hearing",
      "label": "Check hearing date and cause list",
      "detail": "Verify the latest cause list and any adjournment notice from the official commission source."
    },
    {
      "id": "order",
      "label": "Find the order or document access route",
      "detail": "Check publication and download instructions; some records may require authentication."
    },
    {
      "id": "help",
      "label": "Use the official help or registry contact",
      "detail": "Ask the commission registry about missing or inconsistent status information and keep the acknowledgement."
    }
  ],
  "prompts": [
    "Which district commission is handling the case?",
    "Does the official portal show the latest filing or hearing status?",
    "Where is the current cause list and order copy published?",
    "How can a party report a portal mismatch to the commission registry?"
  ],
  "verify": [
    "Department of Consumer Affairs / official e-Jagriti portal",
    "District Consumer Disputes Redressal Commission registry",
    "Official cause list, orders and notices",
    "Published commission helpdesk or registry contact"
  ]
};

export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[commission,Sc]=useState(''),[district,Sd2]=useState(''),[date,Sdt]=useState(''),[stage,Ss]=useState('Not checked'),[notes,Sn]=useState(''),[msg,Sm]=useState('');
const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:commission,authority:district,date,category:stage,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[commission,district,date,stage,notes,done]);
const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);
function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');
a.href=u;
a.download='consumer-commission-case-status-notes.txt';
a.click();
URL.revokeObjectURL(u);
Sm('Case-status reference note downloaded. Verify the live record on the official portal.')}return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Consumer rights · Case information</span>
<h1>{cfg.title}</h1>
<p>{cfg.summary}</p>
<div className="cg-alert" role="note">
<b>Case privacy:</b> Do not enter party names, full case numbers, addresses or evidence details here. Use the official portal's authenticated process for case-specific records.</div><div className="cg-progress"><div><span>Preparation progress</span><b>{p.completed}/{p.total} · {p.percent}%</b></div><div className="cg-track"><i style={{width:p.percent+'%'}}/></div></div></header><div className="cg-grid"><section className="cg-main"><article className="cg-card"><span className="cg-kicker">01 · Find the record</span><h2>Case-status access checklist</h2><input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search access steps…"/>{items.map(x=><label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}><input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/><span><b>{x.label}</b><small>{x.detail}</small></span></label>)}{!items.length&&<p className="cg-muted">No matching steps.</p>}</article><article className="cg-card"><span className="cg-kicker">02 · Ask the registry</span><h2>Questions to confirm</h2><ul>{cfg.prompts.map(x=><li key={x}>{x}</li>)}</ul></article><article className="cg-card"><span className="cg-kicker">03 · Track your own check</span><h2>Case-status worksheet</h2><div className="cg-fields"><label>Commission name<input value={commission} onChange={e=>Sc(e.target.value)} maxLength={140}/></label><label>District / State<input value={district} onChange={e=>Sd2(e.target.value)} maxLength={140}/></label><label>Date status checked<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/></label><label>Displayed stage<select value={stage} onChange={e=>Ss(e.target.value)}><option>Not checked</option><option>Filing / scrutiny</option><option>Admission / notice</option><option>Hearing scheduled</option><option>Order uploaded</option><option>Disposed / closed</option><option>Portal status unclear</option></select></label><label className="cg-wide">Non-sensitive portal message / registry response<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record the displayed stage and date only. Do not enter party names, case numbers or private case facts."/></label></div><div className="cg-actions"><button type="button" onClick={download}>Download status note</button><button className="cg-secondary" type="button" onClick={()=>{Sc('');Sd2('');Sdt('');Ss('Not checked');Sn('');Sd([]);Sm('Worksheet cleared.')}}>Clear</button></div><p className="cg-status" aria-live="polite">{msg||'This page does not retrieve court records or provide a legal interpretation of an order.'}</p></article></section><aside className="cg-side"><article className="cg-card"><h2>Official sources</h2><ul>{cfg.verify.map(x=><li key={x}>{x}</li>)}</ul></article><article className="cg-card"><h2>Check carefully</h2><ul><li>Use the exact commission and current portal.</li><li>Check cause-list publication dates.</li><li>Confirm adjournments with the registry.</li><li>Seek qualified advice for legal interpretation.</li></ul></article></aside></div></main>}
