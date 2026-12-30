import { useMemo, useRef, useState } from 'react';
import {
  auditEmergencyDirectory, summarizeAudit, filterAuditRecords, validateDirectoryDraft,
  buildAuditCsv, buildAuditJson, parseAuditImport,
} from './emergencyDirectoryAuditEngine';
import './EmergencyResponseDirectoryAuditWorkspace.css';

const SAMPLE = [
  { id: 'sample-01', service: 'District emergency control room', category: 'Control room', jurisdiction: 'Example district', authority: 'Example district disaster management authority', source: 'https://example.gov.in/control-room', verifiedAt: '2026-12-10', reviewBy: '2027-01-10', status: 'published', notes: 'Synthetic demonstration record only.' },
  { id: 'sample-02', service: 'Temporary relief shelter directory', category: 'Shelter', jurisdiction: 'Example district', authority: '', source: 'https://example.gov.in/shelters', verifiedAt: '2026-10-01', reviewBy: '2026-11-01', status: 'published', notes: 'Synthetic record with missing ownership and an overdue review.' },
  { id: 'sample-03', service: 'Public emergency transport desk', category: 'Transport', jurisdiction: 'Example block', authority: 'Example district transport office', source: 'http://invalid.example/desk', verifiedAt: '', reviewBy: '', status: 'draft', notes: 'Synthetic record with an insecure source and missing dates.' },
  { id: 'sample-04', service: 'District emergency control room', category: 'Control room', jurisdiction: 'Example district', authority: 'Example district disaster management authority', source: 'https://example.gov.in/control-room', verifiedAt: '2026-12-10', reviewBy: '2027-01-10', status: 'published', notes: 'Synthetic duplicate used to demonstrate duplicate detection.' },
];

const EMPTY = { service: '', category: '', jurisdiction: '', authority: '', source: '', verifiedAt: '', reviewBy: '', status: 'draft', notes: '' };
function downloadFile(filename, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function EmergencyResponseDirectoryAuditWorkspace() {
  const [records, setRecords] = useState(SAMPLE);
  const [query, setQuery] = useState('');
  const [quality, setQuality] = useState('all');
  const [category, setCategory] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState(EMPTY);
  const [formErrors, setFormErrors] = useState([]);
  const [message, setMessage] = useState('');
  const [activity, setActivity] = useState([]);
  const [showImport, setShowImport] = useState(false);
  const [showDocs, setShowDocs] = useState(false);
  const fileInput = useRef(null);
  const audited = useMemo(() => auditEmergencyDirectory(records), [records]);
  const summary = summarizeAudit(audited);
  const visible = filterAuditRecords(audited, { query, quality, category, status: statusFilter });
  const categories = [...new Set(records.map((record) => record.category).filter(Boolean))].sort();

  function startNew() { setSelected(null); setDraft(EMPTY); setFormErrors([]); setMessage(''); }
  function startEdit(record) { setSelected(record.id); setDraft({ ...record }); setFormErrors([]); setMessage(''); }
  function updateDraft(key, value) { setDraft((current) => ({ ...current, [key]: value })); }
  function saveDraft(event) {
    event.preventDefault();
    const validation = validateDirectoryDraft({ ...draft, id: selected || 'local-' + Date.now() }, records);
    setFormErrors(validation.errors);
    if (!validation.valid) { setMessage('Resolve blocking errors before saving this local draft.'); return; }
    const id = selected || 'local-' + Date.now();
    const saved = { ...draft, id };
    setRecords((current) => selected ? current.map((record) => record.id === selected ? saved : record) : [...current, saved]);
    setActivity((current) => [{ id: current.length + 1, record: id, action: selected ? 'Updated a local draft' : 'Added a local draft', at: new Date().toLocaleString() }, ...current]);
    setSelected(id); setDraft(saved); setMessage(validation.warnings.length ? validation.warnings.map((item) => item.message).join(' ') : 'Saved in this page session only.');
  }
  function removeRecord(id) {
    setRecords((current) => current.filter((record) => record.id !== id));
    setActivity((current) => [{ id: current.length + 1, record: id, action: 'Removed from this local sample session', at: new Date().toLocaleString() }, ...current]);
    if (selected === id) startNew();
  }
  function importFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) { setMessage('Import file exceeds the 1 MB limit.'); event.target.value = ''; return; }
    const reader = new FileReader();
    reader.onload = () => {
      const result = parseAuditImport(String(reader.result || ''));
      if (!result.valid) { setMessage(result.error); return; }
      setRecords((current) => [...current, ...result.records.map((record, index) => ({ ...EMPTY, ...record, id: record.id || 'import-' + index }))]);
      setMessage('Imported ' + result.records.length + ' records into this page session. Review every source before publication.');
      setShowImport(false);
    };
    reader.onerror = () => setMessage('The selected file could not be read.');
    reader.readAsText(file);
    event.target.value = '';
  }
  function recordActivity(record) {
    setActivity((current) => [{ id: current.length + 1, record: record.id, action: 'Reviewer opened the record for independent source confirmation', at: new Date().toLocaleString() }, ...current]);
  }

  return <main className="erda-shell">
    <header className="erda-header"><p className="erda-kicker">Emergency response · directory governance</p><h2>Service directory data quality and authority audit</h2><p>Audit the evidence behind emergency-service listings before a public directory relies on them. The tool distinguishes data-format checks from actual authority verification.</p>
      <aside className="erda-warning" role="note"><strong>Demonstration workspace only.</strong> All bundled records are synthetic and are not real emergency contacts or service availability. Records and activity are held in this browser session; there is no authenticated role control, live source feed or durable official audit trail.</aside>
    </header>

    <section className="erda-metrics" aria-label="Audit summary">
      {Object.entries({ 'Total records': summary.total, 'Blocked': summary.blocked, 'Needs review': summary.needsReview, 'Reviewed format': summary.reviewed, 'Possible duplicates': summary.duplicates, 'Overdue reviews': summary.overdue, 'Stale verification': summary.stale }).map(([label, value]) => <article key={label}><span>{label}</span><strong>{value}</strong></article>)}
    </section>

    <section className="erda-panel">
      <div className="erda-panel-title"><div><h3>Directory records</h3><p>Search by service, authority, location or source. A clean automated result is not proof that a source is genuine.</p></div><div className="erda-actions"><button type="button" onClick={() => downloadFile('emergency-directory-audit.csv', buildAuditCsv(visible), 'text/csv;charset=utf-8')}>Export CSV</button><button type="button" className="erda-secondary" onClick={() => downloadFile('emergency-directory-audit.json', buildAuditJson(audited), 'application/json')}>Export JSON</button><button type="button" className="erda-secondary" onClick={startNew}>Add record</button></div></div>
      <div className="erda-filters"><label>Search<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Service, authority or area" /></label><label>Quality<select value={quality} onChange={(event) => setQuality(event.target.value)}><option value="all">All quality states</option><option value="blocked">Blocked</option><option value="needs-review">Needs review</option><option value="reviewed">No automated findings</option></select></label><label>Category<select value={category} onChange={(event) => setCategory(event.target.value)}><option value="all">All categories</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></label><label>Publication status<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">All statuses</option>{['draft', 'published', 'withdrawn', 'unavailable', 'unknown'].map((item) => <option key={item}>{item}</option>)}</select></label></div>
      {visible.length === 0 ? <p className="erda-empty" role="status">No records match these filters. Clear a filter or broaden the search.</p> : <div className="erda-grid">{visible.map((record) => <article className="erda-record" key={record.id}><div className="erda-record-head"><div><span>{record.category || 'Uncategorised'}</span><h4>{record.service}</h4><small>{record.jurisdiction} · {record.id}</small></div><b className={'erda-pill erda-pill-' + record.quality}>{record.quality}</b></div>
        <dl><div><dt>Responsible authority</dt><dd>{record.authority || 'Not recorded'}</dd></div><div><dt>Source URL</dt><dd>{record.source || 'Not recorded'}</dd></div><div><dt>Last verified</dt><dd>{record.verifiedAt || 'Not recorded'}</dd></div><div><dt>Next review</dt><dd>{record.reviewBy || 'Not recorded'}</dd></div><div><dt>Publication status</dt><dd>{record.status}</dd></div></dl>
        {record.findings.length > 0 && <ul className="erda-findings">{record.findings.map((item) => <li key={item.code}>{item.message}</li>)}</ul>}
        <div className="erda-record-actions"><button type="button" onClick={() => { startEdit(record); recordActivity(record); }}>Review / edit</button><button type="button" className="erda-secondary" onClick={() => removeRecord(record.id)}>Remove local record</button></div>
      </article>)}</div>}
    </section>

    <section className="erda-panel" aria-labelledby="erda-editor-title"><div className="erda-panel-title"><div><h3 id="erda-editor-title">{selected ? 'Edit local record' : 'Add a directory record'}</h3><p>Saving changes this page session only; it does not publish or verify an emergency listing.</p></div></div>
      <form className="erda-editor" onSubmit={saveDraft} noValidate>
        <label>Service name<input required value={draft.service} onChange={(event) => updateDraft('service', event.target.value)} /></label>
        <label>Category<input required value={draft.category} onChange={(event) => updateDraft('category', event.target.value)} placeholder="Control room, shelter, transport…" /></label>
        <label>Jurisdiction<input required value={draft.jurisdiction} onChange={(event) => updateDraft('jurisdiction', event.target.value)} /></label>
        <label>Responsible authority<input required value={draft.authority} onChange={(event) => updateDraft('authority', event.target.value)} /></label>
        <label>Official source URL<input type="url" value={draft.source} onChange={(event) => updateDraft('source', event.target.value)} placeholder="https://…" /></label>
        <label>Last verified<input type="date" value={draft.verifiedAt} onChange={(event) => updateDraft('verifiedAt', event.target.value)} /></label>
        <label>Review by<input type="date" value={draft.reviewBy} onChange={(event) => updateDraft('reviewBy', event.target.value)} /></label>
        <label>Publication status<select value={draft.status} onChange={(event) => updateDraft('status', event.target.value)}>{['draft', 'published', 'withdrawn', 'unavailable', 'unknown'].map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="erda-wide">Internal review note (no personal data)<textarea maxLength="500" rows="3" value={draft.notes} onChange={(event) => updateDraft('notes', event.target.value)} /></label>
        <div className="erda-wide erda-actions"><button type="submit">Save local record</button><button type="button" className="erda-secondary" onClick={startNew}>Clear editor</button></div>
      </form>
      {formErrors.length > 0 && <ul className="erda-findings" role="alert">{formErrors.map((item) => <li key={item.code}>{item.message}</li>)}</ul>}
      <p className="erda-status" role="status" aria-live="polite">{message}</p>
    </section>

    <section className="erda-panel"><div className="erda-panel-title"><div><h3>Import a review snapshot</h3><p>JSON import is local only and limited to 500 records / 1 MB. Imported data is untrusted and must be reviewed.</p></div><button type="button" className="erda-secondary" onClick={() => setShowImport((value) => !value)}>{showImport ? 'Hide import' : 'Show import'}</button></div>
      {showImport && <div className="erda-import"><input ref={fileInput} type="file" accept=".json,application/json" onChange={importFile} aria-label="Choose JSON audit snapshot" /><button type="button" onClick={() => fileInput.current?.click()}>Choose JSON file</button></div>}
    </section>

    <section className="erda-panel"><div className="erda-panel-title"><div><h3>Session activity preview</h3><p>This is not an official audit log and is cleared when the page session ends.</p></div><button type="button" className="erda-secondary" onClick={() => setActivity([])}>Clear activity</button></div>
      {activity.length ? <ol className="erda-activity">{activity.map((event) => <li key={event.id}><strong>{event.record}</strong> — {event.action}<time>{event.at}</time></li>)}</ol> : <p className="erda-empty">No local review activity yet.</p>}
    </section>

    <section className="erda-panel"><button type="button" className="erda-secondary" onClick={() => setShowDocs((value) => !value)}>{showDocs ? 'Hide' : 'Show'} data governance and review rules</button>
      {showDocs && <div className="erda-governance"><h3>Review before publication</h3><ol><li>Confirm the service name and responsible authority from an authoritative source.</li><li>Confirm the exact jurisdiction and whether a neighbouring authority also owns part of the service.</li><li>Open the source link; HTTPS is only a format check, not proof of government ownership.</li><li>Record when the source was checked and schedule a future review.</li><li>Withdraw or mark a listing unavailable when the authority withdraws it or the source cannot be confirmed.</li><li>Keep the correction history and reviewer identity in an authenticated backend before production use.</li></ol><p>Never invent emergency phone numbers, live availability, response times or local office contacts.</p></div>}
    </section>
    <footer className="erda-footer">Synthetic records only · no live directory feed · no server-side publication · no authenticated reviewer roles.</footer>
  </main>;
}
