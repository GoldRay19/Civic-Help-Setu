import React,{useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import './university-research-grant-disclosure.css';
const LABELS={'needs-source':'Needs source','in-review':'Under review',verified:'Verified source',stale:'Stale source',conflicting:'Conflicting evidence',withdrawn:'Superseded'};
const validUrl=v=>{try{return ['https:','http:'].includes(new URL(v).protocol)}catch{return false}};
const stateOf=(r,d)=>r.status==='verified'&&(!r.lastVerifiedAt||(Date.now()-new Date(r.lastVerifiedAt).getTime())/86400000>d)?'stale':r.status;
export default function UniversityResearchGrantDisclosure({guide}){
 const cfg=guide.workbench;
  const [rows,setRows]=useState(cfg.records.map(r=>({...r})));
  const [q,setQ]=useState('');
  const [status,setStatus]=useState('all');
  const [category,setCategory]=useState('all');
  const [page,setPage]=useState(1);
  const [selectedId,setSelectedId]=useState(cfg.records[0]?.id);
  const [draft,setDraft]=useState(null);
  const [events,setEvents]=useState([]);
  const [role,setRole]=useState('reader');
  const [message,setMessage]=useState('');
 const cats=useMemo(()=>[...new Set(rows.map(r=>r.category))],[rows]);
  const filtered=useMemo(()=>rows.filter(r=>(!q||[r.title,r.description,r.category,r.reviewPrompt].join(' ').toLowerCase().includes(q.toLowerCase()))&&(status==='all'||stateOf(r,cfg.staleAfterDays)===status)&&(category==='all'||r.category===category)).sort((a,b)=>a.title.localeCompare(b.title)),[rows,q,status,category,cfg.staleAfterDays]);
  const pageSize=10,pages=Math.max(1,Math.ceil(filtered.length/pageSize));
  const shown=filtered.slice((page-1)*pageSize,page*pageSize);
  const selected=rows.find(r=>r.id===selectedId);
 const counts=useMemo(()=>Object.keys(LABELS).reduce((o,k)=>({...o,[k]:rows.filter(r=>stateOf(r,cfg.staleAfterDays)===k).length}),{}),[rows,cfg.staleAfterDays]);
 function log(row,action){setEvents(e=>[{id:crypto.randomUUID(),rowId:row.id,action,at:new Date().toISOString(),role},...e]);
  setMessage(action+' recorded locally.');}
  function update(row,patch,action){const next={...row,...patch};
  if(next.status==='verified'&&(!validUrl(next.sourceUrl)||!next.lastVerifiedAt)){setMessage('Verified disclosures require a valid public source and last-verified date.');
  return;}setRows(rs=>rs.map(r=>r.id===row.id?next:r));log(next,action);
  setDraft(null);}
  function exportData(){const csv=['title,category,jurisdiction,status,sourceUrl,publicationDate,lastVerifiedAt',...rows.map(r=>[r.title,r.category,r.jurisdiction,r.status,r.sourceUrl,r.publicationDate,r.lastVerifiedAt].map(v=>'"'+String(v||'').replaceAll('"','""')+'"').join(','))].join('\\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  const a=document.createElement('a');a.href=url;a.download='university-grant-disclosures.csv';a.click();URL.revokeObjectURL(url);}
  function save(){try{sessionStorage.setItem('university-research-grant-disclosure',JSON.stringify({rows,events}));
  setMessage('Local draft saved.')}catch{setMessage('Storage unavailable; export your records.')}}
  function restore(){try{const x=JSON.parse(sessionStorage.getItem('university-research-grant-disclosure')||'null');
  if(x?.rows){setRows(x.rows);
  setEvents(x.events||[]);
  setMessage('Draft restored.')}else setMessage('No draft found.')}catch{setMessage('Draft could not be read.')}}
  return <main className="ugde-shell">
  <nav>
  <Link to="/nsoc26-guides">All service guides</Link> / Grant disclosure</nav>
  <header>
  <p>Public research transparency workspace</p>
  <h1>{guide.title}</h1>
  <p>{guide.summary}</p>
  <strong>Blank templates only: no grant amount, expenditure, milestone or audit result is fabricated.</strong>
  <label>View role<select value={role} onChange={e=>setRole(e.target.value)}>
  <option value="reader">Public reader</option>
  <option value="reviewer">Disclosure reviewer</option>
  <option value="editor">Content editor</option>
  </select>
  </label>
  </header>
 <section className="ugde-metrics">{Object.entries(LABELS).map(([k,v])=>
  <article key={k}>
  <span>{v}</span>
  <b>{counts[k]||0}</b>
  </article>)}</section>
  <section className="ugde-panel">
  <h2>Explore disclosures</h2>
  <div className="ugde-filters">
  <label>Search<input value={q} onChange={e=>{setQ(e.target.value);
  setPage(1)}} placeholder="Search grant or milestone"/>
  </label>
  <label>Lifecycle<select value={status} onChange={e=>setStatus(e.target.value)}>
  <option value="all">All</option>{Object.entries(LABELS).map(([k,v])=>
  <option key={k} value={k}>{v}</option>)}</select>
  </label>
  <label>Evidence category<select value={category} onChange={e=>setCategory(e.target.value)}>
  <option value="all">All categories</option>{cats.map(c=>
  <option key={c}>{c}</option>)}</select>
  </label>
  </div>
  <p>{filtered.length} records · page {page} / {pages}</p>{shown.map(r=>
  <button className={'ugde-row '+(selectedId===r.id?'active':'')} key={r.id} onClick={()=>{setSelectedId(r.id);
  setDraft(null)}}>
  <b>{r.title}</b>
  <span>{r.category} · {LABELS[stateOf(r,cfg.staleAfterDays)]}</span>
  </button>)}<div className="ugde-pager">
  <button disabled={page===1} onClick={()=>setPage(p=>p-1)}>Previous</button>
  <button disabled={page===pages} onClick={()=>setPage(p=>p+1)}>Next</button>
  </div>
  </section>
 <section className="ugde-panel">
  <h2>Source and milestone evidence</h2>{selected&&<>
  <h3>{selected.title}</h3>
  <p>{selected.description}</p>
  <dl>
  <dt>Jurisdiction</dt>
  <dd>{selected.jurisdiction}</dd>
  <dt>Evidence type</dt>
  <dd>{selected.evidenceType}</dd>
  <dt>Review prompt</dt>
  <dd>{selected.reviewPrompt}</dd>
  <dt>Risk note</dt>
  <dd>{selected.riskNote}</dd>
  <dt>Publication date</dt>
  <dd>{selected.publicationDate||'Not supplied'}</dd>
  <dt>Last verified</dt>
  <dd>{selected.lastVerifiedAt||'Not verified'}</dd>
  </dl>{validUrl(selected.sourceUrl)?<a href={selected.sourceUrl} target="_blank" rel="noreferrer">Open source</a>:<p className="ugde-warning">No public source attached; not verified.</p>}<button onClick={()=>setDraft({...selected})}>Edit source details</button>{draft&&<div className="ugde-editor">
  <label>Source URL<input value={draft.sourceUrl} onChange={e=>setDraft({...draft,sourceUrl:e.target.value})}/>
  </label>
  <label>Publication date<input type="date" value={draft.publicationDate} onChange={e=>setDraft({...draft,publicationDate:e.target.value})}/>
  </label>
  <label>Last verified<input type="date" value={draft.lastVerifiedAt} onChange={e=>setDraft({...draft,lastVerifiedAt:e.target.value})}/>
  </label>
  <button onClick={()=>update(draft,draft,'Source details edited')}>Save</button>
  </div>}</>}</section>
 {role!=='reader'&&selected&&<section className="ugde-panel">
  <h2>Review actions</h2>
  <p>Local notes only; no financial system or university record is changed.</p>
  <button onClick={()=>update(selected,{status:'in-review'},'Queued for review')}>Queue review</button>
  <button onClick={()=>update(selected,{status:'conflicting'},'Conflict flagged')}>Flag conflict</button>
  <button onClick={()=>update(selected,{status:'withdrawn'},'Marked superseded')}>Mark superseded</button>
  <button onClick={save}>Save draft</button>
  <button onClick={restore}>Restore draft</button>
  <button onClick={exportData}>Export CSV</button>
  <button onClick={()=>window.print()}>Print</button>
  </section>}
 <section className="ugde-panel">
  <h2>Local review history</h2>{events.length?<ol>{events.map(e=>
  <li key={e.id}>{e.action} · {e.rowId} · {new Date(e.at).toLocaleString()}</li>)}</ol>:<p>No local changes recorded.</p>}</section>
  <p role="status">{message}</p>
  <footer>Public information aid only. Do not infer grant misuse, fund balances, research quality or milestone completion from missing disclosure. Confirm each statement against the university or funding agency publication.</footer>
  </main>;
}
