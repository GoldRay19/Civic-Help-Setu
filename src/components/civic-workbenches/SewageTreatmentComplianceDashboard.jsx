import React,{useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import './sewage-treatment-compliance-dashboard.css';
const LABELS={'needs-source':'Needs source','in-review':'Under review',verified:'Verified source',stale:'Stale source',conflicting:'Conflicting evidence',withdrawn:'Withdrawn'};
const validUrl=(v)=>{try{return ['http:','https:'].includes(new URL(v).protocol)}catch{return false}};
const stale=(r,d)=>r.status==='verified'&&(!r.lastVerifiedAt||(Date.now()-new Date(r.lastVerifiedAt).getTime())/86400000>d);
const stateOf=(r,d)=>stale(r,d)?'stale':r.status;
const cell=(v)=>'"'+String(v??'').replaceAll('"','""')+'"';
export default function SewageTreatmentComplianceDashboard({guide}){
 const cfg=guide.workbench;
  const [rows,setRows]=useState(cfg.records.map(r=>({...r})));
  const [q,setQ]=useState('');
  const [status,setStatus]=useState('all');
  const [category,setCategory]=useState('all');
  const [page,setPage]=useState(1);
  const [selectedId,setSelectedId]=useState(cfg.records[0]?.id);
  const [draft,setDraft]=useState(null);
  const [events,setEvents]=useState([]);
  const [mode,setMode]=useState('citizen');
  const [message,setMessage]=useState('');
 const categories=useMemo(()=>[...new Set(rows.map(r=>r.category))],[rows]);
 const filtered=useMemo(()=>rows.filter(r=>(!q||[r.title,r.description,r.category,r.jurisdiction,r.reviewPrompt].join(' ').toLowerCase().includes(q.toLowerCase()))&&(status==='all'||stateOf(r,cfg.staleAfterDays)===status)&&(category==='all'||r.category===category)).sort((a,b)=>a.title.localeCompare(b.title)),[rows,q,status,category,cfg.staleAfterDays]);
 const pageSize=cfg.pageSize||10;
  const pageRows=filtered.slice((page-1)*pageSize,page*pageSize);
  const pages=Math.max(1,Math.ceil(filtered.length/pageSize));
  const selected=rows.find(r=>r.id===selectedId);
 const counts=useMemo(()=>Object.keys(LABELS).reduce((o,k)=>({...o,[k]:rows.filter(r=>stateOf(r,cfg.staleAfterDays)===k).length}),{}),[rows,cfg.staleAfterDays]);
 function recordEvent(row,action){setEvents(e=>[{id:crypto.randomUUID(),rowId:row.id,action,at:new Date().toISOString(),mode},...e]);
  setMessage(action+' saved locally; no external system was updated.');}
  function update(row,patch,action){const next={...row,...patch};
  if(next.status==='verified'&&(!validUrl(next.sourceUrl)||!next.lastVerifiedAt)){setMessage('A verified item requires a valid source URL and last-verified date.');
  return;}setRows(rs=>rs.map(r=>r.id===row.id?next:r));recordEvent(next,action);
  setDraft(null);}
  function exportRows(){const keys=['title','category','jurisdiction','responsibleRole','evidenceType','status','priority','sourceUrl','publicationDate','lastVerifiedAt'];
  const csv=[keys.join(','),...rows.map(r=>keys.map(k=>cell(r[k])).join(','))].join('\\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  const a=document.createElement('a');a.href=url;a.download='sewage-treatment-disclosure.csv';a.click();URL.revokeObjectURL(url);}
  function save(){try{sessionStorage.setItem('sewage-treatment-compliance-dashboard',JSON.stringify({rows,events}));
  setMessage('Local draft saved in this tab.')}catch{setMessage('Storage unavailable; export the current view instead.')}}
  function restore(){try{const x=JSON.parse(sessionStorage.getItem('sewage-treatment-compliance-dashboard')||'null');
  if(x?.rows){setRows(x.rows);
  setEvents(x.events||[]);
  setMessage('Draft restored.')}else setMessage('No local draft found.')}catch{setMessage('Saved draft could not be read.')}}
  return <main className="stcd-shell" aria-labelledby="stcd-title">
  <nav>
  <Link to="/nsoc26-guides">All service guides</Link> / Public disclosure workspace</nav>
 <header className="stcd-hero">
  <p>Municipal environment information</p>
  <h1 id="stcd-title">{guide.title}</h1>
  <p>{guide.summary}</p>
  <strong>Seed rows are verification prompts, not actual plant measurements or confirmed incidents.</strong>
  <label>Workspace role<select value={mode} onChange={e=>setMode(e.target.value)}>
  <option value="citizen">Citizen</option>
  <option value="reviewer">Reviewer</option>
  <option value="administrator">Content administrator</option>
  </select>
  </label>
  </header>
 <section className="stcd-metrics">{Object.entries(LABELS).map(([k,v])=>
  <article key={k}>
  <span>{v}</span>
  <b>{counts[k]||0}</b>
  </article>)}</section>
 <section className="stcd-panel">
  <h2>Search facility disclosures</h2>
  <div className="stcd-filters">
  <label>Search<input value={q} onChange={e=>{setQ(e.target.value);
  setPage(1)}} placeholder="Search topic or evidence"/>
  </label>
  <label>Status<select value={status} onChange={e=>{setStatus(e.target.value);
  setPage(1)}}>
  <option value="all">All statuses</option>{Object.entries(LABELS).map(([k,v])=>
  <option key={k} value={k}>{v}</option>)}</select>
  </label>
  <label>Category<select value={category} onChange={e=>{setCategory(e.target.value);
  setPage(1)}}>
  <option value="all">All categories</option>{categories.map(c=>
  <option key={c}>{c}</option>)}</select>
  </label>
  </div>
  <p>{filtered.length} records · page {page} of {pages}</p>
  <div className="stcd-list">{pageRows.map(r=>
  <button key={r.id} className={selectedId===r.id?'active':''} onClick={()=>{setSelectedId(r.id);
  setDraft(null)}}>
  <b>{r.title}</b>
  <span>{r.category} · {LABELS[stateOf(r,cfg.staleAfterDays)]}</span>
  </button>)}</div>
  <div className="stcd-pager">
  <button disabled={page===1} onClick={()=>setPage(p=>p-1)}>Previous</button>
  <button disabled={page===pages} onClick={()=>setPage(p=>p+1)}>Next</button>
  </div>
  </section>
 <section className="stcd-panel">
  <h2>Evidence and provenance</h2>{selected?<>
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
  </dl>{validUrl(selected.sourceUrl)?<a href={selected.sourceUrl} target="_blank" rel="noreferrer">Open cited source</a>:<p className="stcd-warning">No source attached. Keep this record unverified.</p>}<button onClick={()=>setDraft({...selected})}>Edit local source details</button>{draft&&<div className="stcd-editor">
  <label>Jurisdiction<input value={draft.jurisdiction} onChange={e=>setDraft({...draft,jurisdiction:e.target.value})}/>
  </label>
  <label>Source URL<input value={draft.sourceUrl} onChange={e=>setDraft({...draft,sourceUrl:e.target.value})}/>
  </label>
  <label>Publication date<input type="date" value={draft.publicationDate} onChange={e=>setDraft({...draft,publicationDate:e.target.value})}/>
  </label>
  <label>Last verified<input type="date" value={draft.lastVerifiedAt} onChange={e=>setDraft({...draft,lastVerifiedAt:e.target.value})}/>
  </label>
  <button onClick={()=>update(draft,draft,'Record edited')}>Save changes</button>
  </div>}</>:<p>Select a record.</p>}</section>
 {mode!=='citizen'&&selected&&<section className="stcd-panel">
  <h2>Review workflow</h2>
  <p>Local-only actions; they do not publish data or update a regulator system.</p>
  <button onClick={()=>update(selected,{status:'in-review'},'Queued for review')}>Queue for review</button>
  <button onClick={()=>update(selected,{status:'conflicting'},'Flagged conflicting evidence')}>Flag conflict</button>
  <button onClick={()=>update(selected,{status:'withdrawn'},'Marked withdrawn')}>Mark withdrawn</button>
  <button onClick={save}>Save local draft</button>
  <button onClick={restore}>Restore draft</button>
  <button onClick={exportRows}>Export CSV</button>
  <button onClick={()=>window.print()}>Print view</button>
  </section>}
 <section className="stcd-panel">
  <h2>Local event history</h2>{events.length?<ol>{events.map(e=>
  <li key={e.id}>{e.action} · {e.rowId} · {new Date(e.at).toLocaleString()}</li>)}</ol>:<p>No local events recorded.</p>}</section>
  <p role="status">{message}</p>
  <footer>Independent information aid. Never estimate capacity, pollutant levels, bypass volumes or compliance findings. Verify each statement with the responsible municipality or regulator.</footer>
  </main>;
}
