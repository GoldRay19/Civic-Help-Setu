import React,{useMemo,useState}from'react'; import'./workspace.css'; import{buildRecord,getProgress,matchesQuery}from'./engine.js'; const cfg={
  "title": "Public Bus Route Diversion Notice and Alternate Stop Finder",
  "summary": "Help passengers interpret an official bus diversion notice and prepare to identify alternate stops and accessible connections. This is not a live vehicle tracker or real-time route map.",
  "tasks": [
    {
      "id": "route",
      "label": "Identify the bus route and operator",
      "detail": "Confirm route number, direction, operator and affected service area."
    },
    {
      "id": "notice",
      "label": "Find the current diversion notice",
      "detail": "Check issue date, effective dates, direction, affected stops and issuing authority."
    },
    {
      "id": "stop",
      "label": "Identify the nearest alternate stop",
      "detail": "Use the operator's official route map or notice; verify both directions separately."
    },
    {
      "id": "access",
      "label": "Check accessible boarding arrangements",
      "detail": "Ask whether the alternate stop has safe pedestrian access, shelter and accessible boarding."
    },
    {
      "id": "connection",
      "label": "Review onward connections",
      "detail": "Confirm transfer points, walking distance and any temporary stop restrictions."
    },
    {
      "id": "timing",
      "label": "Check service frequency and timing changes",
      "detail": "Ask whether the diversion changes first/last service or headway."
    },
    {
      "id": "update",
      "label": "Re-check before travel",
      "detail": "Look for cancellation, extension or restoration notices and note the latest publication date."
    }
  ],
  "prompts": [
    "Does the notice apply to the route and direction you need?",
    "Which stop is officially designated as the alternate boarding point?",
    "Are accessible boarding and safe pedestrian approaches available?",
    "When will the operator publish a restoration or extension notice?"
  ],
  "verify": [
    "Official city / State bus operator diversion notice",
    "Operator route map and stop directory",
    "Official accessible transport information",
    "Operator service alert channel and latest restoration notice"
  ]
}; export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[route,Sr]=useState(''),[area,Sa]=useState(''),[date,Sdt]=useState(''),[status,Ss]=useState('Not checked'),[notes,Sn]=useState(''),[msg,Sm]=useState(''); const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:route,authority:area,date,category:status,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[route,area,date,status,notes,done]); const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]); function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain; charset=utf-8'})),a=document.createElement('a'); a.href=u; a.download='bus-diversion-travel-check.txt'; a.click();
  URL.revokeObjectURL(u);
  Sm('Diversion travel check downloaded. Re-check the operator notice before leaving.')}
  return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Public transport · Bus service alerts
</span>
<h1>{cfg.title}
</h1>
<p>{cfg.summary}
</p>
<div className="cg-alert" role="note">
<b>Live-status warning:</b> This tool does not track buses or map live diversions. Use the operator's latest notice and verify the alternate stop for the correct direction.
</div>
<div className="cg-progress">
<div>
<span>Verification progress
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
<span className="cg-kicker">01 · Read the notice
</span>
<h2>Diversion checklist
</h2>
<input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search route checks…"/>{items.map(x=>
<label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}>
<input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/>
<span>
<b>{x.label}
</b>
<small>{x.detail}
</small>
</span>
</label>)}{!items.length&&<p className="cg-muted">No matching checks.
</p>}
</article>
<article className="cg-card">
<span className="cg-kicker">02 · Ask the operator
</span>
<h2>Questions before boarding
</h2>
<ul>{cfg.prompts.map(x=>
<li key={x}>{x}
</li>)}
</ul>
</article>
<article className="cg-card">
<span className="cg-kicker">03 · Keep a route reference
</span>
<h2>Passenger worksheet
</h2>
<div className="cg-fields">
<label>Route number / direction<input value={route} onChange={e=>Sr(e.target.value)} maxLength={140}/>
</label>
<label>City / affected area<input value={area} onChange={e=>Sa(e.target.value)} maxLength={140}/>
</label>
<label>Notice date<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/>
</label>
<label>Notice status<select value={status} onChange={e=>Ss(e.target.value)}>
<option>Not checked</option>
<option>Current diversion notice located</option>
<option>Alternate stop confirmed by operator</option>
<option>Restoration notice located</option>
<option>Details unclear — contact operator</option>
</select>
</label>
<label className="cg-wide">Alternate stop / official notice notes<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record official stop names, direction and notice effective dates. Do not rely on unverified social posts."/>
</label>
</div>
<div className="cg-actions">
<button type="button" onClick={download}>Download travel check</button>
<button className="cg-secondary" type="button" onClick={()=>{Sr('');
  Sa('');
  Sdt('');
  Ss('Not checked');
  Sn('');
  Sd([]);
  Sm('Worksheet cleared.')}}>Clear</button>
</div>
<p className="cg-status" aria-live="polite">{msg||'No live vehicle location or route change is shown here.'}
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
<h2>Plan a safer transfer
</h2>
<ul>
<li>Check the stop in the direction of travel.
</li>
<li>Allow extra time for walking and transfers.
</li>
<li>Confirm accessible boarding where needed.
</li>
<li>Re-check notices before the journey.
</li>
</ul>
</article>
</aside>
</div>
</main>}
