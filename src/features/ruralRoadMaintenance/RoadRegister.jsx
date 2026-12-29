import { useState } from 'react';
import { istDay } from '../../services/issue2356ScholarshipAlertService';
import { INDIAN_STATES_AND_UTS } from '../../data/jurisdictions';
import { observationKinds, roadKinds } from './catalog';
import { createDocument, validRoadRecord } from './model';

const blank = { segmentId: '', name: '', state: '', district: '', block: '', ownerClaim: '', ownerSourceTitle: '', ownerSourceUrl: '' };
const docBlank = { id: '', kind: 'contract', title: '', url: '', authorityId: '', authorityName: '', jurisdiction: '',
  published: '', effectiveFrom: '', effectiveTo: '', eventDate: '', checksum: '' };
const slug = value => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90);
const makeId = () => globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);

function SegmentForm({ add, day }) {
  const [form, setForm] = useState(blank);
  const [message, setMessage] = useState('');
  function submit(e) {
    e.preventDefault();
    const record = { ...form, id: [form.state, form.district, form.segmentId].map(slug).join('-'),
      segmentId: form.segmentId.trim(), createdOn: day, version: 1, documents: [], observations: [],
      provenance: 'user-transcribed-public-record', publication: 'private-draft' };
    if (!validRoadRecord(record, { today: day })) return setMessage('Check the required fields, public segment reference and HTTPS source URL.');
    if (!add(record)) return setMessage('That state, district and segment reference is already in this register.');
    setForm(blank); setMessage('Private record added. The transcription remains unverified.');
  }
  const field = (key, label) => <label>{label}<input required maxLength={180} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} /></label>;
  return <form onSubmit={submit}>
    <h3>Start a private road segment record</h3>
    <p>Transcribe the segment ID and road owner from an official document. Adding a link does not verify the transcription.</p>
    <div className="rr-grid">
      {field('segmentId','Published road or segment ID')}
      {field('name','Road name as published')}
      <label>State or union territory<select required value={form.state} onChange={e => setForm({ ...form, state: e.target.value })}>
        <option value="">Choose jurisdiction</option>{INDIAN_STATES_AND_UTS.map(s => <option key={s}>{s}</option>)}</select></label>
      {field('district','District')}{field('block','Block or broad locality')}
      {field('ownerClaim','Road owner shown in source')}{field('ownerSourceTitle','Ownership source title')}
      {field('ownerSourceUrl','Ownership source HTTPS URL')}
    </div><button>Add private record</button><p role="status">{message}</p>
  </form>;
}

function DocumentForm({ record, update, day }) {
  const [open, setOpen] = useState(false); const [form, setForm] = useState(docBlank); const [message, setMessage] = useState('');
  if (!open) return <button className="rr-secondary" onClick={() => setOpen(true)}>Add contract, maintenance schedule, inspection or access notice</button>;
  function submit(e) {
    e.preventDefault();
    const prior = record.documents.filter(d => d.id === form.id).sort((a,b) => b.version-a.version)[0];
    const doc = createDocument(form, form.id.trim(), day, (prior?.version || 0) + 1);
    if (!doc) return setMessage('Check identifier, HTTPS source, dates and optional SHA-256 format.');
    update({ ...record, version: record.version + 1, documents: [...record.documents, doc] });
    setForm(docBlank); setMessage('Version added as a user transcription. Earlier versions remain in the chronology.');
  }
  return <form onSubmit={submit}><h4>Add a sourced document version</h4>
    <p>Reuse the same identifier for a later version, correction or replacement.</p>
    <div className="rr-grid">
      <label>Stable document ID<input required value={form.id} onChange={e => setForm({ ...form,id:e.target.value })} /></label>
      <label>Document category<select value={form.kind} onChange={e => setForm({ ...form,kind:e.target.value })}>{roadKinds.map(k => <option key={k}>{k}</option>)}</select></label>
      {['title','url','authorityName','authorityId','jurisdiction'].map(k => <label key={k}>{({title:'Document title',url:'Source HTTPS URL',authorityName:'Issuing authority',authorityId:'Authority ID',jurisdiction:'Jurisdiction'})[k]}<input required maxLength={260} value={form[k]} onChange={e => setForm({ ...form,[k]:e.target.value })} /></label>)}
      {['published','effectiveFrom','effectiveTo','eventDate'].map(k => <label key={k}>{k === 'eventDate' ? 'Notice or event date' : k + ' date'}<input type="date" required={k==='eventDate'} value={form[k]} onChange={e => setForm({ ...form,[k]:e.target.value })} /></label>)}
      <label>SHA-256 checksum, if available<input maxLength={71} value={form.checksum} placeholder="sha256: and 64 hexadecimal characters" onChange={e => setForm({ ...form,checksum:e.target.value })} /></label>
    </div><button>Add document version</button><button type="button" className="rr-secondary" onClick={() => setOpen(false)}>Cancel</button>
    <p role="status">{message}</p>
  </form>;
}

function ObservationForm({ record, update, day }) {
  const [kind,setKind]=useState('surface');const [date,setDate]=useState('');const [message,setMessage]=useState('');
  function submit(e) {
    e.preventDefault();
    if (!date || date > day) return setMessage('Choose an observation date up to today.');
    update({ ...record,version:record.version+1,observations:[...record.observations,
      { id:'observation-'+makeId(),kind,observedOn:date,status:'reported',provenance:'community-observation',publication:'private-unverified' }] });
    setDate('');setMessage('Private observation added. It is not an official inspection or safety finding.');
  }
  return <form onSubmit={submit}><h4>Record a private observation</h4><div className="rr-grid">
    <label>Observation category<select value={kind} onChange={e=>setKind(e.target.value)}>{observationKinds.map(k=><option key={k}>{k}</option>)}</select></label>
    <label>Date observed<input type="date" required max={day} value={date} onChange={e=>setDate(e.target.value)} /></label>
  </div><p>No free-text narrative, exact coordinates, names or image uploads. Observation remains private and unverified.</p>
    <button>Add observation</button><p role="status">{message}</p>
  </form>;
}

function exportRecord(record, day) {
  const file = JSON.stringify({ schemaVersion:1,exportedOn:day,
    disclaimer:'Private user transcription and observations. Not an official record, safety rating or verified finding.',
    record:{...record,publication:'private-export'} },null,2);
  const url=URL.createObjectURL(new Blob([file],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='rural-road-record.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function RecordCard({ record, update, remove, day }) {
  const [consent,setConsent]=useState(false);
  const timeline=[...record.documents.map(d=>({date:d.eventDate,label:d.kind,title:d.title,url:d.url,version:d.version,
      authority:d.authorityName,jurisdiction:d.jurisdiction,published:d.published,effectiveFrom:d.effectiveFrom,
      effectiveTo:d.effectiveTo,checked:d.checked,retrievedAt:d.retrievedAt,checksum:d.checksum})),
    ...record.observations.map(o=>({date:o.observedOn,label:'Community observation · private/unverified',title:o.kind,url:null,version:null}))]
    .sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title));
  return <article className={'rr-record'+(consent?' rr-printable':'')}>
    <small>Private draft · user-transcribed road data · not authority-verified</small>
    <h3>{record.name} · {record.segmentId}</h3>
    <p>{record.state} · {record.district} · {record.block} · Owner stated in source: {record.ownerClaim}</p>
    <p>Ownership source entered by user · <a href={record.ownerSourceUrl} target="_blank" rel="noopener noreferrer">{record.ownerSourceTitle}</a></p>
    <h4>Road document and observation timeline</h4>
    {timeline.length?<ol>{timeline.map((x,i)=><li key={i}><time dateTime={x.date}>{x.date}</time> · {x.label} · {x.title} {x.version&&'· v'+x.version} {x.url&&<a href={x.url} target="_blank" rel="noopener noreferrer">Source ↗</a>}
      {x.url&&<p>Authority: {x.authority} · Jurisdiction: {x.jurisdiction} · Published: {x.published||'Unavailable'} · Effective: {x.effectiveFrom||'Unavailable'} to {x.effectiveTo||'Unavailable'} · Retrieved: {x.retrievedAt} · Last checked: {x.checked} · SHA-256: {x.checksum||'Unavailable'}</p>}
    </li>)}</ol>:<p>No timeline events yet.</p>}
    <DocumentForm record={record} update={update} day={day} /><ObservationForm record={record} update={update} day={day} />
    <label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} /> I reviewed this private export and its source references.</label>
    <button disabled={!consent} onClick={()=>exportRecord(record,day)}>Export reviewed record</button>
    <button disabled={!consent} onClick={()=>window.print()}>Print reviewed record</button>
    <button className="rr-secondary" onClick={remove}>Delete private record</button>
  </article>;
}

export default function RoadRegister() {
  const day=istDay(new Date());const [records,setRecords]=useState([]);
  const add=record=>{if(records.some(r=>r.id===record.id))return false;setRecords([...records,record]);return true;};
  const update=next=>setRecords(old=>old.map(r=>r.id===next.id?next:r));
  return <section aria-labelledby="rr-register"><h2 id="rr-register">Private road segment register</h2>
    <p>Drafts stay in page memory until you export or delete them. Nothing is submitted automatically.</p>
    <SegmentForm add={add} day={day} />
    {records.length?records.map(record=><RecordCard key={record.id} record={record} update={update} day={day}
      remove={()=>setRecords(old=>old.filter(r=>r.id!==record.id))} />):<p>No road segments entered. The directory has no verified district-level segment dataset.</p>}
  </section>;
}
