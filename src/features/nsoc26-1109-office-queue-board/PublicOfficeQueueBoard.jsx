import { useMemo, useState } from 'react';
import { AlertCircle, CalendarClock, CheckCircle2, ClipboardCheck, Clock3, ExternalLink, MapPin, Printer, Search, ShieldCheck } from 'lucide-react';
import { DEMO_OFFICES, buildPrintableChecklist, createVisitChecklist, filterOffices, getQueueDisplay, getSourceFreshness, readVisitChecklists, saveVisitChecklists, toggleVisitTask } from './officeQueueBoardService';
import './PublicOfficeQueueBoard.css';

function StatusLine({ label, value }) {
  const display = value === 'yes' ? 'Confirmed present' : value === 'no' ? 'Reported absent' : 'Not verified';
  return <div className="oqb-status-line"><dt>{label}</dt><dd>{display}</dd></div>;
}

function OfficeCard({ office, onPrepare }) {
  const queue = getQueueDisplay(office.queueFeed);
  const source = getSourceFreshness(office.source);
  return <article className="oqb-office-card">
    <header><div><small>{office.source.type === 'demo' ? 'Illustrative record' : 'Office record'}</small><h3>{office.name}</h3><p><MapPin size={14} aria-hidden="true" /> {office.locality}</p></div><span className={`oqb-pill oqb-pill--${queue.kind}`}>{queue.label}</span></header>
    <p className="oqb-queue-detail"><AlertCircle size={16} aria-hidden="true" /> {queue.detail}</p>
    <div className="oqb-facts"><div><Clock3 size={15} aria-hidden="true" /><span><strong>Office hours</strong>{office.hours}</span></div><div><CalendarClock size={15} aria-hidden="true" /><span><strong>Lunch / holiday notices</strong>{office.lunchClosure}; {office.holidayNotice}</span></div></div>
    <h4>Service counters</h4>
    <ul className="oqb-counter-list">{office.services.map((service) => <li key={service.id}><strong>{service.name}</strong><p>{service.instructions}</p><span>Token: {service.tokenRequired === 'yes' ? 'Required' : service.tokenRequired === 'no' ? 'Not required' : 'Confirm with office'} · Appointment: {service.appointmentRequired === 'yes' ? 'Required' : service.appointmentRequired === 'no' ? 'Not required' : 'Confirm with office'}</span><button type="button" onClick={() => onPrepare(office, service)}>Prepare visit checklist</button></li>)}</ul>
    <h4>Visitor accessibility</h4><dl className="oqb-accessibility"><StatusLine label="Step-free entrance" value={office.accessibility.stepFree}/><StatusLine label="Accessible toilet" value={office.accessibility.accessibleToilet}/><StatusLine label="Seating" value={office.accessibility.seating}/><StatusLine label="Help desk" value={office.accessibility.helpDesk}/></dl>
    <p className="oqb-source-state"><ShieldCheck size={15} aria-hidden="true"/> {source.label}: {source.detail}</p>
    {office.appointmentUrl && <a href={office.appointmentUrl} target="_blank" rel="noreferrer">Official appointment portal <ExternalLink size={13} aria-hidden="true"/></a>}
    <p className="oqb-disclaimer">{office.disclaimer}</p>
  </article>;
}

export default function PublicOfficeQueueBoard() {
  const [query, setQuery] = useState('');
  const [checklists, setChecklists] = useState(() => readVisitChecklists());
  const [active, setActive] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const offices = useMemo(() => filterOffices(DEMO_OFFICES, query), [query]);

  const prepare = (office, service) => {
    const saved = checklists.find((item) => item.officeId === office.id && item.serviceId === service.id);
    setActive({ office, service, checklistId: saved?.id || '' });
    setTasks(saved?.tasks || [
      { id: 'confirm-hours', label: 'Confirm office hours, lunch closure and holiday notices' },
      { id: 'confirm-token', label: 'Confirm token procedure and whether tokens are issued on arrival' },
      { id: 'confirm-appointment', label: 'Confirm whether an appointment is required' },
      ...service.documents.map((label, index) => ({ id: `document-${index}`, label: `Check requirement: ${label}` })),
      { id: 'access-needs', label: 'Confirm step-free access and visitor facilities if needed' },
      { id: 'travel-buffer', label: 'Plan travel time and retain the official contact details' },
    ]);
    setNotice('');
    setError('');
  };

  const updateTasks = (next) => {
    setTasks(next);
    if (!active) return;
    const result = createVisitChecklist(active.office.id, active.service.id, next, active.checklistId || undefined);
    if (!result.ok) return;
    const existing = checklists.filter((item) => item.id !== result.checklist.id);
    const saved = [result.checklist, ...existing];
    setChecklists(saved);
    const storage = saveVisitChecklists(saved);
    if (!storage.ok) setError(storage.message);
  };

  const print = () => {
    const text = buildPrintableChecklist(active.office, active.service, tasks);
    const printWindow = window.open('', '_blank', 'noopener,noreferrer');
    if (!printWindow) { setError('The print window was blocked. Use your browser print command instead.'); return; }
    printWindow.document.write(`<!doctype html><html><head><title>Office visit checklist</title><meta charset="utf-8"><style>body{font:16px system-ui;max-width:760px;margin:3rem auto;padding:0 1rem}li{margin:.7rem 0}</style></head><body><h1>${active.office.name.replace(/[&<>"]/g, '')}</h1><h2>${active.service.name.replace(/[&<>"]/g, '')}</h2><ul>${tasks.map((task) => `<li>${task.done ? '☑' : '☐'} ${task.label.replace(/[&<>"]/g, '')}</li>`).join('')}</ul><p>Confirm details with the authority. This checklist does not reserve a token or appointment.</p><script>window.print()<\/script></body></html>`);
    printWindow.document.close();
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(buildPrintableChecklist(active.office, active.service, tasks)); setNotice('Checklist copied.'); }
    catch { setError('Clipboard access is unavailable. Use Print checklist instead.'); }
  };

  return <main className="oqb-page">
    <header className="oqb-hero"><small>NSOC26 · Office visit planning</small><h1>Local Government Office Queue and Token Information Board</h1><p>Check service-counter instructions and prepare a visit checklist before travelling. Live queue information is shown only when a fresh authority feed is connected.</p><div className="oqb-warning"><AlertCircle size={18} aria-hidden="true"/><span>No live authority feed is connected in this version. Waiting times and token positions are unknown. The sample office details below are fictional placeholders, not real government information.</span></div></header>
    <section className="oqb-panel" aria-labelledby="oqb-directory-title"><div className="oqb-panel-heading"><div><small>Office and service lookup</small><h2 id="oqb-directory-title">Office information</h2></div><span>{offices.length} result(s)</span></div><label className="oqb-search">Search office, locality or service<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Enter office, locality or service"/></label>
      {offices.length ? <div className="oqb-office-grid">{offices.map((office) => <OfficeCard key={office.id} office={office} onPrepare={prepare}/>)}</div> : <p className="oqb-empty" role="status">No matching office information. Try another search.</p>}
    </section>
    {active && <section className="oqb-panel oqb-checklist" aria-labelledby="oqb-checklist-title"><div className="oqb-panel-heading"><div><small>Personal visit preparation</small><h2 id="oqb-checklist-title">{active.service.name}</h2><p>{active.office.name}</p></div><button type="button" className="oqb-button oqb-button--secondary" onClick={() => setActive(null)}>Close</button></div><p>Mark items as you verify them. The checklist is stored only in this browser.</p><ul>{tasks.map((task) => <li key={task.id}><label><input type="checkbox" checked={Boolean(task.done)} onChange={(event) => updateTasks(tasks.map((item) => item.id === task.id ? { ...item, done: event.target.checked } : item))}/><span>{task.label}</span></label></li>)}</ul><div className="oqb-actions"><button type="button" onClick={print}><Printer size={16} aria-hidden="true"/> Print checklist</button><button type="button" className="oqb-button oqb-button--secondary" onClick={copy}>Copy checklist</button></div>{error && <p role="alert" className="oqb-error">{error}</p>}{notice && <p role="status" className="oqb-success">{notice}</p>}</section>}
    <footer className="oqb-footer"><CheckCircle2 size={18} aria-hidden="true"/><p>Do not treat an office listing as a token booking. Confirm requirements through the official authority before travelling. Queue estimates are never generated from static guidance or citizen anecdotes.</p></footer>
  </main>;
}
