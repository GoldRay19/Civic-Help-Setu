import React,{useMemo,useState} from 'react';import {Link} from 'react-router-dom';import './public-library-equity-analytics.css';
const LABELS={'needs-source':'Needs source','in-review':'Under review',verified:'Verified public record',stale:'Stale record',conflicting:'Conflicting figures',withdrawn:'Superseded'};
  const http=v=>{try{return ['https:','http:'].includes(new URL(v).protocol)}catch{return false}};
  const state=(r,d)=>r.status==='verified'&&(!r.lastVerifiedAt||(Date.now()-new Date(r.lastVerifiedAt).getTime())/86400000>d)?'stale':r.status;
export default function PublicLibraryEquityAnalytics({guide}){const c=guide.workbench;
  const [rows,setRows]=useState(c.records.map(r=>({...r})));
  const [q,setQ]=useState('');
  const [status,setStatus]=useState('all');
  const [category,setCategory]=useState('all');
  const [page,setPage]=useState(1);
  const [id,setId]=useState(c.records[0]?.id);
  const [draft,setDraft]=useState(null);
  const [events,setEvents]=useState([]);
  const [role,setRole]=useState('visitor');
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
  if(n.status==='verified'&&(!http(n.sourceUrl)||!n.lastVerifiedAt)){setMsg('A verified record requires a public source URL and last-verified date.');
  return;}setRows(rs=>rs.map(x=>x.id===r.id?n:x));log(n,a);
  setDraft(null);}
  function save(){try{sessionStorage.setItem('public-library-equity-analytics',JSON.stringify({rows,events}));
  setMsg('Local draft saved.')}catch{setMsg('Storage unavailable; export instead.')}}
  function restore(){try{const v=JSON.parse(sessionStorage.getItem('public-library-equity-analytics')||'null');
  if(v?.rows){setRows(v.rows);
  setEvents(v.events||[]);
  setMsg('Draft restored.')}else setMsg('No saved draft found.')}catch{setMsg('Draft could not be read.')}}
  function exportCsv(){const keys=['title','category','jurisdiction','responsibleRole','evidenceType','status','sourceUrl','publicationDate','lastVerifiedAt'];
  const text=[keys.join(','),...rows.map(r=>keys.map(k=>'"'+String(r[k]||'').replaceAll('"','""')+'"').join(','))].join('\\n');
  const u=URL.createObjectURL(new Blob([text],{type:'text/csv'}));
  const a=document.createElement('a');a.href=u;a.download='library-equity-public-records.csv';a.click();URL.revokeObjectURL(u);}
  return <main className="plea-shell">
  <nav>
  <Link to="/nsoc26-guides">All service guides</Link> / Library equity explorer</nav>
  <header>
  <p>District public library information</p>
  <h1>{guide.title}</h1>
  <p>{guide.summary}</p>
  <strong>Seed prompts contain no visitor-level data and no fabricated equity metrics.</strong>
  <label>View role<select value={role} onChange={e=>setRole(e.target.value)}>
  <option value="visitor">Library visitor</option>
  <option value="reviewer">Service reviewer</option>
  <option value="editor">Data editor</option>
  </select>
  </label>
  </header>
<section className="plea-metrics">{Object.entries(LABELS).map(([k,v])=>
  <article key={k}>
  <span>{v}</span>
  <b>{counts[k]||0}</b>
  </article>)}</section>
  <section className="plea-panel">
  <h2>Explore public library records</h2>
  <div className="plea-filters">
  <label>Search<input value={q} onChange={e=>{setQ(e.target.value);
  setPage(1)}} placeholder="Search access or collection"/>
  </label>
  <label>Status<select value={status} onChange={e=>setStatus(e.target.value)}>
  <option value="all">All</option>{Object.entries(LABELS).map(([k,v])=>
  <option key={k} value={k}>{v}</option>)}</select>
  </label>
  <label>Information area<select value={category} onChange={e=>setCategory(e.target.value)}>
  <option value="all">All areas</option>{cats.map(x=>
  <option key={x}>{x}</option>)}</select>
  </label>
  </div>
  <p>{filtered.length} records · page {page} of {pages}</p>{shown.map(r=>
  <button className={id===r.id?'active':''} key={r.id} onClick={()=>{setId(r.id);
  setDraft(null)}}>
  <b>{r.title}</b>
  <span>{r.category} · {LABELS[state(r,c.staleAfterDays)]}</span>
  </button>)}<div className="plea-pager">
  <button disabled={page===1} onClick={()=>setPage(p=>p-1)}>Previous</button>
  <button disabled={page===pages} onClick={()=>setPage(p=>p+1)}>Next</button>
  </div>
  </section>
<section className="plea-panel">
  <h2>Source, coverage and methodology</h2>{selected&&<>
  <h3>{selected.title}</h3>
  <p>{selected.description}</p>
  <dl>
  <dt>Jurisdiction</dt>
  <dd>{selected.jurisdiction}</dd>
  <dt>Evidence type</dt>
  <dd>{selected.evidenceType}</dd>
  <dt>Review prompt</dt>
  <dd>{selected.reviewPrompt}</dd>
  <dt>Risk boundary</dt>
  <dd>{selected.riskNote}</dd>
  <dt>Publication date</dt>
  <dd>{selected.publicationDate||'Not supplied'}</dd>
  <dt>Last verified</dt>
  <dd>{selected.lastVerifiedAt||'Not verified'}</dd>
  </dl>{http(selected.sourceUrl)?<a href={selected.sourceUrl} target="_blank" rel="noreferrer">Open public source</a>:<p className="plea-warning">No public source attached; this item is unverified.</p>}<button onClick={()=>setDraft({...selected})}>Edit source details</button>{draft&&<div className="plea-editor">
  <label>Source URL<input value={draft.sourceUrl} onChange={e=>setDraft({...draft,sourceUrl:e.target.value})}/>
  </label>
  <label>Publication date<input type="date" value={draft.publicationDate} onChange={e=>setDraft({...draft,publicationDate:e.target.value})}/>
  </label>
  <label>Last verified<input type="date" value={draft.lastVerifiedAt} onChange={e=>setDraft({...draft,lastVerifiedAt:e.target.value})}/>
  </label>
  <button onClick={()=>update(draft,draft,'Source details edited')}>Save</button>
  </div>}</>}</section>
{role!=='visitor'&&selected&&<section className="plea-panel">
  <h2>Review workflow</h2>
  <p>Local review only; no library catalogue or visitor account is changed.</p>
  <button onClick={()=>update(selected,{status:'in-review'},'Queued for review')}>Queue review</button>
  <button onClick={()=>update(selected,{status:'conflicting'},'Conflicting data flagged')}>Flag conflict</button>
  <button onClick={()=>update(selected,{status:'withdrawn'},'Marked superseded')}>Mark superseded</button>
  <button onClick={save}>Save draft</button>
  <button onClick={restore}>Restore draft</button>
  <button onClick={exportCsv}>Export CSV</button>
  <button onClick={()=>window.print()}>Print</button>
  </section>}
<section className="plea-panel">
  <h2>Local event history</h2>{events.length?<ol>{events.map(e=>
  <li key={e.id}>{e.action} · {e.recordId} · {new Date(e.at).toLocaleString()}</li>)}</ol>:<p>No local changes recorded.</p>}</section>
  <p role="status">{msg}</p>
  <footer>Independent public information aid. Use aggregate published data only; do not infer individual reading behaviour, protected attributes or unmet community needs from incomplete reports.</footer>
  </main>;}
