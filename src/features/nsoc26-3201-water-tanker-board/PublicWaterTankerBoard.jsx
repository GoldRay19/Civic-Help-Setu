import { useMemo, useState } from 'react';
import { AlertCircle, CalendarClock, ClipboardList, Droplets, Info, MapPin, Search, ShieldCheck, Truck } from 'lucide-react';
import { createMissedTripReport, DEMO_TANKER_TRIPS, displayDeliveryEvidence, filterTankerTrips, getTripStatusLabel, readMissedTripReports, saveMissedTripReports, TRIP_STATES } from './waterTankerDispatchService';
import './PublicWaterTankerBoard.css';

const STATUS_LABELS = { planned: 'Planned', dispatched: 'Dispatched', delayed: 'Delayed', unverified: 'Unverified', completed: 'Completed', cancelled: 'Cancelled' };

function TripCard({ trip, onReport }) {
  const delivery = displayDeliveryEvidence(trip);
  return <article className="wtb-trip">
    <header><div><small>Schedule record · revision {trip.revision}</small><h3>{trip.ward}</h3><p><MapPin size={14} aria-hidden="true"/> {trip.serviceArea}</p></div><span className={`wtb-state wtb-state--${trip.status}`}>{STATUS_LABELS[trip.status]}</span></header>
    <div className="wtb-window"><CalendarClock size={17} aria-hidden="true"/><div><strong>Planned dispatch window</strong><span>{trip.plannedWindow}</span><small>{trip.scheduledFor}</small></div></div>
    <p className="wtb-status-explainer"><Info size={15} aria-hidden="true"/>{getTripStatusLabel(trip.status)}</p>
    <dl><div><dt>Responsible department</dt><dd>{trip.department || 'Not published'}</dd></div><div><dt>Delivery quantity</dt><dd>{delivery.label}</dd></div><div><dt>Dispatch evidence</dt><dd>{delivery.supported ? delivery.detail : 'No linked dispatch record'}</dd></div><div><dt>Official source</dt><dd>{trip.source?.url ? <a href={trip.source.url} target="_blank" rel="noreferrer">{trip.source.label}</a> : trip.source?.label || 'Not published'}</dd></div></dl>
    {trip.note && <p className="wtb-note">{trip.note}</p>}
    <button type="button" onClick={() => onReport(trip.id)}>Report missed / delayed trip</button>
  </article>;
}

export default function PublicWaterTankerBoard() {
  const [reports, setReports] = useState(() => readMissedTripReports());
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [date, setDate] = useState('');
  const [activeTrip, setActiveTrip] = useState('');
  const [issue, setIssue] = useState('missed');
  const [locality, setLocality] = useState('');
  const [observedAt, setObservedAt] = useState(new Date().toISOString().slice(0, 16));
  const [details, setDetails] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const trips = useMemo(() => filterTankerTrips(DEMO_TANKER_TRIPS, { query, status, date }), [query, status, date]);

  const submit = (event) => {
    event.preventDefault();
    const result = createMissedTripReport({ tripId: activeTrip, issue, locality, observedAt, details });
    if (!result.ok) { setError(result.error || result.message); return; }
    const next = [result.report, ...reports];
    const saved = saveMissedTripReports(next);
    setReports(next);
    setActiveTrip('');
    setLocality('');
    setDetails('');
    setError(saved.ok ? '' : saved.message);
    setNotice('Report saved as pending review. It does not alter the official schedule or claim a delivery amount.');
  };

  return <main className="wtb-page">
    <header className="wtb-hero"><small>NSOC26 · Municipal water supply</small><h1>Public Drinking-Water Tanker Dispatch Schedule and Delivery-Receipt Board</h1><p>Review planned service windows and separate schedule notices from dispatch evidence and resident observations.</p><div className="wtb-warning"><AlertCircle size={18} aria-hidden="true"/><span>The entries shown are fictional demonstration records. No municipal schedule, live tanker feed or delivery receipt is connected. Arrival time and delivered quantity are therefore unknown.</span></div></header>
    <section className="wtb-panel" aria-labelledby="wtb-heading"><div className="wtb-heading"><div><small>Ward-level dispatch view</small><h2 id="wtb-heading">Tanker schedule records</h2></div><span>{trips.length} result(s)</span></div>
      <div className="wtb-filters"><label>Search ward or service area<span><Search size={15} aria-hidden="true"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search ward / locality"/></span></label><label>Dispatch status<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{TRIP_STATES.map((value) => <option key={value} value={value}>{STATUS_LABELS[value]}</option>)}</select></label><label>Schedule date<input type="date" value={date} onChange={(event) => setDate(event.target.value)}/></label></div>
      <div className="wtb-legend"><span><i className="wtb-dot wtb-dot--planned"/> Planned</span><span><i className="wtb-dot wtb-dot--dispatched"/> Dispatched</span><span><i className="wtb-dot wtb-dot--delayed"/> Delayed</span><span><i className="wtb-dot wtb-dot--unverified"/> Unverified</span></div>
      {trips.length ? <div className="wtb-grid">{trips.map((trip) => <TripCard key={trip.id} trip={trip} onReport={setActiveTrip}/>)}</div> : <p className="wtb-empty" role="status">No matching schedule records. Clear the filters or try another date.</p>}
    </section>
    <section className="wtb-panel wtb-guidance"><div className="wtb-heading"><div><small>Resident guidance</small><h2>Requesting emergency tanker service</h2></div><Truck size={22} aria-hidden="true"/></div><p>Emergency tanker eligibility, response times and request channels vary by local authority. Use the official municipal water-supply control room, ward office or published service portal for your jurisdiction. This board does not dispatch vehicles and does not have a verified emergency contact for the demonstration records.</p><ol><li>Check the official municipal notice for the affected service area.</li><li>Use the authority's published emergency request channel and retain its acknowledgement number.</li><li>Share only the locality or ward needed by the authority; avoid posting household phone numbers or exact private addresses on public reports.</li><li>Ask the authority to confirm whether a trip is scheduled, dispatched, delayed or cancelled.</li></ol></section>
    {activeTrip && <section className="wtb-panel" aria-labelledby="wtb-report-heading"><div className="wtb-heading"><div><small>Community observation</small><h2 id="wtb-report-heading">Report a missed or delayed trip</h2></div><button className="wtb-secondary" type="button" onClick={() => setActiveTrip('')}>Close</button></div><form className="wtb-form" onSubmit={submit}><label>Report category<select value={issue} onChange={(event) => setIssue(event.target.value)}><option value="missed">Scheduled trip did not arrive</option><option value="late">Trip arrived later than planned</option><option value="partial-delivery">Delivery appeared incomplete</option><option value="other">Other observation</option></select></label><label>Ward / neighbourhood / public landmark only<input value={locality} onChange={(event) => setLocality(event.target.value)} maxLength={80} placeholder="Example: Ward 12, near public library"/></label><label>Observed date and time<input type="datetime-local" value={observedAt} onChange={(event) => setObservedAt(event.target.value)}/></label><label>Details (optional, max 300 characters)<textarea rows={3} maxLength={300} value={details} onChange={(event) => setDetails(event.target.value)}/></label><p className="wtb-privacy">Do not enter a phone number, household number, street address or other private household details. Reports are stored in this browser and marked pending review.</p>{error&&<p className="wtb-error" role="alert">{error}</p>}<button type="submit">Save missed-trip report</button></form></section>}
    {notice&&<p role="status" className="wtb-success">{notice}</p>}
    <footer className="wtb-footer"><ShieldCheck size={18} aria-hidden="true"/><p>Schedule states are not arrival promises. Delivery quantity is displayed only when a dispatch record contains an attributable record ID, timestamp and source. Resident reports never rewrite official dispatch data.</p><Droplets size={18} aria-hidden="true"/></footer>
  </main>;
}
