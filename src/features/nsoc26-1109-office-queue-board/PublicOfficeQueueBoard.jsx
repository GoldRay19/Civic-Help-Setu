import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock3,
  ExternalLink,
  MapPin,
  Printer,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  DEMO_OFFICES,
  buildPrintableChecklist,
  createVisitChecklist,
  filterOffices,
  getOfficeVisitorStatus,
  getQueueDisplay,
  getSourceFreshness,
  readVisitChecklists,
  saveVisitChecklists,
  toggleVisitTask,
} from './officeQueueBoardService';
import './PublicOfficeQueueBoard.css';

function StatusLine({ label, value }) {
  const display = value === 'yes'
    ? 'Confirmed present'
    : value === 'no'
      ? 'Reported absent'
      : 'Not verified';

  return (
    <div className="oqb-status-line">
      <dt>{label}</dt>
      <dd>{display}</dd>
    </div>
  );
}

function QueueStatus({ queue }) {
  return (
    <div className="oqb-queue-status">
      <p className="oqb-queue-detail">
        <AlertCircle size={16} aria-hidden="true"/>
        <span>{queue.detail}</span>
      </p>
      {(queue.waitingMinutes != null || queue.tokenPosition != null) && (
        <div className="oqb-live-values">
          {queue.waitingMinutes != null && (
            <div>
              <strong>{queue.waitingMinutes} min</strong>
              <small>Authority-reported waiting time</small>
            </div>
          )}
          {queue.tokenPosition != null && (
            <div>
              <strong>{queue.tokenPosition}</strong>
              <small>Authority-reported token position</small>
            </div>
          )}
        </div>
      )}
      {queue.updatedAt && <small className="oqb-feed-time">Feed updated {new Date(queue.updatedAt).toLocaleString()}</small>}
      {queue.sourceUrl && <a href={queue.sourceUrl} target="_blank" rel="noreferrer">Open authority feed <ExternalLink size={13}/></a>}
    </div>
  );
}

function OfficeCard({ office, onPrepare }) {
  const queue = getQueueDisplay(office.queueFeed);
  const source = getSourceFreshness(office.source);
  const visitor = getOfficeVisitorStatus(office);

  return (
    <article className="oqb-office-card">
      <header>
        <div>
          <small>{office.source.type === 'demo' ? 'Illustrative record' : 'Office record'}</small>
          <h3>{office.name}</h3>
          <p><MapPin size={14} aria-hidden="true"/> {office.locality} · {office.district || 'District unknown'}</p>
          <p className="oqb-address">{office.address || 'Address not verified'}</p>
        </div>
        <span className={'oqb-pill oqb-pill--' + queue.kind}>{queue.label}</span>
      </header>

      <QueueStatus queue={queue}/>

      <div className="oqb-facts">
        <div>
          <Clock3 size={15} aria-hidden="true"/>
          <span><strong>Office hours</strong>{visitor.hours}</span>
        </div>
        <div>
          <CalendarClock size={15} aria-hidden="true"/>
          <span><strong>Lunch / holiday notices</strong>{visitor.lunchClosure}; {visitor.holidayNotice}</span>
        </div>
      </div>

      <h4>Service counters</h4>
      <ul className="oqb-counter-list">
        {office.services.map((service) => (
          <li key={service.id}>
            <strong>{service.name}</strong>
            <p>{service.instructions}</p>
            <span>
              Token: {service.tokenRequired === 'yes' ? 'Required' : service.tokenRequired === 'no' ? 'Not required' : 'Confirm with office'}
              {' · '}
              Appointment: {service.appointmentRequired === 'yes' ? 'Required' : service.appointmentRequired === 'no' ? 'Not required' : 'Confirm with office'}
            </span>
            {service.appointmentUrl && /^https:\/\//i.test(service.appointmentUrl) && (
              <a href={service.appointmentUrl} target="_blank" rel="noreferrer">Official appointment link <ExternalLink size={13}/></a>
            )}
            <button type="button" onClick={() => onPrepare(office, service)}>Prepare visit checklist</button>
          </li>
        ))}
      </ul>

      <h4>Visitor accessibility</h4>
      <dl className="oqb-accessibility">
        <StatusLine label="Step-free entrance" value={visitor.accessibility.stepFree}/>
        <StatusLine label="Accessible toilet" value={visitor.accessibility.accessibleToilet}/>
        <StatusLine label="Seating" value={visitor.accessibility.seating}/>
        <StatusLine label="Help desk" value={visitor.accessibility.helpDesk}/>
        <StatusLine label="Accessible parking" value={visitor.accessibility.accessibleParking}/>
        <StatusLine label="Hearing support" value={visitor.accessibility.hearingSupport}/>
      </dl>

      <p className="oqb-source-state">
        <ShieldCheck size={15} aria-hidden="true"/>
        <span>{source.label}: {source.detail}</span>
      </p>
      {office.source.url && /^https:\/\//i.test(office.source.url) && (
        <a href={office.source.url} target="_blank" rel="noreferrer">Open office source <ExternalLink size={13}/></a>
      )}
      <p className="oqb-disclaimer">{office.disclaimer}</p>
    </article>
  );
}

export default function PublicOfficeQueueBoard() {
  const [query, setQuery] = useState('');
  const [district, setDistrict] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [checklists, setChecklists] = useState(() => readVisitChecklists());
  const [active, setActive] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const offices = useMemo(
    () => filterOffices(DEMO_OFFICES, query, { district, serviceId }),
    [query, district, serviceId],
  );

  const serviceOptions = useMemo(() => {
    const services = DEMO_OFFICES.flatMap((office) => office.services || []);
    return [...new Map(services.map((service) => [service.id, service])).values()];
  }, []);

  const prepare = (office, service) => {
    const saved = checklists.find((item) => item.officeId === office.id && item.serviceId === service.id);
    setActive({ office, service, checklistId: saved?.id || '' });
    setTasks(saved?.tasks || [
      { id: 'confirm-hours', label: 'Confirm office hours, lunch closure and holiday notices' },
      { id: 'confirm-token', label: 'Confirm token procedure and whether tokens are issued on arrival' },
      { id: 'confirm-appointment', label: 'Confirm whether an appointment is required' },
      ...service.documents.map((label, index) => ({ id: 'document-' + index, label: 'Check requirement: ' + label })),
      { id: 'access-needs', label: 'Confirm step-free access and visitor facilities if needed' },
      { id: 'travel-buffer', label: 'Plan travel time and retain the official contact details' },
    ]);
    setNotice('');
    setError('');
  };

  const updateTasks = (next) => {
    setTasks(next);
    if (!active) return;

    const result = createVisitChecklist(
      active.office.id,
      active.service.id,
      next,
      active.checklistId || undefined,
    );
    if (!result.ok) return;

    const existing = checklists.filter((item) => item.id !== result.checklist.id);
    const saved = [result.checklist, ...existing];
    setChecklists(saved);
    const storage = saveVisitChecklists(saved);
    if (!storage.ok) setError(storage.message);
  };

  const print = () => {
    if (!active) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      setError('The print window was blocked. Use your browser print command instead.');
      return;
    }
    printWindow.opener = null;
    const title = active.office.name.replace(/[&<>"]/g, '');
    const serviceName = active.service.name.replace(/[&<>"]/g, '');
    const list = tasks.map((task) => {
      const label = task.label.replace(/[&<>"]/g, '');
      return '<li>' + (task.done ? '☑ ' : '☐ ') + label + '</li>';
    }).join('');
    printWindow.document.write(
      '<!doctype html><html><head><title>Office visit checklist</title><meta charset="utf-8">' +
      '<style>body{font:16px system-ui;max-width:760px;margin:3rem auto;padding:0 1rem}li{margin:.7rem 0}</style>' +
      '</head><body><h1>' + title + '</h1><h2>' + serviceName + '</h2><ul>' + list +
      '</ul><p>Confirm details with the authority. This checklist does not reserve a token or appointment.</p>' +
      '<script>window.print()<\/script></body></html>',
    );
    printWindow.document.close();
  };

  const copy = async () => {
    if (!active) return;
    try {
      await navigator.clipboard.writeText(buildPrintableChecklist(active.office, active.service, tasks));
      setNotice('Checklist copied.');
      setError('');
    } catch {
      setError('Clipboard access is unavailable. Use Print checklist instead.');
    }
  };

  return (
    <main className="oqb-page">
      <header className="oqb-hero">
        <small>NSOC26 · Office visit planning</small>
        <h1>Local Government Office Queue and Token Information Board</h1>
        <p>
          Check service-counter instructions and prepare a visit checklist before travelling.
          Live queue information is shown only when a fresh authority feed is connected.
        </p>
        <div className="oqb-warning">
          <AlertCircle size={18} aria-hidden="true"/>
          <span>
            No live authority feed is connected in this version. Waiting times and token positions
            are unknown. The sample office details below are fictional placeholders, not real
            government information.
          </span>
        </div>
      </header>

      <section className="oqb-panel" aria-labelledby="oqb-directory-title">
        <div className="oqb-panel-heading">
          <div><small>Office and service lookup</small><h2 id="oqb-directory-title">Office information</h2></div>
          <span>{offices.length} result(s)</span>
        </div>

        <div className="oqb-filter-grid">
          <label className="oqb-search">
            Search office, locality or service
            <span><Search size={15} aria-hidden="true"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Enter office, locality or service"/></span>
          </label>
          <label>
            District
            <input value={district} onChange={(event) => setDistrict(event.target.value)} placeholder="All districts"/>
          </label>
          <label>
            Service counter
            <select value={serviceId} onChange={(event) => setServiceId(event.target.value)}>
              <option value="">All services</option>
              {serviceOptions.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
            </select>
          </label>
        </div>

        {offices.length ? (
          <div className="oqb-office-grid">
            {offices.map((office) => (
              <OfficeCard key={office.id} office={office} onPrepare={prepare}/>
            ))}
          </div>
        ) : (
          <p className="oqb-empty" role="status">No matching office information. Try another search.</p>
        )}
      </section>

      {active && (
        <section className="oqb-panel oqb-checklist" aria-labelledby="oqb-checklist-title">
          <div className="oqb-panel-heading">
            <div>
              <small>Personal visit preparation</small>
              <h2 id="oqb-checklist-title">{active.service.name}</h2>
              <p>{active.office.name}</p>
            </div>
            <button type="button" className="oqb-button oqb-button--secondary" onClick={() => setActive(null)}>Close</button>
          </div>
          <p>Mark items as you verify them. The checklist is stored only in this browser.</p>
          <ul>
            {tasks.map((task) => (
              <li key={task.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={Boolean(task.done)}
                    onChange={(event) => updateTasks(tasks.map((item) => item.id === task.id ? { ...item, done: event.target.checked } : item))}
                  />
                  <span>{task.label}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="oqb-actions">
            <button type="button" onClick={print}><Printer size={16} aria-hidden="true"/> Print checklist</button>
            <button type="button" className="oqb-button oqb-button--secondary" onClick={copy}>Copy checklist</button>
          </div>
          {error && <p role="alert" className="oqb-error">{error}</p>}
          {notice && <p role="status" className="oqb-success">{notice}</p>}
        </section>
      )}

      <footer className="oqb-footer">
        <CheckCircle2 size={18} aria-hidden="true"/>
        <p>
          Do not treat an office listing as a token booking. Confirm requirements through the
          official authority before travelling. Queue estimates are never generated from static
          guidance or citizen anecdotes.
        </p>
      </footer>
    </main>
  );
}
