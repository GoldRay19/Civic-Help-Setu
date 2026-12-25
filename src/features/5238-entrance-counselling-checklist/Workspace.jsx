import React,{useMemo,useState}from'react';import'./workspace.css';import{buildRecord,getProgress,matchesQuery}from'./engine.js';const cfg={
  "title": "Student State Entrance Exam Counselling Document Checklist",
  "summary": "Prepare for a State entrance examination counselling round using the current authority notice and document list.",
  "tasks": [
    {
      "id": "authority",
      "label": "Identify the official counselling authority",
      "detail": "Confirm the State/UT entrance examination authority and current admission cycle."
    },
    {
      "id": "schedule",
      "label": "Check the counselling calendar",
      "detail": "Verify registration, choice filling, document verification, allotment and reporting dates from the official notice."
    },
    {
      "id": "identity",
      "label": "Review identity and examination records",
      "detail": "Check the current document list and keep roll numbers and identity details private."
    },
    {
      "id": "category",
      "label": "Confirm category and domicile requirements",
      "detail": "Use the official prospectus for category certificates, domicile and validity rules."
    },
    {
      "id": "academic",
      "label": "Prepare academic and qualifying records",
      "detail": "Check marksheets, passing certificates, subject eligibility and any required originals."
    },
    {
      "id": "choices",
      "label": "Understand choice filling and locking",
      "detail": "Review course, institution, fee and seat-allotment rules before final submission."
    },
    {
      "id": "report",
      "label": "Prepare for allotment reporting",
      "detail": "Confirm reporting deadline, fee payment, document originals and acknowledgement process."
    }
  ],
  "prompts": [
    "Which counselling round and schedule apply to this exam year?",
    "Which original documents and certificate validity dates are required?",
    "What happens if a document is pending or a choice is not locked?",
    "How are seat allotment, fee payment and reporting confirmed?"
  ],
  "verify": [
    "State/UT entrance examination counselling portal",
    "Current year prospectus, counselling brochure and schedule",
    "Official document verification and category certificate instructions",
    "Participating institution's admission / reporting notice"
  ]
};export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[exam,Se]=useState(''),[authority,Sa]=useState(''),[date,Sdt]=useState(''),[round,Sr]=useState('Round not selected'),[notes,Sn]=useState(''),[msg,Sm]=useState('');const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:exam,authority,date,category:round,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[exam,authority,date,round,notes,done]);const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='entrance-counselling-document-checklist.txt';a.click();URL.revokeObjectURL(u);Sm('Counselling preparation note downloaded. Verify the live schedule with the authority.')}return <main className="ecc-page"><header className="ecc-hero"><span className="ecc-kicker">Higher education · State counselling</span><h1>{cfg.title}</h1><p>Use this workspace to prepare documents, verify round dates and organise questions before counselling. It does not predict seat allotment or submit choices.</p><div className="ecc-alert" role="note"><b>Year-specific rules:</b> Document lists, category validity and reporting deadlines can change each admission cycle. Follow the current official prospectus, not an old checklist.</div><div className="ecc-progress"><div><span>Preparation progress</span><b>{p.completed}/{p.total} · {p.percent}%</b></div><div className="ecc-track"><i style={{width:p.percent+'%'}}/></div></div></header><div className="ecc-grid"><section className="ecc-main"><article className="ecc-card"><span className="ecc-kicker">01 · Organise documents</span><h2>Counselling checklist</h2><input className="ecc-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search documents or steps…"/>{items.map(x=><label className={done.includes(x.id)?'ecc-task done':'ecc-task'} key={x.id}><input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/><span><b>{x.label}</b><small>{x.detail}</small></span></label>)}</article><article className="ecc-card"><span className="ecc-kicker">02 · Confirm with the authority</span><h2>Questions before choice filling</h2><ul>{cfg.prompts.map(x=><li key={x}>{x}</li>)}</ul></article><article className="ecc-card"><span className="ecc-kicker">03 · Keep a private checklist</span><h2>Counselling worksheet</h2><div className="ecc-fields"><label>Examination / admission cycle<input value={exam} onChange={e=>Se(e.target.value)} maxLength={140}/></label><label>State authority / portal<input value={authority} onChange={e=>Sa(e.target.value)} maxLength={140}/></label><label>Date schedule checked<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/></label><label>Counselling round<select value={round} onChange={e=>Sr(e.target.value)}><option>Round not selected</option><option>Registration</option><option>Round 1</option><option>Round 2</option><option>Round 3 / mop-up</option><option>Special / stray vacancy</option></select></label><label className="ecc-wide">Non-sensitive document questions<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record notice title, document expiry reminders and office questions. Do not enter roll numbers or identity details."/></label></div><div className="ecc-actions"><button type="button" onClick={download}>Download counselling note</button><button type="button" className="ecc-secondary" onClick={()=>{Se('');Sa('');Sdt('');Sr('Round not selected');Sn('');Sd([]);Sm('Worksheet cleared.')}}>Clear</button></div><p className="ecc-status" aria-live="polite">{msg||'No counselling registration or choice submission is performed here.'}</p></article></section><aside className="ecc-side"><article className="ecc-card"><h2>Official sources</h2><ul>{cfg.verify.map(x=><li key={x}>{x}</li>)}</ul></article><article className="ecc-card"><h2>Before reporting</h2><ul><li>Check original and photocopy requirements.</li><li>Verify category certificate validity dates.</li><li>Use the official payment portal only.</li><li>Save allotment and reporting acknowledgements.</li></ul></article></aside></div></main>}