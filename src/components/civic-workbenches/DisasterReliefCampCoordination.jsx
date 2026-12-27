import React,{useMemo,useState} from 'react';import {Link} from 'react-router-dom';import './disaster-relief-camp-coordination.css';
const LABELS={'needs-source':'Needs source','in-review':'Under review',verified:'Verified notice',stale:'Update is stale',conflicting:'Conflicting updates',withdrawn:'Withdrawn / closed'};
const http=v=>{try{return ['http:','https:'].includes(new URL(v).protocol)}catch{return false}};
  const state=(r,d)=>r.status==='verified'&&(!r.lastVerifiedAt||(Date.now()-new Date(r.lastVerifiedAt).getTime())/86400000>d)?'stale':r.status;
export default function DisasterReliefCampCoordination({guide}){const c=guide.workbench;
  const [rows,setRows]=useState(c.records.map(r=>({...r})));
  const [q,setQ]=useState('');
  const [status,setStatus]=useState('all');
  const [category,setCategory]=useState('all');
  const [page,setPage]=useState(1);
  const [id,setId]=useState(c.records[0]?.id);
  const [draft,setDraft]=useState(null);
  const [events,setEvents]=useState([]);
  const [role,setRole]=useState('resident');
  const [msg,setMsg]=useState('');
  const cats=useMemo(()=>[...new Set(rows.map(r=>r.category))],[rows]);
  const filtered=useMemo(()=>rows.filter(r=>(!q||[r.title,r.description,r.category,r.reviewPrompt].join(' ').toLowerCase().includes(q.toLowerCase()))&&(status==='all'||state(r,c.staleAfterDays)===status)&&(category==='all'||r.category===category)).sort((a,b)=>a.title.localeCompare(b.title)),[rows,q,status,category,c.staleAfterDays]);
  const pages=Math.max(1,Math.ceil(filtered.length/10));
  const shown=filtered.slice((page-1)*10,page*10);
  const selected=rows.find(r=>r.id===id);
  const counts=useMemo(()=>Object.keys(LABELS).reduce((o,k)=>({...o,[k]:rows.filter(r=>state(r,c.staleAfterDays)===k).length}),{}),[rows,c.staleAfterDays]);
function log(r,a){setEvents(e=>[{id:crypto.randomUUID(),recordId:r.id,action:a,at:new Date().toISOString(),role},...e]);
  setMsg(a+' recorded locally.');}
  function update(r,p,a){const n={...r,...p};
  if(n.status==='verified'&&(!http(n.sourceUrl)||!n.lastVerifiedAt)){setMsg('Verified notice needs an official URL and last-verified timestamp.');
  return;}setRows(rs=>rs.map(x=>x.id===r.id?n:x));log(n,a);
  setDraft(null);}
  function persist(){try{sessionStorage.setItem('disaster-relief-camp-coordination',JSON.stringify({rows,events}));
  setMsg('Draft saved in this browser tab.')}catch{setMsg('Storage unavailable; export instead.')}}
  function restore(){try{const v=JSON.parse(sessionStorage.getItem('disaster-relief-camp-coordination')||'null');
  if(v?.rows){setRows(v.rows);
  setEvents(v.events||[]);
  setMsg('Draft restored.')}else setMsg('No saved draft found.')}catch{setMsg('Draft could not be read.')}}
  function exportCsv(){const cols=['title','category','jurisdiction','status','sourceUrl','publicationDate','lastVerifiedAt'];
  const text=[cols.join(','),...rows.map(r=>cols.map(k=>'"'+String(r[k]||'').replaceAll('"','""')+'"').join(','))].join('\\n');
  const u=URL.createObjectURL(new Blob([text],{type:'text/csv'}));
  const a=document.createElement('a');a.href=u;a.download='relief-camp-coordination.csv';a.click();URL.revokeObjectURL(u);}
  return <main className="drc-shell">
  <nav>
  <Link to="/nsoc26-guides">All service guides</Link> / Relief camp coordination</nav>
  <header>
  <p>Public disaster-relief information</p>
  <h1>{guide.title}</h1>
  <p>{guide.summary}</p>
  <strong>Seed rows are blank prompts. No live occupancy, supply or household vulnerability data is included.</strong>
  <label>View role<select value={role} onChange={e=>setRole(e.target.value)}>
  <option value="resident">Resident</option>
  <option value="reviewer">Relief reviewer</option>
  <option value="editor">Content editor</option>
  </select>
  </label>
  </header>
<section className="drc-metrics">{Object.entries(LABELS).map(([k,v])=>
  <article key={k}>
  <span>{v}</span>
  <b>{counts[k]||0}</b>
  </article>)}</section>
  <section className="drc-panel">
  <h2>Find camp updates</h2>
  <div className="drc-filters">
  <label>Search<input value={q} onChange={e=>{setQ(e.target.value);
  setPage(1)}} placeholder="Search camp or service"/>
  </label>
  <label>Status<select value={status} onChange={e=>setStatus(e.target.value)}>
  <option value="all">All</option>{Object.entries(LABELS).map(([k,v])=>
  <option key={k} value={k}>{v}</option>)}</select>
  </label>
  <label>Service area<select value={category} onChange={e=>setCategory(e.target.value)}>
  <option value="all">All areas</option>{cats.map(x=>
  <option key={x}>{x}</option>)}</select>
  </label>
  </div>
  <p>{filtered.length} updates · page {page} of {pages}</p>{shown.map(r=>
  <button className={id===r.id?'active':''} key={r.id} onClick={()=>{setId(r.id);
  setDraft(null)}}>
  <b>{r.title}</b>
  <span>{r.category} · {LABELS[state(r,c.staleAfterDays)]}</span>
  </button>)}<div className="drc-pager">
  <button disabled={page===1} onClick={()=>setPage(p=>p-1)}>Previous</button>
  <button disabled={page===pages} onClick={()=>setPage(p=>p+1)}>Next</button>
  </div>
  </section>
<section className="drc-panel">
  <h2>Source and update detail</h2>{selected&&<>
  <h3>{selected.title}</h3>
  <p>{selected.description}</p>
  <dl>
  <dt>Jurisdiction</dt>
  <dd>{selected.jurisdiction}</dd>
  <dt>Responsible role</dt>
  <dd>{selected.responsibleRole}</dd>
  <dt>Evidence type</dt>
  <dd>{selected.evidenceType}</dd>
  <dt>Review question</dt>
  <dd>{selected.reviewPrompt}</dd>
  <dt>Risk boundary</dt>
  <dd>{selected.riskNote}</dd>
  <dt>Last verified</dt>
  <dd>{selected.lastVerifiedAt||'Not verified'}</dd>
  </dl>{http(selected.sourceUrl)?<a href={selected.sourceUrl} target="_blank" rel="noreferrer">Open official update</a>:<p className="drc-warning">No official source attached; update is unverified.</p>}<button onClick={()=>setDraft({...selected})}>Edit local source details</button>{draft&&<div className="drc-editor">
  <label>Source URL<input value={draft.sourceUrl} onChange={e=>setDraft({...draft,sourceUrl:e.target.value})}/>
  </label>
  <label>Publication date<input type="date" value={draft.publicationDate} onChange={e=>setDraft({...draft,publicationDate:e.target.value})}/>
  </label>
  <label>Last verified<input type="date" value={draft.lastVerifiedAt} onChange={e=>setDraft({...draft,lastVerifiedAt:e.target.value})}/>
  </label>
  <button onClick={()=>update(draft,draft,'Source details edited')}>Save</button>
  </div>}</>}</section>
{role!=='resident'&&selected&&<section className="drc-panel">
  <h2>Review and lifecycle</h2>
  <p>Local-only review; it does not update a camp or authority system.</p>
  <button onClick={()=>update(selected,{status:'in-review'},'Queued for review')}>Queue review</button>
  <button onClick={()=>update(selected,{status:'conflicting'},'Conflicting update flagged')}>Flag conflict</button>
  <button onClick={()=>update(selected,{status:'withdrawn'},'Marked withdrawn or closed')}>Mark withdrawn / closed</button>
  <button onClick={persist}>Save draft</button>
  <button onClick={restore}>Restore draft</button>
  <button onClick={exportCsv}>Export CSV</button>
  <button onClick={()=>window.print()}>Print</button>
  </section>}
<section className="drc-panel">
  <h2>Local event history</h2>{events.length?<ol>{events.map(e=>
  <li key={e.id}>{e.action} · {e.recordId} · {new Date(e.at).toLocaleString()}</li>)}</ol>:<p>No local changes.</p>}</section>
  <p role="status">{msg}</p>
  <footer>Independent information aid only. Do not publish unverified occupancy, supply shortages or household-level vulnerability details. Confirm urgent information with the district disaster management authority.</footer>
  </main>;}
