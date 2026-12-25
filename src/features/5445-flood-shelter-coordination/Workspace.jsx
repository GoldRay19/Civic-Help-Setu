import React,{useMemo,useState}from'react';import'./workspace.css';import{buildRecord,getProgress,matchesQuery}from'./engine.js';const cfg={
  "title": "District Flood Shelter Capacity, Accessibility and Public Notice Coordination Dashboard",
  "summary": "Coordinate a careful review of public shelter notices, capacity definitions and accessibility information without inventing live occupancy.",
  "tasks": [
    {
      "id": "authority",
      "label": "Identify the district disaster-management authority",
      "detail": "Confirm the district control room, local administration and shelter coordination office."
    },
    {
      "id": "shelter",
      "label": "Verify each shelter from an official notice",
      "detail": "Check the official shelter list, location, managing body and publication date."
    },
    {
      "id": "capacity",
      "label": "Understand the capacity figure and timestamp",
      "detail": "Record whether a number is total design capacity, currently reported occupancy or an unverified estimate."
    },
    {
      "id": "access",
      "label": "Check accessibility and essential facilities",
      "detail": "Verify accessible entry, toilets, water, power, medical referral and family support from official reports."
    },
    {
      "id": "notice",
      "label": "Review the latest public notice",
      "detail": "Check issue time, affected locality, evacuation advice and whether the notice has been superseded."
    },
    {
      "id": "contact",
      "label": "Confirm public information and emergency channels",
      "detail": "Use the district's official control-room or disaster-management contact."
    },
    {
      "id": "freshness",
      "label": "Mark stale or missing information clearly",
      "detail": "Do not infer that a shelter is open or has space when no current official update is available."
    }
  ],
  "prompts": [
    "Who issued the latest shelter status and when?",
    "Does the capacity figure describe total capacity or current availability?",
    "Which accessibility and essential-service details are confirmed?",
    "Where can residents find a corrected or superseding public notice?"
  ],
  "verify": [
    "District Disaster Management Authority / district control room",
    "State disaster management authority official shelter notices",
    "Local administration and shelter manager's public updates",
    "Official emergency and public-information channels"
  ]
};export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[district,Sd2]=useState(''),[shelter,Ss]=useState(''),[date,Sdt]=useState(''),[fresh,Sf]=useState('No current update'),[notes,Sn]=useState(''),[msg,Sm]=useState('');const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:district,authority:shelter,date,category:fresh,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[district,shelter,date,fresh,notes,done]);const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='district-shelter-information-check.txt';a.click();URL.revokeObjectURL(u);Sm('Shelter information note downloaded. Follow current district emergency notices.')}return <main className="fsw-page"><header className="fsw-hero"><span className="fsw-kicker">Disaster readiness · Public shelter information</span><h1>{cfg.title}</h1><p>{cfg.summary}</p><div className="fsw-alert" role="alert"><b>Emergency warning:</b> This workspace is not an emergency service or live shelter dashboard. Follow current district disaster-management directions. Never assume a shelter is open or has space without a current official update.</div><div className="fsw-progress"><div><span>Information verification</span><b>{p.completed}/{p.total} · {p.percent}%</b></div><div className="fsw-track"><i style={{width:p.percent+'%'}}/></div></div></header><div className="fsw-grid"><section className="fsw-main"><article className="fsw-card"><span className="fsw-kicker">01 · Verify public information</span><h2>Shelter coordination checklist</h2><input className="fsw-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search verification tasks…"/>{items.map(x=><label className={done.includes(x.id)?'fsw-task done':'fsw-task'} key={x.id}><input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/><span><b>{x.label}</b><small>{x.detail}</small></span></label>)}</article><article className="fsw-card"><span className="fsw-kicker">02 · Questions for the district authority</span><h2>Capacity and notice questions</h2><ul>{cfg.prompts.map(x=><li key={x}>{x}</li>)}</ul></article><article className="fsw-card"><span className="fsw-kicker">03 · Record the source and timestamp</span><h2>Shelter information worksheet</h2><div className="fsw-fields"><label>District / locality<input value={district} onChange={e=>Sd2(e.target.value)} maxLength={140}/></label><label>Shelter / public site name<input value={shelter} onChange={e=>Ss(e.target.value)} maxLength={140}/></label><label>Notice / update date<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/></label><label>Information freshness<select value={fresh} onChange={e=>Sf(e.target.value)}><option>No current update</option><option>Current official notice located</option><option>Older notice — re-check required</option><option>Capacity definition unclear</option><option>Accessibility details unconfirmed</option><option>Superseding notice located</option></select></label><label className="fsw-wide">Official notice reference / non-sensitive observations<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record issuing authority, publication time and what the capacity figure means. Do not enter names of displaced people."/></label></div><div className="fsw-actions"><button type="button" onClick={download}>Download verification note</button><button className="fsw-secondary" type="button" onClick={()=>{Sd2('');Ss('');Sdt('');Sf('No current update');Sn('');Sd([]);Sm('Worksheet cleared.')}}>Clear</button></div><p className="fsw-status" aria-live="polite">{msg||'No live occupancy, shelter opening or capacity data is supplied by this page.'}</p></article></section><aside className="fsw-side"><article className="fsw-card"><h2>Official sources</h2><ul>{cfg.verify.map(x=><li key={x}>{x}</li>)}</ul></article><article className="fsw-card"><h2>Use information safely</h2><ul><li>Check timestamps and issuing authority.</li><li>Separate total capacity from current availability.</li><li>Do not share personal details of displaced people.</li><li>Follow emergency instructions from authorities.</li></ul></article></aside></div></main>}
