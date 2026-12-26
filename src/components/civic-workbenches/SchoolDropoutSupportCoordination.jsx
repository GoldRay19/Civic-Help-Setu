import React,{useMemo,useState} from 'react';import {Link} from 'react-router-dom';import './school-dropout-support-coordination.css';
const LABELS={'needs-source':'Needs source','in-review':'Under review',verified:'Verified public guidance',stale:'Stale directory',conflicting:'Conflicting guidance',withdrawn:'Withdrawn'};
  const http=v=>{try{return ['https:','http:'].includes(new URL(v).protocol)}catch{return false}};
  const state=(r,d)=>r.status==='verified'&&(!r.lastVerifiedAt||(Date.now()-new Date(r.lastVerifiedAt).getTime())/86400000>d)?'stale':r.status;
export default function SchoolDropoutSupportCoordination({guide}){const c=guide.workbench;
  const [rows,setRows]=useState(c.records.map(r=>({...r})));
  const [q,setQ]=useState('');
  const [status,setStatus]=useState('all');
  const [category,setCategory]=useState('all');
  const [page,setPage]=useState(1);
  const [id,setId]=useState(c.records[0]?.id);
  const [draft,setDraft]=useState(null);
  const [events,setEvents]=useState([]);
  const [role,setRole]=useState('reader');
  const [msg,setMsg]=useState('');
  const cats=useMemo(()=>[...new Set(rows.map(r=>r.category))],[rows]);
  const filtered=useMemo(()=>rows.filter(r=>(!q||[r.title,r.description,r.category,r.reviewPrompt].join(' ').toLowerCase().includes(q.toLowerCase()))&&(status==='all'||state(r,c.staleAfterDays)===status)&&(category==='all'||r.category===category)).sort((a,b)=>a.title.localeCompare(b.title)),[rows,q,status,category,c.staleAfterDays]);
  const pages=Math.max(1,Math.ceil(filtered.length/10));
  const shown=filtered.slice((page-1)*10,page*10);
  const selected=rows.find(r=>r.id===id);
  const counts=useMemo(()=>Object.keys(LABELS).reduce((o,k)=>({...o,[k]:rows.filter(r=>state(r,c.staleAfterDays)===k).length}),{}),[rows,c.staleAfterDays]);
function log(r,a){setEvents(e=>[{id:crypto.randomUUID(),recordId:r.id,action:a,role,at:new Date().toISOString()},...e]);
  setMsg(a+' recorded locally.')}
  function update(r,p,a){const n={...r,...p};
  if(n.status==='verified'&&(!http(n.sourceUrl)||!n.lastVerifiedAt)){setMsg('Verified guidance needs a public source URL and last-verified date.');
  return;}setRows(rs=>rs.map(x=>x.id===r.id?n:x));log(n,a);
  setDraft(null);}
  function save(){try{sessionStorage.setItem('school-dropout-support-coordination',JSON.stringify({rows,events}));
  setMsg('Local draft saved.')}catch{setMsg('Storage unavailable; export instead.')}}
  function restore(){try{const v=JSON.parse(sessionStorage.getItem('school-dropout-support-coordination')||'null');
  if(v?.rows){setRows(v.rows);
  setEvents(v.events||[]);
  setMsg('Draft restored.')}else setMsg('No saved draft found.')}catch{setMsg('Draft could not be read.')}}
  function exportCsv(){const keys=['title','category','jurisdiction','responsibleRole','evidenceType','status','sourceUrl','publicationDate','lastVerifiedAt'];
  const text=[keys.join(','),...rows.map(r=>keys.map(k=>'"'+String(r[k]||'').replaceAll('"','""')+'"').join(','))].join('\\n');
  const u=URL.createObjectURL(new Blob([text],{type:'text/csv'}));
  const a=document.createElement('a');a.href=u;a.download='school-support-pathways.csv';a.click();URL.revokeObjectURL(u);}
  return <main className="sdsc-shell">
  <nav>
  <Link to="/nsoc26-guides">All service guides</Link> / School support workspace</nav>
  <header>
  <p>Education and public-service coordination</p>
  <h1>{guide.title}</h1>
  <p>{guide.summary}</p>
  <strong>Privacy boundary: this workspace contains no child profiles, attendance histories, case notes or risk scores.</strong>
  <label>View role<select value={role} onChange={e=>setRole(e.target.value)}>
  <option value="reader">Public reader</option>
  <option value="reviewer">Service reviewer</option>
  <option value="editor">Directory editor</option>
  </select>
  </label>
  </header>
<section className="sdsc-metrics">{Object.entries(LABELS).map(([k,v])=>
  <article key={k}>
  <span>{v}</span>
  <b>{counts[k]||0}</b>
  </article>)}</section>
  <section className="sdsc-panel">
  <h2>Find a public support pathway</h2>
  <div className="sdsc-filters">
  <label>Search<input value={q} onChange={e=>{setQ(e.target.value);
  setPage(1)}} placeholder="Search support or referral"/>
  </label>
  <label>Status<select value={status} onChange={e=>setStatus(e.target.value)}>
  <option value="all">All states</option>{Object.entries(LABELS).map(([k,v])=>
  <option key={k} value={k}>{v}</option>)}</select>
  </label>
  <label>Service category<select value={category} onChange={e=>setCategory(e.target.value)}>
  <option value="all">All categories</option>{cats.map(x=>
  <option key={x}>{x}</option>)}</select>
  </label>
  </div>
  <p>{filtered.length} pathways · page {page} of {pages}</p>{shown.map(r=>
  <button className={id===r.id?'active':''} key={r.id} onClick={()=>{setId(r.id);
  setDraft(null)}}>
  <b>{r.title}</b>
  <span>{r.category} · {LABELS[state(r,c.staleAfterDays)]}</span>
  </button>)}<div className="sdsc-pager">
  <button disabled={page===1} onClick={()=>setPage(p=>p-1)}>Previous</button>
  <button disabled={page===pages} onClick={()=>setPage(p=>p+1)}>Next</button>
  </div>
  </section>
<section className="sdsc-panel">
  <h2>Public source and service detail</h2>{selected&&<>
  <h3>{selected.title}</h3>
  <p>{selected.description}</p>
  <dl>
  <dt>Jurisdiction</dt>
  <dd>{selected.jurisdiction}</dd>
  <dt>Responsible role</dt>
  <dd>{selected.responsibleRole}</dd>
  <dt>Evidence type</dt>
  <dd>{selected.evidenceType}</dd>
  <dt>Review prompt</dt>
  <dd>{selected.reviewPrompt}</dd>
  <dt>Privacy risk</dt>
  <dd>{selected.riskNote}</dd>
  <dt>Last verified</dt>
  <dd>{selected.lastVerifiedAt||'Not verified'}</dd>
  </dl>{http(selected.sourceUrl)?<a href={selected.sourceUrl} target="_blank" rel="noreferrer">Open public source</a>:<p className="sdsc-warning">No official public source attached.</p>}<button onClick={()=>setDraft({...selected})}>Edit source details</button>{draft&&<div className="sdsc-editor">
  <label>Source URL<input value={draft.sourceUrl} onChange={e=>setDraft({...draft,sourceUrl:e.target.value})}/>
  </label>
  <label>Publication date<input type="date" value={draft.publicationDate} onChange={e=>setDraft({...draft,publicationDate:e.target.value})}/>
  </label>
  <label>Last verified<input type="date" value={draft.lastVerifiedAt} onChange={e=>setDraft({...draft,lastVerifiedAt:e.target.value})}/>
  </label>
  <button onClick={()=>update(draft,draft,'Source details edited')}>Save</button>
  </div>}</>}</section>
{role!=='reader'&&selected&&<section className="sdsc-panel">
  <h2>Directory review</h2>
  <p>These local controls do not create or manage a child referral case.</p>
  <button onClick={()=>update(selected,{status:'in-review'},'Queued for directory review')}>Queue review</button>
  <button onClick={()=>update(selected,{status:'conflicting'},'Conflicting guidance flagged')}>Flag conflict</button>
  <button onClick={()=>update(selected,{status:'withdrawn'},'Marked withdrawn')}>Mark withdrawn</button>
  <button onClick={save}>Save draft</button>
  <button onClick={restore}>Restore draft</button>
  <button onClick={exportCsv}>Export CSV</button>
  <button onClick={()=>window.print()}>Print</button>
  </section>}
<section className="sdsc-panel">
  <h2>Local event history</h2>{events.length?<ol>{events.map(e=>
  <li key={e.id}>{e.action} · {e.recordId} · {new Date(e.at).toLocaleString()}</li>)}</ol>:<p>No local changes recorded.</p>}</section>
  <p role="status">{msg}</p>
  <footer>Independent public information aid only. Do not enter identifiable child data. Urgent safeguarding concerns must be referred through the authorised child-protection or emergency pathway.</footer>
  </main>;}
