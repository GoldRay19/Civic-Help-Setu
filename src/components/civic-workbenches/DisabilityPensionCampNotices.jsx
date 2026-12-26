import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import './disability-pension-camp-notices.css';

const STATUS_LABELS = { 'needs-source': 'Needs an official source', 'in-review': 'Under review', verified: 'Source verified', stale: 'Needs re-check', conflicting: 'Conflicting information', withdrawn: 'Withdrawn / superseded' };
const PAGE_SIZE = 8;
const safeDate = (value) => { const parsed = value ? new Date(value) : null; return parsed && !Number.isNaN(parsed.valueOf()) ? parsed : null; };
const isWebUrl = (value) => { try { const url = new URL(value); return ['https:','http:'].includes(url.protocol); } catch { return false; } };
const ageInDays = (value) => { const date = safeDate(value); return date ? Math.floor((Date.now() - date.getTime()) / 86400000) : Infinity; };
const escapeCsv = (value) => '"' + String(value ?? '').replaceAll('"','""') + '"';

function buildCsv(rows) {
  const columns = ['title','category','jurisdiction','status','priority','sourceUrl','publishedAt','lastVerifiedAt','verificationQuestion'];
  return [columns.join(','), ...rows.map((row) => columns.map((key) => escapeCsv(row[key])).join(','))].join('\\n');
}
  function downloadFile(name, text, type = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = name; anchor.click(); URL.revokeObjectURL(url);
}
  function validateRecord(record) {
  const errors = [];
  if (!record.title?.trim()) errors.push('Add a clear notice title.');
  if (!record.jurisdiction?.trim() || record.jurisdiction === 'Select State / UT and district') errors.push('Select a real State / UT and district.');
  if (record.status === 'verified' && !isWebUrl(record.sourceUrl)) errors.push('A verified item must have an http(s) source URL.');
  if (record.status === 'verified' && !safeDate(record.lastVerifiedAt)) errors.push('A verified item needs a last-verified date.');
  return errors;
}
  function statusFor(record, staleAfterDays) {
  if (record.status === 'verified' && ageInDays(record.lastVerifiedAt) > staleAfterDays) return 'stale';
  return record.status || 'needs-source';
}

export default function DisabilityPensionCampNotices({ guide }) {
  const config = guide.workbench;
  const [records, setRecords] = useState(config.records.map((record) => ({ ...record })));
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [priority, setPriority] = useState('all');
  const [sort, setSort] = useState('priority');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(config.records[0]?.id || '');
  const [draft, setDraft] = useState(null);
  const [events, setEvents] = useState([]);
  const [message, setMessage] = useState('');
  const [showReviewer, setShowReviewer] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const categories = useMemo(() => [...new Set(records.map((item) => item.category))].sort(), [records]);
  const visible = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return records.filter((record) => {
      const matchesText = !normalized || [record.title,record.description,record.category,record.jurisdiction,record.verificationQuestion].join(' ').toLowerCase().includes(normalized);
      const matchesStatus = status === 'all' || statusFor(record, config.staleAfterDays) === status;
      const matchesCategory = category === 'all' || record.category === category;
      const matchesPriority = priority === 'all' || record.priority === priority;
      return matchesText && matchesStatus && matchesCategory && matchesPriority;
    }).sort((a,b) => sort === 'title' ? a.title.localeCompare(b.title) : sort === 'status' ? statusFor(a,config.staleAfterDays).localeCompare(statusFor(b,config.staleAfterDays)) : ['time-sensitive','important','normal'].indexOf(a.priority)-['time-sensitive','important','normal'].indexOf(b.priority));
  }, [records, query, status, category, priority, sort, config.staleAfterDays]);
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const pageRows = visible.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE);
  const selected = records.find((record) => record.id === selectedId) || null;
  const counts = useMemo(() => Object.keys(STATUS_LABELS).reduce((result,key) => ({...result,[key]:records.filter((item)=>statusFor(item,config.staleAfterDays)===key).length}),{}), [records,config.staleAfterDays]);

  function updateRecord(id, patch, action) {
    setRecords((current) => current.map((record) => record.id === id ? { ...record, ...patch } : record));
    setEvents((current) => [{ id: crypto.randomUUID(), recordId: id, action, at: new Date().toISOString(), note: 'Local workspace event; not an official government status.' }, ...current]);
    setMessage(action + ' recorded in this browser session.');
  }
  function beginEdit(record) { setDraft({ ...record }); setSelectedId(record.id); }
  function saveDraft() {
    if (!draft) return;
    const errors = validateRecord(draft);
    if (errors.length) { setMessage(errors.join(' ')); return; }
    updateRecord(draft.id, draft, 'Record updated'); setDraft(null);
  }
  function changeStatus(record, nextStatus) {
    const next = { ...record, status: nextStatus };
    const errors = validateRecord(next);
    if (errors.length) { setMessage(errors.join(' ')); return; }
    updateRecord(record.id, { status: nextStatus }, 'Status changed to ' + STATUS_LABELS[nextStatus]);
  }
  function saveLocalDraft() {
    try { sessionStorage.setItem('disability-pension-camp-notices-draft', JSON.stringify({ records, events })); setMessage('Draft saved in this browser tab only.'); }
    catch { setMessage('Browser storage is unavailable. Copy or export your notes instead.'); }
  }
  function restoreLocalDraft() {
    try { const saved = JSON.parse(sessionStorage.getItem('disability-pension-camp-notices-draft') || 'null'); if (saved?.records) { setRecords(saved.records); setEvents(saved.events || []); setMessage('Local draft restored.'); } else setMessage('No saved draft was found in this tab.'); }
    catch { setMessage('Saved draft could not be read.'); }
  }
  function resetFilters() { setQuery(''); setStatus('all'); setCategory('all'); setPriority('all'); setSort('priority'); setPage(1); }
  return <main className="dpc-workbench" aria-labelledby="dpc-title">
    <div className="dpc-breadcrumb">
  <Link to="/nsoc26-guides">All service guides</Link>
  <span aria-hidden="true">/</span>
  <span>Camp notice directory</span>
  </div>
    <header className="dpc-hero">
  <p className="dpc-eyebrow">District information workspace</p>
  <h1 id="dpc-title">{guide.title}</h1>
  <p>{guide.summary}</p>
  <div className="dpc-hero-actions">
  <button type="button" onClick={() => setShowHelp((value)=>!value)} aria-expanded={showHelp}>How to use this directory</button>
  <button type="button" className="dpc-button-secondary" onClick={() => setShowReviewer((value)=>!value)} aria-expanded={showReviewer}>Reviewer tools</button>
  </div>
  </header>
    {showHelp && <section className="dpc-panel" aria-label="Directory guidance">
  <h2>Use official notices, not assumptions</h2>
  <p>Choose the district, locate a current notice on an official department website, and record its URL and verification date. Seed rows are prompts only; they are not real camps, schedules or eligibility decisions.</p>
  <p>Do not enter Aadhaar numbers, medical records, bank details, OTPs or other sensitive personal information.</p>
  </section>}
    <section className="dpc-stat-grid" aria-label="Directory status summary">{Object.entries(STATUS_LABELS).map(([key,label])=>
  <article className="dpc-stat" key={key}>
  <span>{label}</span>
  <strong>{counts[key] || 0}</strong>
  </article>)}</section>
    <section className="dpc-panel">
  <div className="dpc-section-heading">
  <div>
  <h2>Find a notice or preparation prompt</h2>
  <p>Search across title, category, jurisdiction and verification questions.</p>
  </div>
  <span className="dpc-result-count">{visible.length} results</span>
  </div>
      <div className="dpc-filters">
  <label>Search<input type="search" value={query} onChange={(event)=>{setQuery(event.target.value);
  setPage(1);}} placeholder="Search camp, district or service" />
  </label>
  <label>Source status<select value={status} onChange={(event)=>{setStatus(event.target.value);
  setPage(1);}}>
  <option value="all">All statuses</option>{Object.entries(STATUS_LABELS).map(([key,label])=>
  <option key={key} value={key}>{label}</option>)}</select>
  </label>
  <label>Category<select value={category} onChange={(event)=>{setCategory(event.target.value);
  setPage(1);}}>
  <option value="all">All categories</option>{categories.map((item)=>
  <option key={item}>{item}</option>)}</select>
  </label>
  <label>Priority<select value={priority} onChange={(event)=>{setPriority(event.target.value);
  setPage(1);}}>
  <option value="all">All priorities</option>
  <option value="time-sensitive">Time-sensitive</option>
  <option value="important">Important</option>
  <option value="normal">Normal</option>
  </select>
  </label>
  <label>Sort by<select value={sort} onChange={(event)=>setSort(event.target.value)}>
  <option value="priority">Priority</option>
  <option value="title">Title</option>
  <option value="status">Status</option>
  </select>
  </label>
  <button type="button" className="dpc-button-secondary" onClick={resetFilters}>Clear filters</button>
  </div>
      {pageRows.length ? <div className="dpc-record-list">{pageRows.map((record)=>
  <button type="button" className={'dpc-record '+(selectedId===record.id?'is-selected':'')} key={record.id} onClick={()=>{setSelectedId(record.id);
  setDraft(null);}}>
  <span className="dpc-record-top">
  <strong>{record.title}</strong>
  <span className={'dpc-status dpc-status-'+statusFor(record,config.staleAfterDays)}>{STATUS_LABELS[statusFor(record,config.staleAfterDays)]}</span>
  </span>
  <span>{record.category} · {record.jurisdiction}</span>
  <small>{record.description}</small>
  </button>)}</div> : <div className="dpc-empty">
  <h3>No matching records</h3>
  <p>Try another search term or clear one of the filters. Unavailable information is not guessed.</p>
  <button type="button" onClick={resetFilters}>Reset search</button>
  </div>}
      <div className="dpc-pagination">
  <button type="button" disabled={page<=1} onClick={()=>setPage((value)=>Math.max(1,value-1))}>Previous</button>
  <span>Page {page} of {pageCount}</span>
  <button type="button" disabled={page>=pageCount} onClick={()=>setPage((value)=>Math.min(pageCount,value+1))}>Next</button>
  </div>
    </section>
    <section className="dpc-panel" aria-live="polite">
  <div className="dpc-section-heading">
  <div>
  <h2>Selected record</h2>
  <p>Source attribution and review state are shown separately from general guidance.</p>
  </div>{selected && <button type="button" onClick={()=>beginEdit(selected)}>Edit local record</button>}</div>
      {selected ? <>
  <h3>{selected.title}</h3>
  <p>{selected.description}</p>
  <dl className="dpc-details">
  <div>
  <dt>Category</dt>
  <dd>{selected.category}</dd>
  </div>
  <div>
  <dt>Jurisdiction</dt>
  <dd>{selected.jurisdiction}</dd>
  </div>
  <div>
  <dt>Priority</dt>
  <dd>{selected.priority}</dd>
  </div>
  <div>
  <dt>Current state</dt>
  <dd>{STATUS_LABELS[statusFor(selected,config.staleAfterDays)]}</dd>
  </div>
  <div>
  <dt>Published</dt>
  <dd>{selected.publishedAt || 'Not supplied'}</dd>
  </div>
  <div>
  <dt>Last verified</dt>
  <dd>{selected.lastVerifiedAt || 'Not verified'}</dd>
  </div>
  </dl>
  <p className="dpc-verification-question">
  <strong>Verification question:</strong> {selected.verificationQuestion}</p>{isWebUrl(selected.sourceUrl)?<p>
  <a href={selected.sourceUrl} target="_blank" rel="noreferrer">Open cited source</a>
  </p>:<p className="dpc-warning">No official source URL is attached. Treat this item as unverified.</p>}
      {draft && <div className="dpc-edit-form">
  <h3>Edit preparation record</h3>
  <label>Title<input value={draft.title} onChange={(e)=>setDraft({...draft,title:e.target.value})}/>
  </label>
  <label>Jurisdiction<input value={draft.jurisdiction} onChange={(e)=>setDraft({...draft,jurisdiction:e.target.value})}/>
  </label>
  <label>Source URL<input type="url" value={draft.sourceUrl} onChange={(e)=>setDraft({...draft,sourceUrl:e.target.value})} placeholder="https:// official department URL"/>
  </label>
  <label>Publication date<input type="date" value={draft.publishedAt} onChange={(e)=>setDraft({...draft,publishedAt:e.target.value})}/>
  </label>
  <label>Last verified date<input type="date" value={draft.lastVerifiedAt} onChange={(e)=>setDraft({...draft,lastVerifiedAt:e.target.value})}/>
  </label>
  <div className="dpc-actions">
  <button type="button" onClick={saveDraft}>Save record</button>
  <button type="button" className="dpc-button-secondary" onClick={()=>setDraft(null)}>Cancel</button>
  </div>
  </div>}
      </> : <p>Select a row to see its source and verification details.</p>}
    </section>
    {showReviewer && <section className="dpc-panel">
  <h2>Review and maintenance controls</h2>
  <p>These controls update this local session only. They do not publish a notice or alter an official record.</p>{selected && <div className="dpc-review-actions">
  <label>Set review state<select value={selected.status} onChange={(e)=>changeStatus(selected,e.target.value)}>{Object.entries(STATUS_LABELS).map(([key,label])=>
  <option key={key} value={key}>{label}</option>)}</select>
  </label>
  <button type="button" onClick={()=>updateRecord(selected.id,{status:'in-review'},'Sent to review queue')}>Queue for review</button>
  <button type="button" onClick={()=>updateRecord(selected.id,{status:'conflicting'},'Flagged conflicting information')}>Flag conflict</button>
  </div>}<div className="dpc-actions">
  <button type="button" onClick={saveLocalDraft}>Save local draft</button>
  <button type="button" className="dpc-button-secondary" onClick={restoreLocalDraft}>Restore local draft</button>
  <button type="button" className="dpc-button-secondary" onClick={()=>downloadFile('disability-pension-camp-directory.csv',buildCsv(records),'text/csv;charset=utf-8')}>Export directory CSV</button>
  <button type="button" className="dpc-button-secondary" onClick={()=>window.print()}>Print summary</button>
  </div>
  </section>}
    <section className="dpc-panel">
  <h2>Audit and source history</h2>
  <p>Events are local notes with timestamps, not an official government audit trail.</p>{events.length ? <ol className="dpc-event-list">{events.map((event)=>
  <li key={event.id}>
  <strong>{event.action}</strong>
  <span>{event.recordId} · {new Date(event.at).toLocaleString()}</span>
  <small>{event.note}</small>
  </li>)}</ol> : <p className="dpc-muted">No local changes recorded in this session.</p>}</section>
    <section className="dpc-panel">
  <h2>Official source discovery</h2>
  <ul>
  <li>
  <a href="https://services.india.gov.in/" target="_blank" rel="noreferrer">National Government Services Portal</a> — starting point for locating public services.</li>
  <li>
  <a href="https://www.india.gov.in/" target="_blank" rel="noreferrer">National Portal of India</a> — discover official State / UT and department websites.</li>
  </ul>
  <p className="dpc-muted">These portals are discovery starting points, not confirmation of a specific district camp or current schedule.</p>
  </section>
    <p className="dpc-live-message" role="status">{message}</p>
  <footer className="dpc-disclaimer">Civic Help Setu is an independent information aid. It is not a government department, does not determine pension eligibility and does not submit applications. Verify every date, venue and requirement with the issuing authority.</footer>
  </main>;
}
