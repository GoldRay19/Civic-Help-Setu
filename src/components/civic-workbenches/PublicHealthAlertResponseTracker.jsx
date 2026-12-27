import React,{useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import './public-health-alert-response-tracker.css';
const LABELS={'needs-source':'Needs source','in-review':'Under review',verified:'Verified public source',stale:'Re-check required',conflicting:'Conflicting reports',withdrawn:'Withdrawn / corrected'};
const http=v=>{try{return ['https:','http:'].includes(new URL(v).protocol)}catch{return false}};
const state=(r,d)=>r.status==='verified'&&(!r.lastVerifiedAt||(Date.now()-new Date(r.lastVerifiedAt).getTime())/86400000>d)?'stale':r.status;
export default function PublicHealthAlertResponseTracker({guide}){
 const cfg=guide.workbench;
  const [rows,setRows]=useState(cfg.records.map(r=>({...r})));
  const [q,setQ]=useState('');
  const [status,setStatus]=useState('all');
  const [category,setCategory]=useState('all');
  const [page,setPage]=useState(1);
  const [id,setId]=useState(cfg.records[0]?.id);
  const [draft,setDraft]=useState(null);
  const [events,setEvents]=useState([]);
  const [role,setRole]=useState('resident');
  const [message,setMessage]=useState('');
 const categories=useMemo(()=>[...new Set(rows.map(r=>r.category))],[rows]);
  const filtered=useMemo(()=>rows.filter(r=>(!q||[r.title,r.description,r.category,r.reviewPrompt].join(' ').toLowerCase().includes(q.toLowerCase()))&&(status==='all'||state(r,cfg.staleAfterDays)===status)&&(category==='all'||r.category===category)).sort((a,b)=>a.title.localeCompare(b.title)),[rows,q,status,category,cfg.staleAfterDays]);
  const pages=Math.max(1,Math.ceil(filtered.length/10));
  const shown=filtered.slice((page-1)*10,page*10);
  const selected=rows.find(r=>r.id===id);
  const counts=useMemo(()=>Object.keys(LABELS).reduce((o,k)=>({...o,[k]:rows.filter(r=>state(r,cfg.staleAfterDays)===k).length}),{}),[rows,cfg.staleAfterDays]);
 function log(row,action){setEvents(e=>[{id:crypto.randomUUID(),recordId:row.id,action,role,at:new Date().toISOString()},...e]);
  setMessage(action+' saved locally.');}
  function update(row,patch,action){const next={...row,...patch};
  if(next.status==='verified'&&(!http(next.sourceUrl)||!next.lastVerifiedAt)){setMessage('A verified alert needs an official URL and verification date.');
  return;}setRows(rs=>rs.map(r=>r.id===row.id?next:r));log(next,action);
  setDraft(null);}
  function save(){try{sessionStorage.setItem('public-health-alert-response-tracker',JSON.stringify({rows,events}));
  setMessage('Local draft saved.')}catch{setMessage('Browser storage unavailable; export instead.')}}
  function restore(){try{const v=JSON.parse(sessionStorage.getItem('public-health-alert-response-tracker')||'null');
  if(v?.rows){setRows(v.rows);
  setEvents(v.events||[]);
  setMessage('Draft restored.')}else setMessage('No local draft found.')}catch{setMessage('Draft could not be read.')}}
  function exportCsv(){const cols=['title','category','jurisdiction','evidenceType','status','sourceUrl','publicationDate','lastVerifiedAt'];
  const csv=[cols.join(','),...rows.map(r=>cols.map(k=>'"'+String(r[k]||'').replaceAll('"','""')+'"').join(','))].join('\\n');
  const u=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  const a=document.createElement('a');a.href=u;a.download='public-health-alert-provenance.csv';a.click();URL.revokeObjectURL(u);}
  return <main className="phart-shell">
  <nav>
  <Link to="/nsoc26-guides">All service guides</Link> / Public health alert tracker</nav>
  <header>
  <p>Public-health information provenance</p>
  <h1>{guide.title}</h1>
  <p>{guide.summary}</p>
  <strong>Seed records are empty review prompts, not active alerts, case reports or patient information.</strong>
  <label>Workspace role<select value={role} onChange={e=>setRole(e.target.value)}>
  <option value="resident">Resident</option>
  <option value="reviewer">Public-health reviewer</option>
  <option value="administrator">Content administrator</option>
  </select>
  </label>
  </header>
 <section className="phart-metrics">{Object.entries(LABELS).map(([k,v])=>
  <article key={k}>
  <span>{v}</span>
  <b>{counts[k]||0}</b>
  </article>)}</section>
  <section className="phart-panel">
  <h2>Search public notices</h2>
  <div className="phart-filters">
  <label>Search<input value={q} onChange={e=>{setQ(e.target.value);
  setPage(1)}} placeholder="Search alert or response"/>
  </label>
  <label>Lifecycle<select value={status} onChange={e=>setStatus(e.target.value)}>
  <option value="all">All</option>{Object.entries(LABELS).map(([k,v])=>
  <option key={k} value={k}>{v}</option>)}</select>
  </label>
  <label>Category<select value={category} onChange={e=>setCategory(e.target.value)}>
  <option value="all">All categories</option>{categories.map(c=>
  <option key={c}>{c}</option>)}</select>
  </label>
  </div>
  <p>{filtered.length} prompts · page {page} of {pages}</p>{shown.map(r=>
  <button key={r.id} className={id===r.id?'active':''} onClick={()=>{setId(r.id);
  setDraft(null)}}>
  <b>{r.title}</b>
  <span>{r.category} · {LABELS[state(r,cfg.staleAfterDays)]}</span>
  </button>)}<div className="phart-pager">
  <button disabled={page===1} onClick={()=>setPage(p=>p-1)}>Previous</button>
  <button disabled={page===pages} onClick={()=>setPage(p=>p+1)}>Next</button>
  </div>
  </section>
 <section className="phart-panel">
  <h2>Alert provenance and response evidence</h2>{selected&&<>
  <h3>{selected.title}</h3>
  <p>{selected.description}</p>
  <dl>
  <dt>Jurisdiction</dt>
  <dd>{selected.jurisdiction}</dd>
  <dt>Evidence type</dt>
  <dd>{selected.evidenceType}</dd>
  <dt>Review question</dt>
  <dd>{selected.reviewPrompt}</dd>
  <dt>Risk boundary</dt>
  <dd>{selected.riskNote}</dd>
  <dt>Publication date</dt>
  <dd>{selected.publicationDate||'Not supplied'}</dd>
  <dt>Last verified</dt>
  <dd>{selected.lastVerifiedAt||'Not verified'}</dd>
  </dl>{http(selected.sourceUrl)?<a href={selected.sourceUrl} target="_blank" rel="noreferrer">Open source</a>:<p className="phart-warning">No official source attached. Alert status remains unverified.</p>}<button onClick={()=>setDraft({...selected})}>Edit local source record</button>{draft&&<div className="phart-editor">
  <label>Source URL<input value={draft.sourceUrl} onChange={e=>setDraft({...draft,sourceUrl:e.target.value})}/>
  </label>
  <label>Publication date<input type="date" value={draft.publicationDate} onChange={e=>setDraft({...draft,publicationDate:e.target.value})}/>
  </label>
  <label>Last verified<input type="date" value={draft.lastVerifiedAt} onChange={e=>setDraft({...draft,lastVerifiedAt:e.target.value})}/>
  </label>
  <button onClick={()=>update(draft,draft,'Source details updated')}>Save record</button>
  </div>}</>}</section>
 {role!=='resident'&&selected&&<section className="phart-panel">
  <h2>Review and closure controls</h2>
  <p>These actions create local notes only; they do not confirm a health response or close an official incident.</p>
  <button onClick={()=>update(selected,{status:'in-review'},'Queued for review')}>Queue review</button>
  <button onClick={()=>update(selected,{status:'conflicting'},'Conflicting source flagged')}>Flag conflict</button>
  <button onClick={()=>update(selected,{status:'withdrawn'},'Correction or withdrawal recorded')}>Mark corrected / withdrawn</button>
  <button onClick={save}>Save draft</button>
  <button onClick={restore}>Restore draft</button>
  <button onClick={exportCsv}>Export CSV</button>
  <button onClick={()=>window.print()}>Print</button>
  </section>}
 <section className="phart-panel">
  <h2>Local event history</h2>{events.length?<ol>{events.map(e=>
  <li key={e.id}>{e.action} · {e.recordId} · {new Date(e.at).toLocaleString()}</li>)}</ol>:<p>No local changes recorded.</p>}</section>
  <p role="status">{message}</p>
  <footer>Public information aid only. No diagnosis, patient record, outbreak declaration or live surveillance status is provided. Verify all advisories and closure notices with the issuing public-health authority.</footer>
  </main>;
}
