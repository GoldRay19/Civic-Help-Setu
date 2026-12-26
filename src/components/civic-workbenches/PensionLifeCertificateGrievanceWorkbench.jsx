import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import './pension-life-certificate-grievance-workbench.css';

const LABELS = { 'needs-source':'Needs source', 'in-review':'Under review', verified:'Verified source', stale:'Stale source', conflicting:'Conflicting sources', withdrawn:'Withdrawn / superseded' };
const PRIORITY = ['time-sensitive','important','normal'];
const isDate = (value) => value && !Number.isNaN(new Date(value).valueOf());
const isHttp = (value) => { try { return ['https:','http:'].includes(new URL(value).protocol); } catch { return false; } };
const stale = (record, days) => record.status === 'verified' && (!isDate(record.lastVerifiedAt) || (Date.now()-new Date(record.lastVerifiedAt).getTime())/86400000 > days);
const effectiveStatus = (record, days) => stale(record,days) ? 'stale' : record.status;
const csvCell = (value) => '"' + String(value ?? '').replaceAll('"','""') + '"';
const download = (filename, content, type='text/plain;charset=utf-8') => { const url=URL.createObjectURL(new Blob([content],{type})); const a=document.createElement('a'); a.href=url; a.download=filename; a.click(); URL.revokeObjectURL(url); };

function validate(record) {
  const errors=[];
  if (!record.title?.trim()) errors.push('A title is required.');
  if (!record.jurisdiction?.trim() || record.jurisdiction.startsWith('Select ')) errors.push('Choose a specific jurisdiction.');
  if (record.status==='verified' && !isHttp(record.sourceUrl)) errors.push('A verified record needs an official http(s) source.');
  if (record.status==='verified' && !isDate(record.lastVerifiedAt)) errors.push('A verified record needs a last-verified date.');
  return errors;
}
  function exportCsv(records) {
  const keys=['title','category','jurisdiction','responsibleRole','evidenceType','status','priority','sourceUrl','publicationDate','lastVerifiedAt','reviewPrompt'];
  return [keys.join(','),...records.map((record)=>keys.map((key)=>csvCell(record[key])).join(','))].join('\\n');
}

export default function PensionLifeCertificateGrievanceWorkbench({ guide }) {
  const config=guide.workbench;
  const [records,setRecords]=useState(config.records.map((record)=>({...record})));
  const [query,setQuery]=useState('');
  const [status,setStatus]=useState('all');
  const [category,setCategory]=useState('all');
  const [jurisdiction,setJurisdiction]=useState('all');
  const [sort,setSort]=useState('priority');
  const [page,setPage]=useState(1);
  const [selectedId,setSelectedId]=useState(config.records[0]?.id || '');
  const [draft,setDraft]=useState(null);
  const [events,setEvents]=useState([]);
  const [message,setMessage]=useState('');
  const [role,setRole]=useState('citizen');
  const [showGuide,setShowGuide]=useState(false);
  const pageSize=config.pageSize || 10;
  const categories=useMemo(()=>[...new Set(records.map((item)=>item.category))].sort(),[records]);
  const jurisdictions=useMemo(()=>[...new Set(records.map((item)=>item.jurisdiction))].sort(),[records]);
  const filtered=useMemo(()=>{
    const term=query.trim().toLowerCase();
    return records.filter((record)=>{
      const text=[record.title,record.description,record.category,record.jurisdiction,record.responsibleRole,record.reviewPrompt].join(' ').toLowerCase();
      return (!term || text.includes(term)) && (status==='all' || effectiveStatus(record,config.staleAfterDays)===status) && (category==='all' || record.category===category) && (jurisdiction==='all' || record.jurisdiction===jurisdiction);
    }).sort((a,b)=>sort==='title'?a.title.localeCompare(b.title):sort==='status'?effectiveStatus(a,config.staleAfterDays).localeCompare(effectiveStatus(b,config.staleAfterDays)):PRIORITY.indexOf(a.priority)-PRIORITY.indexOf(b.priority));
  },[records,query,status,category,jurisdiction,sort,config.staleAfterDays]);
  const pageCount=Math.max(1,Math.ceil(filtered.length/pageSize));
  const pageRecords=filtered.slice((page-1)*pageSize,page*pageSize);
  const selected=records.find((record)=>record.id===selectedId) || null;
  const counts=useMemo(()=>Object.keys(LABELS).reduce((result,key)=>({...result,[key]:records.filter((record)=>effectiveStatus(record,config.staleAfterDays)===key).length}),{}),[records,config.staleAfterDays]);

  function logEvent(record,action,detail) {
    setEvents((current)=>[{id:crypto.randomUUID(),recordId:record.id,action,detail,at:new Date().toISOString(),actor:role},...current]);
    setMessage(action+' recorded locally. This is not an official status update.');
  }
  function patchRecord(id,patch,action,detail='') {
    const current=records.find((record)=>record.id===id);
    if (!current) return;
    const next={...current,...patch};
    const errors=validate(next);
    if (errors.length) { setMessage(errors.join(' ')); return; }
    setRecords((items)=>items.map((record)=>record.id===id?next:record));
    logEvent(next,action,detail || 'Local preparation workspace event.');
    setDraft(null);
  }
  function saveDraft() {
    if (!draft) return;
    patchRecord(draft.id,draft,'Record edited','Fields changed in this browser session.');
  }
  function transition(nextStatus) {
    if (!selected) return;
    patchRecord(selected.id,{status:nextStatus},'Review state changed',LABELS[nextStatus]);
  }
  function queueForReview() {
    if (!selected) return;
    patchRecord(selected.id,{status:'in-review'},'Submitted to local review queue','No information was sent to an authority or server.');
  }
  function saveSession() {
    try { sessionStorage.setItem('pension-life-certificate-grievance-workbench',JSON.stringify({records,events})); setMessage('Local draft saved in this browser tab.'); }
    catch { setMessage('Browser storage is unavailable. Export a copy instead.'); }
  }
  function restoreSession() {
    try { const saved=JSON.parse(sessionStorage.getItem('pension-life-certificate-grievance-workbench')||'null'); if (!saved?.records) return setMessage('No local draft exists in this tab.'); setRecords(saved.records); setEvents(saved.events||[]); setMessage('Local draft restored.'); }
    catch { setMessage('The saved draft could not be read.'); }
  }
  function clearFilters() { setQuery(''); setStatus('all'); setCategory('all'); setJurisdiction('all'); setSort('priority'); setPage(1); }
  function markConflict() { if (selected) patchRecord(selected.id,{status:'conflicting'},'Conflict flagged','Needs human review of source provenance.'); }
  function withdraw() { if (selected) patchRecord(selected.id,{status:'withdrawn'},'Marked withdrawn','Check the issuing authority for a replacement notice.'); }
  return <main className="cwb-shell" aria-labelledby="cwb-title">
    <nav className="cwb-crumb">
  <Link to="/nsoc26-guides">All service guides</Link>
  <span aria-hidden="true">/</span>
  <span>Operational workbench</span>
  </nav>
    <header className="cwb-hero">
  <p className="cwb-kicker">Citizen information and evidence workspace</p>
  <h1 id="cwb-title">{guide.title}</h1>
  <p>{guide.summary}</p>
  <p className="cwb-caution">No live beneficiary data is connected. Seed rows are blank workflow prompts, not real cases or official decisions.</p>
  <div className="cwb-toolbar">
  <label>Workspace view<select value={role} onChange={(event)=>setRole(event.target.value)}>
  <option value="citizen">Citizen</option>
  <option value="reviewer">Information reviewer</option>
  <option value="administrator">Content administrator</option>
  </select>
  </label>
  <button type="button" className="cwb-secondary" onClick={()=>setShowGuide((value)=>!value)} aria-expanded={showGuide}>Workflow boundaries</button>
  </div>
  </header>
    {showGuide && <section className="cwb-panel">
  <h2>Safe workflow boundaries</h2>
  <p>Use public information only. Select the correct jurisdiction, attach an authoritative source, record publication and verification dates, and flag uncertain or conflicting content. This workspace does not authenticate a person, determine an individual entitlement or submit a claim.</p>
  <ul>
  <li>Citizen: discover public guidance and prepare questions.</li>
  <li>Reviewer: check provenance, freshness and duplicate prompts.</li>
  <li>Administrator: maintain public-source references and content lifecycle notes.</li>
  </ul>
  </section>}
    <section className="cwb-metrics" aria-label="Record status summary">{Object.entries(LABELS).map(([key,label])=>
  <article className="cwb-metric" key={key}>
  <span>{label}</span>
  <strong>{counts[key]||0}</strong>
  </article>)}</section>
    <section className="cwb-panel">
  <div className="cwb-heading">
  <div>
  <h2>Search and filter records</h2>
  <p>Find a workflow item by topic, authority role, source question or jurisdiction.</p>
  </div>
  <strong>{filtered.length} results</strong>
  </div>
  <div className="cwb-filters">
  <label>Search<input type="search" value={query} onChange={(e)=>{setQuery(e.target.value);
  setPage(1);}} placeholder="Search records" />
  </label>
  <label>Lifecycle<select value={status} onChange={(e)=>{setStatus(e.target.value);
  setPage(1);}}>
  <option value="all">All states</option>{Object.entries(LABELS).map(([key,label])=>
  <option key={key} value={key}>{label}</option>)}</select>
  </label>
  <label>Category<select value={category} onChange={(e)=>{setCategory(e.target.value);
  setPage(1);}}>
  <option value="all">All categories</option>{categories.map((value)=>
  <option key={value}>{value}</option>)}</select>
  </label>
  <label>Jurisdiction<select value={jurisdiction} onChange={(e)=>{setJurisdiction(e.target.value);
  setPage(1);}}>
  <option value="all">All jurisdictions</option>{jurisdictions.map((value)=>
  <option key={value}>{value}</option>)}</select>
  </label>
  <label>Sort<select value={sort} onChange={(e)=>setSort(e.target.value)}>
  <option value="priority">Priority</option>
  <option value="title">Title</option>
  <option value="status">Status</option>
  </select>
  </label>
  <button type="button" className="cwb-secondary" onClick={clearFilters}>Reset filters</button>
  </div>
      {pageRecords.length?<div className="cwb-list">{pageRecords.map((record)=>
  <button type="button" key={record.id} className={'cwb-row '+(selectedId===record.id?'selected':'')} onClick={()=>{setSelectedId(record.id);
  setDraft(null);}}>
  <span className="cwb-row-title">
  <strong>{record.title}</strong>
  <em>{LABELS[effectiveStatus(record,config.staleAfterDays)]}</em>
  </span>
  <span>{record.category} · {record.priority}</span>
  <small>{record.jurisdiction}</small>
  </button>)}</div>:<div className="cwb-empty">
  <h3>No matching items</h3>
  <p>Clear filters or try a broader search. Missing records are not inferred.</p>
  <button type="button" onClick={clearFilters}>Clear search</button>
  </div>}
      <div className="cwb-pages">
  <button type="button" disabled={page===1} onClick={()=>setPage((value)=>Math.max(1,value-1))}>Previous</button>
  <span>Page {page} of {pageCount}</span>
  <button type="button" disabled={page===pageCount} onClick={()=>setPage((value)=>Math.min(pageCount,value+1))}>Next</button>
  </div>
    </section>
    <section className="cwb-panel" aria-live="polite">
  <div className="cwb-heading">
  <div>
  <h2>Record detail and provenance</h2>
  <p>Review the evidence required before any item can be marked verified.</p>
  </div>{selected&&<button type="button" onClick={()=>setDraft({...selected})}>Edit local record</button>}</div>
      {selected?<>
  <h3>{selected.title}</h3>
  <p>{selected.description}</p>
  <dl className="cwb-detail-grid">
  <div>
  <dt>Jurisdiction</dt>
  <dd>{selected.jurisdiction}</dd>
  </div>
  <div>
  <dt>Responsible role</dt>
  <dd>{selected.responsibleRole}</dd>
  </div>
  <div>
  <dt>Evidence type</dt>
  <dd>{selected.evidenceType}</dd>
  </div>
  <div>
  <dt>Lifecycle</dt>
  <dd>{LABELS[effectiveStatus(selected,config.staleAfterDays)]}</dd>
  </div>
  <div>
  <dt>Published</dt>
  <dd>{selected.publicationDate||'Not supplied'}</dd>
  </div>
  <div>
  <dt>Last verified</dt>
  <dd>{selected.lastVerifiedAt||'Not verified'}</dd>
  </div>
  </dl>
  <p className="cwb-prompt">
  <strong>Review prompt:</strong> {selected.reviewPrompt}</p>
  <p className="cwb-risk">
  <strong>Risk boundary:</strong> {selected.riskNote}</p>{isHttp(selected.sourceUrl)?<a href={selected.sourceUrl} target="_blank" rel="noreferrer">Open cited source</a>:<p className="cwb-warning">No official source is attached. This item must remain unverified.</p>}
      {draft&&<div className="cwb-editor">
  <h3>Edit source record</h3>
  <label>Title<input value={draft.title} onChange={(e)=>setDraft({...draft,title:e.target.value})}/>
  </label>
  <label>Jurisdiction<input value={draft.jurisdiction} onChange={(e)=>setDraft({...draft,jurisdiction:e.target.value})}/>
  </label>
  <label>Official source URL<input type="url" value={draft.sourceUrl} onChange={(e)=>setDraft({...draft,sourceUrl:e.target.value})} placeholder="https://"/>
  </label>
  <label>Publication date<input type="date" value={draft.publicationDate} onChange={(e)=>setDraft({...draft,publicationDate:e.target.value})}/>
  </label>
  <label>Last-verified date<input type="date" value={draft.lastVerifiedAt} onChange={(e)=>setDraft({...draft,lastVerifiedAt:e.target.value})}/>
  </label>
  <div className="cwb-actions">
  <button type="button" onClick={saveDraft}>Save changes</button>
  <button type="button" className="cwb-secondary" onClick={()=>setDraft(null)}>Cancel</button>
  </div>
  </div>}</>:<p>Select a record to inspect its provenance.</p>}
    </section>
    {role!=='citizen'&&<section className="cwb-panel">
  <h2>Reviewer and administrator actions</h2>
  <p>All actions below affect this browser session only. They do not publish information or update government systems.</p>{selected&&<div className="cwb-actions">
  <button type="button" onClick={queueForReview}>Queue for review</button>
  <button type="button" className="cwb-secondary" onClick={markConflict}>Flag source conflict</button>
  <button type="button" className="cwb-secondary" onClick={withdraw}>Mark withdrawn</button>
  <label>Set lifecycle<select value={selected.status} onChange={(e)=>patchRecord(selected.id,{status:e.target.value},'Lifecycle changed',LABELS[e.target.value])}>{Object.entries(LABELS).map(([key,label])=>
  <option key={key} value={key}>{label}</option>)}</select>
  </label>
  </div>}<div className="cwb-actions">
  <button type="button" onClick={saveSession}>Save local draft</button>
  <button type="button" className="cwb-secondary" onClick={restoreSession}>Restore draft</button>
  <button type="button" className="cwb-secondary" onClick={()=>download('pension-life-certificate-grievance-workbench.csv',exportCsv(records),'text/csv;charset=utf-8')}>Export CSV</button>
  <button type="button" className="cwb-secondary" onClick={()=>download('pension-life-certificate-grievance-workbench-audit.json',JSON.stringify(events,null,2),'application/json')}>Export event notes</button>
  <button type="button" className="cwb-secondary" onClick={()=>window.print()}>Print view</button>
  </div>
  </section>}
    <section className="cwb-panel">
  <h2>Local event history</h2>
  <p>These notes are not an official audit trail and are not transmitted to Civic Help Setu servers.</p>{events.length?<ol className="cwb-events">{events.map((event)=>
  <li key={event.id}>
  <strong>{event.action}</strong>
  <span>{event.recordId} · {event.actor} · {new Date(event.at).toLocaleString()}</span>
  <small>{event.detail}</small>
  </li>)}</ol>:<p className="cwb-muted">No local events have been recorded.</p>}</section>
    <section className="cwb-panel">
  <h2>Official source discovery</h2>
  <ul>
  <li>
  <a href="https://services.india.gov.in/" target="_blank" rel="noreferrer">National Government Services Portal</a>
  </li>
  <li>
  <a href="https://www.india.gov.in/" target="_blank" rel="noreferrer">National Portal of India</a>
  </li>
  <li>
  <a href="https://pgportal.gov.in/" target="_blank" rel="noreferrer">CPGRAMS</a> — use only when the matter falls within its scope.</li>
  </ul>
  <p className="cwb-muted">These are discovery starting points, not confirmation of an individual scheme rule or beneficiary status.</p>
  </section>
    <p className="cwb-message" role="status">{message}</p>
  <footer className="cwb-footer">Independent information aid only. No government affiliation, individual status lookup, entitlement decision, claim submission or guaranteed outcome is provided.</footer>
  </main>;
}
