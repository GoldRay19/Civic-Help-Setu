import { useMemo, useState } from 'react';
import { Accessibility, CalendarClock, ClipboardCopy, ExternalLink, MapPin, ShieldCheck } from 'lucide-react';
import {
  ACCESS_NEEDS,
  ACCESS_SERVICES,
  buildAccessibleJourney,
  buildAssistanceRequestDraft,
  filterAccessServices,
  getAccessPrivacyNotice,
  getAccessScopeNotice,
  getAccessSourceFreshness,
  getTransportDestination,
  TRANSPORT_DESTINATIONS,
  TRANSPORT_MODES,
} from './foreignPublicTransportAccessService';
import './ForeignPublicTransportAccessGuide.css';

function Field({ label, children }) {
  return <label className="fptag-field"><span>{label}</span>{children}</label>;
}

export default function ForeignPublicTransportAccessGuide() {
  const [destinationId, setDestinationId] = useState('london-uk');
  const [need, setNeed] = useState('wheelchair');
  const [mode, setMode] = useState('rail');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('tfl-turn-up-go');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [journey, setJourney] = useState(null);
  const [request, setRequest] = useState('');
  const [draft, setDraft] = useState('');
  const [feedback, setFeedback] = useState('');

  const filters = { destinationId, need, mode, query };
  const services = useMemo(() => filterAccessServices(filters), [destinationId, need, mode, query]);
  const selected = services.find((service) => service.id === selectedId) || null;

  const resetFilters = () => {
    setDestinationId('all');
    setNeed('all');
    setMode('all');
    setQuery('');
  };

  const generateJourney = (event) => {
    event.preventDefault();
    const result = buildAccessibleJourney({ destinationId, need, mode, start, end });
    if (!result.ok) {
      setFeedback(result.errors.join(' '));
      setJourney(null);
      return;
    }
    setJourney(result.request);
    setFeedback('Journey checklist prepared. No trip or assistance booking has been made.');
  };

  const prepareRequest = () => {
    const result = buildAssistanceRequestDraft({ destinationId, request });
    if (!result.ok) {
      setFeedback(result.errors.join(' '));
      setDraft('');
      return;
    }
    setDraft(result.draft);
    setFeedback('Request wording prepared only. Send it through the operator’s official channel.');
  };

  const copyDraft = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      setFeedback('Assistance request copied. It has not been sent.');
    } catch {
      setFeedback('Copy is unavailable. Select and copy the request manually.');
    }
  };

  return (
    <main className="fptag-page">
      <header className="fptag-hero">
        <div className="fptag-kicker"><Accessibility size={16}/> NSOC26 · Accessible international travel</div>
        <h1>Foreign Public Transport Accessibility and Assistance Booking Guide</h1>
        <p>Find official accessible public transport services, step-free journey information, station assistance and specialised paratransit routes in selected cities. Check visitor eligibility and booking requirements before relying on a service.</p>
        <div className="fptag-notice"><ShieldCheck size={18}/><p>{getAccessPrivacyNotice()}</p></div>
        <div className="fptag-scope"><MapPin size={17}/><p>{getAccessScopeNotice()}</p></div>
      </header>

      <section className="fptag-panel">
        <div className="fptag-heading"><div><small>Find local assistance</small><h2>Filter by destination and access need</h2></div></div>
        <div className="fptag-filters">
          <Field label="Destination city"><select value={destinationId} onChange={(event) => { setDestinationId(event.target.value); setSelectedId(''); setJourney(null); }}>{<option value="all">All listed cities</option>}{TRANSPORT_DESTINATIONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
          <Field label="Access need"><select value={need} onChange={(event) => setNeed(event.target.value)}><option value="all">All access needs</option>{ACCESS_NEEDS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
          <Field label="Transport mode"><select value={mode} onChange={(event) => setMode(event.target.value)}><option value="all">All modes</option>{TRANSPORT_MODES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
          <Field label="Search operator"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try Wheel-Trans, TfL, Access-A-Ride..."/></Field>
        </div>
        <div className="fptag-result-bar"><strong>{services.length} matching services</strong><button type="button" onClick={resetFilters}>Clear filters</button></div>
        {services.length === 0 && <div className="fptag-empty"><strong>No matching service found</strong><p>Try another access need or city. A missing listing does not mean accessible transport is unavailable.</p></div>}
        {services.length > 0 && <div className="fptag-card-grid">{services.map((service) => {
          const place = getTransportDestination(service.destinationId);
          const freshness = getAccessSourceFreshness(service);
          return <article className={selected?.id === service.id ? 'fptag-card fptag-card--active' : 'fptag-card'} key={service.id}>
            <div className="fptag-card-meta"><span>{place.label}</span><span className={'fptag-freshness fptag-freshness--' + freshness.state}>{freshness.label}</span></div>
            <h3>{service.provider}</h3><p>{service.service}</p>
            <button type="button" onClick={() => setSelectedId(service.id)} aria-pressed={selected?.id === service.id}>{selected?.id === service.id ? 'Selected service' : 'View assistance details'}</button>
          </article>;
        })}</div>}
      </section>

      {selected && <section className="fptag-panel">
        <div className="fptag-heading"><div><small>Official transport operator guidance</small><h2>{selected.service}</h2></div><Accessibility size={22}/></div>
        <div className="fptag-source-meta"><strong>{selected.provider}</strong><span>Last reviewed: {selected.lastVerified}</span><span className={'fptag-freshness fptag-freshness--' + getAccessSourceFreshness(selected).state}>{getAccessSourceFreshness(selected).label}</span></div>
        <h3>Official information</h3>
        <ul className="fptag-guidance">{selected.officialGuidance.map((item) => <li key={item}>{item}</li>)}</ul>
        <h3>Visitor and practical guidance</h3>
        <ul className="fptag-guidance">{selected.practicalGuidance.map((item) => <li key={item}>{item}</li>)}</ul>
        <div className="fptag-time"><CalendarClock size={16}/><p><strong>Advance booking:</strong> {selected.advanceBooking}</p></div>
        <div className="fptag-time"><CalendarClock size={16}/><p>{selected.timeSensitiveReason}</p></div>
        <h3>Official next steps</h3>
        <div className="fptag-links">{selected.nextSteps.map((item) => <a href={item.url} target="_blank" rel="noreferrer" key={item.url}>{item.label} <ExternalLink size={13}/></a>)}</div>
      </section>}

      <section className="fptag-panel">
        <div className="fptag-heading"><div><small>Trip preparation</small><h2>Create an accessible journey checklist</h2></div></div>
        <p className="fptag-muted">Enter general station or neighbourhood names only. Do not include your home address or booking reference.</p>
        <form className="fptag-form" onSubmit={generateJourney}>
          <div className="fptag-form-grid">
            <Field label="Starting station / area"><input value={start} onChange={(event) => setStart(event.target.value)} maxLength={100} required placeholder="e.g. King's Cross"/></Field>
            <Field label="Destination station / area"><input value={end} onChange={(event) => setEnd(event.target.value)} maxLength={100} required placeholder="e.g. Westminster"/></Field>
          </div>
          <button type="submit" className="fptag-primary">Generate access checklist</button>
        </form>
        {journey && <div className="fptag-journey"><div className="fptag-journey-top"><strong>{journey.start} → {journey.end}</strong><span>Planning only — not a booking</span></div><ol className="fptag-guidance">{journey.steps.map((item) => <li key={item}>{item}</li>)}</ol></div>}
      </section>

      <section className="fptag-panel">
        <div className="fptag-heading"><div><small>Request support</small><h2>Prepare a message to the transport operator</h2></div></div>
        <Field label="Describe the assistance required (non-sensitive)"><textarea rows={2} maxLength={300} value={request} onChange={(event) => setRequest(event.target.value)} placeholder="e.g. Please confirm step-free access at the interchange and whether staff can assist with boarding."/></Field>
        <button type="button" className="fptag-primary" onClick={prepareRequest}>Prepare assistance request</button>
        {draft && <div className="fptag-draft"><pre>{draft}</pre><button type="button" onClick={copyDraft}><ClipboardCopy size={15}/> Copy request</button></div>}
        {feedback && <p className="fptag-feedback" role="status">{feedback}</p>}
      </section>

      <footer className="fptag-footer"><ShieldCheck size={18}/><p>This guide does not reserve transport, determine disability eligibility or guarantee an accessible route. Confirm current facilities, visitor eligibility, booking windows and alternatives directly with the local operator before travelling.</p></footer>
    </main>
  );
}
