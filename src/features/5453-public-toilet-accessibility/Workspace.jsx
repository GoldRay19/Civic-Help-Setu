import React,{useMemo,useState}from'react';import'./workspace.css';import{buildRecord,getProgress,matchesQuery}from'./engine.js';const cfg={
  "title": "Municipal Public Toilet Accessibility, Maintenance and Service-Level Disclosure Explorer",
  "summary": "Explore public toilet access and maintenance information using a structured, date-stamped local verification checklist.",
  "tasks": [
    {
      "id": "facility",
      "label": "Identify the public toilet and managing body",
      "detail": "Record the facility name, locality, ward and public authority responsible for maintenance."
    },
    {
      "id": "access",
      "label": "Check accessible entry and fixtures",
      "detail": "Verify step-free access, grab rails, door clearance and accessible cubicle availability."
    },
    {
      "id": "water",
      "label": "Review water and handwashing provision",
      "detail": "Ask about water availability, soap, taps and maintenance schedule."
    },
    {
      "id": "cleaning",
      "label": "Find the published cleaning and inspection schedule",
      "detail": "Check whether service-level or maintenance information is displayed publicly."
    },
    {
      "id": "fees",
      "label": "Verify user charges and exemptions",
      "detail": "Confirm the current local rate board and any published free-use or priority provisions."
    },
    {
      "id": "complaint",
      "label": "Locate the maintenance complaint channel",
      "detail": "Use the official ward or municipal grievance route and record the acknowledgement."
    },
    {
      "id": "freshness",
      "label": "Record the date of the latest information",
      "detail": "Distinguish direct observation from a published service standard or a user report."
    }
  ],
  "prompts": [
    "Which local body owns or maintains this facility?",
    "Are accessibility features and operating hours published?",
    "Is a cleaning log or service-level standard displayed?",
    "How are maintenance failures acknowledged and escalated?"
  ],
  "verify": [
    "Municipal sanitation / public health department",
    "Facility notice board and operator information",
    "Official accessibility and maintenance standards",
    "Municipal grievance portal and ward office"
  ]
};export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[facility,Sf]=useState(''),[ward,Sw]=useState(''),[date,Sdt]=useState(''),[status,Ss]=useState('Not inspected'),[notes,Sn]=useState(''),[msg,Sm]=useState('');const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:facility,authority:ward,date,category:status,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[facility,ward,date,status,notes,done]);const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='public-toilet-accessibility-observation.txt';a.click();URL.revokeObjectURL(u);Sm('Facility observation note downloaded.')}return <main className="ptw-page"><header className="ptw-hero"><span className="ptw-kicker">Municipal facilities · Accessibility and maintenance</span><h1>{cfg.title}</h1><p>{cfg.summary}</p><div className="ptw-alert" role="note"><b>Evidence standard:</b> Separate a direct observation from a published service standard or a third-party report. Do not identify visitors or photograph people using the facility.</div><div className="ptw-progress"><div><span>Verification progress</span><b>{p.completed}/{p.total} · {p.percent}%</b></div><div className="ptw-track"><i style={{width:p.percent+'%'}}/></div></div></header><div className="ptw-grid"><section className="ptw-main"><article className="ptw-card"><span className="ptw-kicker">01 · Verify the facility</span><h2>Accessibility and maintenance checklist</h2><input className="ptw-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search checks…"/>{items.map(x=><label className={done.includes(x.id)?'ptw-task done':'ptw-task'} key={x.id}><input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/><span><b>{x.label}</b><small>{x.detail}</small></span></label>)}</article><article className="ptw-card"><span className="ptw-kicker">02 · Questions for the local body</span><h2>Service-level questions</h2><ul>{cfg.prompts.map(x=><li key={x}>{x}</li>)}</ul></article><article className="ptw-card"><span className="ptw-kicker">03 · Record an observation</span><h2>Facility worksheet</h2><div className="ptw-fields"><label>Facility / public landmark<input value={facility} onChange={e=>Sf(e.target.value)} maxLength={140}/></label><label>Ward / local body<input value={ward} onChange={e=>Sw(e.target.value)} maxLength={140}/></label><label>Date checked<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/></label><label>Evidence type<select value={status} onChange={e=>Ss(e.target.value)}><option>Not inspected</option><option>Direct public-area observation</option><option>Official notice / service standard</option><option>Operator information</option><option>User-reported issue</option></select></label><label className="ptw-wide">Observation / published source<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Describe access features or maintenance issue. Do not include visitor identities."/></label></div><div className="ptw-actions"><button type="button" onClick={download}>Download observation note</button><button className="ptw-secondary" type="button" onClick={()=>{Sf('');Sw('');Sdt('');Ss('Not inspected');Sn('');Sd([]);Sm('Worksheet cleared.')}}>Clear</button></div><p className="ptw-status" aria-live="polite">{msg||'This workspace does not perform inspections or publish live facility status.'}</p></article></section><aside className="ptw-side"><article className="ptw-card"><h2>Official sources</h2><ul>{cfg.verify.map(x=><li key={x}>{x}</li>)}</ul></article><article className="ptw-card"><h2>Respectful observation</h2><ul><li>Observe only public infrastructure.</li><li>Do not photograph visitors.</li><li>Record the date and source.</li><li>Report hazards through official channels.</li></ul></article></aside></div></main>}