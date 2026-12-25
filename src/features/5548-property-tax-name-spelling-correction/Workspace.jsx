import React,{useMemo,useState}from'react'; import'./workspace.css'; import{buildRecord,getProgress,matchesQuery}from'./engine.js'; const cfg={
  "title": "Municipal Property Tax Name Spelling Correction Preparation Checklist",
  "summary": "Prepare a request to correct a spelling error in a municipal property-tax record by checking the local authority's rules, supporting documents and acknowledgement process. Ownership changes require a separate process.",
  "tasks": [
    {
      "id": "record",
      "label": "Identify the property-tax account and local body",
      "detail": "Use the official tax receipt to identify the municipal authority; do not enter the full account or property identifier here."
    },
    {
      "id": "error",
      "label": "Describe the exact spelling discrepancy",
      "detail": "Compare the current tax record with the supporting document and note only the field that needs correction."
    },
    {
      "id": "scope",
      "label": "Confirm this is a spelling correction, not ownership transfer",
      "detail": "Ask the municipality whether the requested change is clerical or requires mutation / title-transfer proceedings."
    },
    {
      "id": "documents",
      "label": "Check the accepted proof documents",
      "detail": "Use the current municipal checklist for identity, ownership or prior record evidence."
    },
    {
      "id": "form",
      "label": "Find the official correction form and channel",
      "detail": "Confirm online or in-person submission, attestation and appointment requirements."
    },
    {
      "id": "fees",
      "label": "Verify any correction fee",
      "detail": "Check the official fee schedule and payment receipt requirements before paying."
    },
    {
      "id": "followup",
      "label": "Track acknowledgement and updated extract",
      "detail": "Keep the application reference and ask how to obtain the corrected tax record."
    }
  ],
  "prompts": [
    "Does the municipality treat this as a clerical spelling correction?",
    "What proof documents are accepted for the exact field?",
    "Is a separate mutation or ownership procedure required?",
    "How can the applicant obtain an updated tax extract after approval?"
  ],
  "verify": [
    "Municipal property-tax department / official tax portal",
    "Current name-correction form and document checklist",
    "Municipal fee schedule and receipt instructions",
    "Official mutation / ownership-transfer rules where relevant"
  ]
}; export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[municipality,Sm]=useState(''),[ward,Sw]=useState(''),[date,Sdt]=useState(''),[type,St]=useState('Spelling correction enquiry'),[notes,Sn]=useState(''),[msg,Smsg]=useState(''); const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:municipality,authority:ward,date,category:type,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[municipality,ward,date,type,notes,done]); const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]); function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain; charset=utf-8'})),a=document.createElement('a'); a.href=u; a.download='property-tax-name-correction-notes.txt'; a.click();
  URL.revokeObjectURL(u);
  Smsg('Correction preparation note downloaded.')}
  return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Municipal records · Property tax
</span>
<h1>{cfg.title}
</h1>
<p>{cfg.summary}
</p>
<div className="cg-alert" role="note">
<b>Correction scope:</b> A spelling correction is not the same as changing ownership or title. Confirm the municipal classification before applying and do not enter full property identifiers in this worksheet.
</div>
<div className="cg-progress">
<div>
<span>Preparation progress
</span>
<b>{p.completed}/{p.total} · {p.percent}%</b>
</div>
<div className="cg-track">
<i style={{width:p.percent+'%'}}/>
</div>
</div>
</header>
<div className="cg-grid">
<section className="cg-main">
<article className="cg-card">
<span className="cg-kicker">01 · Confirm the correction type
</span>
<h2>Name correction checklist
</h2>
<input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search requirements…"/>{items.map(x=>
<label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}>
<input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/>
<span>
<b>{x.label}
</b>
<small>{x.detail}
</small>
</span>
</label>)}{!items.length&&<p className="cg-muted">No matching requirements.
</p>}
</article>
<article className="cg-card">
<span className="cg-kicker">02 · Ask the tax office
</span>
<h2>Questions to clarify
</h2>
<ul>{cfg.prompts.map(x=>
<li key={x}>{x}
</li>)}
</ul>
</article>
<article className="cg-card">
<span className="cg-kicker">03 · Keep a private reference
</span>
<h2>Correction worksheet
</h2>
<div className="cg-fields">
<label>Municipality<input value={municipality} onChange={e=>Sm(e.target.value)} maxLength={140}/>
</label>
<label>Ward / tax office<input value={ward} onChange={e=>Sw(e.target.value)} maxLength={140}/>
</label>
<label>Date rules checked<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/>
</label>
<label>Request type<select value={type} onChange={e=>St(e.target.value)}>
<option>Spelling correction enquiry</option>
<option>Clerical data correction</option>
<option>Ownership / mutation query</option>
<option>Document checklist clarification</option>
<option>Updated extract request</option>
</select>
</label>
<label className="cg-wide">Non-sensitive discrepancy / office response<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Describe the field needing correction without entering the full owner name, account number or property address."/>
</label>
</div>
<div className="cg-actions">
<button type="button" onClick={download}>Download correction note</button>
<button className="cg-secondary" type="button" onClick={()=>{Sm('');
  Sw('');
  Sdt('');
  St('Spelling correction enquiry');
  Sn('');
  Sd([]);
  Smsg('Worksheet cleared.')}}>Clear</button>
</div>
<p className="cg-status" aria-live="polite">{msg||'This tool does not alter tax records or determine ownership.'}
</p>
</article>
</section>
<aside className="cg-side">
<article className="cg-card">
<h2>Official sources
</h2>
<ul>{cfg.verify.map(x=>
<li key={x}>{x}
</li>)}
</ul>
</article>
<article className="cg-card">
<h2>Keep documents safe
</h2>
<ul>
<li>Use the official portal or municipal counter.
</li>
<li>Share proof documents only when required.
</li>
<li>Keep the acknowledgement and fee receipt.
</li>
<li>Verify the corrected extract after approval.
</li>
</ul>
</article>
</aside>
</div>
</main>}
