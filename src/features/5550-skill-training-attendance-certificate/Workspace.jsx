import React,{useMemo,useState}from'react'; import'./workspace.css'; import{buildRecord,getProgress,matchesQuery}from'./engine.js'; const cfg={
  "title": "Government Skill Training Course Attendance Certificate Request Guide",
  "summary": "Prepare a request for a skill-training attendance certificate by checking the training provider's attendance record, certificate rules and official issuing office. This tool does not verify attendance or issue certificates.",
  "tasks": [
    {
      "id": "course",
      "label": "Identify the course and training provider",
      "detail": "Record the official course name, centre, batch and training scheme."
    },
    {
      "id": "attendance",
      "label": "Check the published attendance requirement",
      "detail": "Confirm the minimum attendance rule, how absences are counted and any approved leave process."
    },
    {
      "id": "record",
      "label": "Ask to review the attendance register",
      "detail": "Request clarification from the authorised centre if the learner's recorded attendance appears incorrect."
    },
    {
      "id": "eligibility",
      "label": "Verify certificate eligibility",
      "detail": "Check whether course completion, assessment, practical hours or other conditions apply."
    },
    {
      "id": "request",
      "label": "Find the official certificate request method",
      "detail": "Use the training centre, scheme portal or designated district skill office instructions."
    },
    {
      "id": "correction",
      "label": "Prepare evidence for a correction request",
      "detail": "Keep non-sensitive dates and approved leave acknowledgements; do not upload identity or medical records here."
    },
    {
      "id": "receipt",
      "label": "Track the request acknowledgement",
      "detail": "Record the submission date, reference and certificate collection or download instructions."
    }
  ],
  "prompts": [
    "What attendance threshold applies to this course and batch?",
    "Who can correct an attendance-register error?",
    "Does certificate issue require an assessment or course completion?",
    "Which office or portal issues the final certificate?"
  ],
  "verify": [
    "Official training centre / course coordinator",
    "Training provider's learner handbook and attendance policy",
    "Skill India / relevant State skill-development portal where applicable",
    "District skill office or scheme's certificate issuing authority"
  ]
}; export default function Workspace(){const[q,Sq]=useState(''),[done,Sd]=useState([]),[course,Sc]=useState(''),[centre,St]=useState(''),[date,Sdt]=useState(''),[status,Ss]=useState('Not checked'),[notes,Sn]=useState(''),[msg,Sm]=useState(''); const p=getProgress(cfg.tasks,done),items=useMemo(()=>cfg.tasks.filter(x=>matchesQuery(x,q)),[q]),record=useMemo(()=>buildRecord({title:cfg.title,place:course,authority:centre,date,category:status,notes,completed:cfg.tasks.filter(x=>done.includes(x.id)).map(x=>x.label)}),[course,centre,date,status,notes,done]); const toggle=id=>Sd(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]); function download(){const u=URL.createObjectURL(new Blob([record],{type:'text/plain; charset=utf-8'})),a=document.createElement('a'); a.href=u; a.download='skill-training-certificate-request.txt'; a.click();
  URL.revokeObjectURL(u);
  Sm('Certificate request note downloaded. The issuing provider must verify attendance.')}
  return <main className="cg-page">
<header className="cg-hero">
<span className="cg-kicker">Skill development · Training records
</span>
<h1>{cfg.title}
</h1>
<p>{cfg.summary}
</p>
<div className="cg-alert" role="note">
<b>Certificate status:</b> This workspace does not access attendance systems or issue a certificate. Confirm the threshold, record and issuing authority with the training provider.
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
<span className="cg-kicker">01 · Check the requirements
</span>
<h2>Attendance certificate checklist
</h2>
<input className="cg-search" aria-label="Search checklist" value={q} onChange={e=>Sq(e.target.value)} placeholder="Search certificate steps…"/>{items.map(x=>
<label className={done.includes(x.id)?'cg-task done':'cg-task'} key={x.id}>
<input type="checkbox" checked={done.includes(x.id)} onChange={()=>toggle(x.id)}/>
<span>
<b>{x.label}
</b>
<small>{x.detail}
</small>
</span>
</label>)}{!items.length&&<p className="cg-muted">No matching steps.
</p>}
</article>
<article className="cg-card">
<span className="cg-kicker">02 · Ask the training provider
</span>
<h2>Questions to confirm
</h2>
<ul>{cfg.prompts.map(x=>
<li key={x}>{x}
</li>)}
</ul>
</article>
<article className="cg-card">
<span className="cg-kicker">03 · Keep a request record
</span>
<h2>Certificate worksheet
</h2>
<div className="cg-fields">
<label>Course / batch<input value={course} onChange={e=>Sc(e.target.value)} maxLength={140}/>
</label>
<label>Training centre / provider<input value={centre} onChange={e=>St(e.target.value)} maxLength={140}/>
</label>
<label>Date attendance checked<input type="date" value={date} onChange={e=>Sdt(e.target.value)}/>
</label>
<label>Request status<select value={status} onChange={e=>Ss(e.target.value)}>
<option>Not checked</option>
<option>Attendance rule located</option>
<option>Register clarification requested</option>
<option>Certificate request submitted</option>
<option>Correction pending</option>
<option>Certificate issued</option>
</select>
</label>
<label className="cg-wide">Non-sensitive dates / office response<textarea value={notes} onChange={e=>Sn(e.target.value)} maxLength={900} placeholder="Record the published attendance rule, request reference or collection instructions. Do not enter student identifiers or medical details."/>
</label>
</div>
<div className="cg-actions">
<button type="button" onClick={download}>Download request note</button>
<button className="cg-secondary" type="button" onClick={()=>{Sc('');
  St('');
  Sdt('');
  Ss('Not checked');
  Sn('');
  Sd([]);
  Sm('Worksheet cleared.')}}>Clear</button>
</div>
<p className="cg-status" aria-live="polite">{msg||'The certificate must be issued by the authorised training provider.'}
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
<h2>Keep evidence safely
</h2>
<ul>
<li>Retain course notices and approved leave acknowledgements.
</li>
<li>Ask for a written attendance correction decision.
</li>
<li>Keep the request acknowledgement.
</li>
<li>Use the official certificate download or collection route.
</li>
</ul>
</article>
</aside>
</div>
</main>}
