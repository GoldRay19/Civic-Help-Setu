import React,{useMemo,useState}from'react'; import'./workspace.css'; import{buildRecord,getProgress,matchesQuery}from'./engine.js'; const cfg={
  "title": "Public Cremation Facility Accessibility and Visitor Information Directory",
  "summary": "Prepare an enquiry about visitor access, mobility support, public facilities and published information at a cremation facility. Local facility arrangements must be confirmed with the managing authority.",
  "tasks": [
    {
      "id": "facility",
      "label": "Identify the facility and local manager",
      "detail": "Confirm the official facility name, address area, local body and managing office."
    },
    {
      "id": "entry",
      "label": "Check step-free entry and internal routes",
      "detail": "Ask about ramps, level paths, handrails, doorway widths and safe movement between public areas."
    },
    {
      "id": "toilet",
      "label": "Verify accessible toilet and handwashing facilities",
      "detail": "Confirm whether accessible facilities are open to visitors and where they are located."
    },
    {
      "id": "seating",
      "label": "Ask about seating and waiting arrangements",
      "detail": "Check shaded seating, drinking water, queue arrangements and support for older visitors."
    },
    {
      "id": "transport",
      "label": "Confirm drop-off and parking arrangements",
      "detail": "Ask about public transport, accessible drop-off and any designated parking information."
    },
    {
      "id": "hours",
      "label": "Verify visitor hours and access restrictions",
      "detail": "Use the current facility notice and distinguish public visiting information from private ceremonies."
    },
    {
      "id": "feedback",
      "label": "Find the accessibility feedback route",
      "detail": "Ask which local authority receives access-barrier reports and how an acknowledgement is provided."
    }
  ],
  "prompts": [
    "Are step-free routes available from the public entrance to key visitor areas?",
    "Are accessible toilets and drinking water available during visitor hours?",
    "Which visitor hours and access restrictions are officially published?",
    "How can an accessibility barrier be reported without identifying visitors?"
  ],
  "verify": [
    "Facility's official visitor notice and accessibility information",
    "Municipal / panchayat managing department",
    "District administration public facility directory",
    "Official local grievance / accessibility feedback channel"
  ]
}; export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[facility,Sf]=useState(''),[locality,Sl]=useState(''),[date,Sdt]=useState(''),[status,Ss]=useState('Not checked'),[notes,Sn]=useState(''),[msg,Sm]=useState(''); const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:facility,authority:locality,date,category:status,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[facility,locality,date,status,notes,done]); const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]); function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain; charset=utf-8'})),a=document.createElement('a'); a.href=u; a.download='cremation-facility-accessibility-notes.txt'; a.click();
  URL.revokeObjectURL(u);
  Sm('Visitor accessibility note downloaded. Confirm details with the facility.')}
  return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Public facility access · Visitor information
</span>
<h1>{cfg.title}
</h1>
<p>{cfg.summary}
</p>
<div className="cg-alert" role="note">
<b>Visitor dignity:</b> Record only public access information. Do not photograph or identify mourners, families or private ceremonies. Confirm access arrangements before travel.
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
<span className="cg-kicker">01 · Check visitor access
</span>
<h2>Accessibility checklist
</h2>
<input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search access features…"/>{items.map(x=>
<label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}>
<input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/>
<span>
<b>{x.label}
</b>
<small>{x.detail}
</small>
</span>
</label>)}{!items.length&&<p className="cg-muted">No matching features.
</p>}
</article>
<article className="cg-card">
<span className="cg-kicker">02 · Confirm with the facility
</span>
<h2>Visitor questions
</h2>
<ul>{cfg.prompts.map(x=>
<li key={x}>{x}
</li>)}
</ul>
</article>
<article className="cg-card">
<span className="cg-kicker">03 · Keep a public-information note
</span>
<h2>Visitor worksheet
</h2>
<div className="cg-fields">
<label>Facility name<input value={facility} onChange={e=>Sf(e.target.value)} maxLength={140}/>
</label>
<label>Ward / locality<input value={locality} onChange={e=>Sl(e.target.value)} maxLength={140}/>
</label>
<label>Date checked<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/>
</label>
<label>Information status<select value={status} onChange={e=>Ss(e.target.value)}>
<option>Not checked</option>
<option>Visitor notice located</option>
<option>Accessibility information confirmed</option>
<option>Facility contact confirmed</option>
<option>Details unclear — contact manager</option>
</select>
</label>
<label className="cg-wide">Public access information / questions<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record public access features, visitor hours and official response. Do not include visitor identities."/>
</label>
</div>
<div className="cg-actions">
<button type="button" onClick={download}>Download visitor note</button>
<button className="cg-secondary" type="button" onClick={()=>{Sf('');
  Sl('');
  Sdt('');
  Ss('Not checked');
  Sn('');
  Sd([]);
  Sm('Worksheet cleared.')}}>Clear</button>
</div>
<p className="cg-status" aria-live="polite">{msg||'No live facility inspection or access certification is provided.'}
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
<h2>Accessible visit planning
</h2>
<ul>
<li>Ask about the route from drop-off to visitor areas.
</li>
<li>Confirm facility opening hours on the day.
</li>
<li>Request assistance through the official contact.
</li>
<li>Use the public feedback route for access barriers.
</li>
</ul>
</article>
</aside>
</div>
</main>}
