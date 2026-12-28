import { useMemo, useState } from 'react';
import { CalendarClock, ClipboardCopy, ExternalLink, PawPrint, Plane, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  ANIMAL_TRAVEL_TYPES,
  buildAirlineRequestDraft,
  buildServiceAnimalJourney,
  getServiceAnimalChecklist,
  getServiceAnimalPrivacyNotice,
  getServiceAnimalSourceFreshness,
  getServiceAnimalSources,
  getServiceAnimalSafetyNotice,
  TRAVEL_DESTINATIONS,
  TRAVEL_MODES,
} from './serviceAnimalTravelService';
import './InternationalServiceAnimalTravelGuide.css';

function Field({ label, children }) {
  return <label className="isatg-field"><span>{label}</span>{children}</label>;
}

export default function InternationalServiceAnimalTravelGuide() {
  const [destinationId, setDestinationId] = useState('us');
  const [animalType, setAnimalType] = useState('trained-service-dog');
  const [travelMode, setTravelMode] = useState('air');
  const [journey, setJourney] = useState(null);
  const [route, setRoute] = useState('');
  const [draft, setDraft] = useState('');
  const [feedback, setFeedback] = useState('');
  const [showChecklist, setShowChecklist] = useState(false);

  const sources = useMemo(() => getServiceAnimalSources(destinationId), [destinationId]);

  const generateJourney = (event) => {
    event.preventDefault();
    const result = buildServiceAnimalJourney({ destinationId, animalType, travelMode });
    if (!result.ok) {
      setFeedback(result.errors.join(' '));
      setJourney(null);
      return;
    }
    setJourney(result.journey);
    setFeedback('Checklist generated. Confirm entry rules and carrier accommodation independently.');
  };

  const prepareDraft = () => {
    const result = buildAirlineRequestDraft({ destinationId, animalType, route });
    if (!result.ok) {
      setFeedback(result.errors.join(' '));
      setDraft('');
      return;
    }
    setDraft(result.draft);
    setFeedback('Airline inquiry prepared only. It has not been sent and no booking has been made.');
  };

  const copyDraft = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      setFeedback('Airline inquiry copied. It has not been sent.');
    } catch {
      setFeedback('Copy is unavailable. Select and copy the draft manually.');
    }
  };

  return (
    <main className="isatg-page">
      <header className="isatg-hero">
        <div className="isatg-kicker"><PawPrint size={16}/> NSOC26 · Accessible international travel</div>
        <h1>International Service Animal Entry and Travel Documentation Guide</h1>
        <p>Prepare for international travel with a trained service or assistance animal by checking airline accommodation, destination animal-health entry rules, transit requirements and airport assistance separately.</p>
        <div className="isatg-notice"><ShieldCheck size={18}/><p>{getServiceAnimalPrivacyNotice()}</p></div>
        <div className="isatg-safety"><ShieldAlert size={18}/><p>{getServiceAnimalSafetyNotice()}</p></div>
      </header>

      <section className="isatg-panel">
        <div className="isatg-heading"><div><small>Plan the itinerary</small><h2>Choose destination and animal category</h2></div><Plane size={22}/></div>
        <form className="isatg-form" onSubmit={generateJourney}>
          <div className="isatg-form-grid">
            <Field label="Destination / return country"><select value={destinationId} onChange={(event) => { setDestinationId(event.target.value); setJourney(null); setDraft(''); }}>{TRAVEL_DESTINATIONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
            <Field label="Animal category"><select value={animalType} onChange={(event) => { setAnimalType(event.target.value); setJourney(null); setDraft(''); }}>{ANIMAL_TRAVEL_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
            <Field label="Travel mode"><select value={travelMode} onChange={(event) => { setTravelMode(event.target.value); setJourney(null); }}>{TRAVEL_MODES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
          </div>
          <button type="submit" className="isatg-primary">Generate travel preparation checklist</button>
        </form>
        {journey && <div className="isatg-journey" aria-live="polite">
          <div className="isatg-journey-top"><div><small>Preparation route</small><h3>{journey.destination.label} · {journey.animalType}</h3></div><span>Not an entry approval</span></div>
          <ol className="isatg-steps">{journey.steps.map((item) => <li key={item}>{item}</li>)}</ol>
          <p className="isatg-muted">{journey.notice}</p>
        </div>}
        {feedback && <p className="isatg-feedback" role="status">{feedback}</p>}
      </section>

      <section className="isatg-panel">
        <div className="isatg-heading"><div><small>Government source directory</small><h2>Official entry and accessibility guidance</h2></div></div>
        <p className="isatg-muted">The sources below cover different parts of the journey. Airline cabin acceptance, disability accommodation and animal-health border clearance are separate approvals.</p>
        <div className="isatg-source-grid">{sources.map((source) => <article key={source.id}>
          <div className="isatg-source-top"><strong>{source.title}</strong><span className={'isatg-freshness isatg-freshness--' + getServiceAnimalSourceFreshness(source).state}>{getServiceAnimalSourceFreshness(source).label}</span></div>
          <small>{source.authority} · Last reviewed {source.lastVerified}</small>
          <p>{source.officialScope}</p>
          <ul>{source.keyChecks.map((item) => <li key={item}>{item}</li>)}</ul>
          <p className="isatg-time"><CalendarClock size={14}/>{source.timeSensitiveReason}</p>
          <a href={source.url} target="_blank" rel="noreferrer">Open official guidance <ExternalLink size={13}/></a>
        </article>)}</div>
      </section>

      <section className="isatg-panel">
        <div className="isatg-heading"><div><small>Airline communication</small><h2>Prepare a service-animal request</h2></div></div>
        <p className="isatg-muted">This draft does not book a flight or send information to an airline. Do not include a booking reference, diagnosis or passport details here.</p>
        <Field label="Route / flight sector (no booking reference)"><input value={route} onChange={(event) => setRoute(event.target.value)} maxLength={120} placeholder="e.g. Delhi to New York via London"/></Field>
        <button type="button" className="isatg-primary" onClick={prepareDraft}>Prepare airline inquiry</button>
        {draft && <div className="isatg-draft"><pre>{draft}</pre><button type="button" onClick={copyDraft}><ClipboardCopy size={15}/> Copy inquiry</button></div>}
      </section>

      <section className="isatg-panel">
        <div className="isatg-heading"><div><small>Before departure</small><h2>Document and accessibility checklist</h2></div></div>
        <button type="button" className="isatg-secondary" onClick={() => setShowChecklist((value) => !value)}>{showChecklist ? 'Hide' : 'Show'} travel checklist</button>
        {showChecklist && <ol className="isatg-steps">{getServiceAnimalChecklist().map((item) => <li key={item}>{item}</li>)}</ol>}
      </section>

      <footer className="isatg-footer"><ShieldCheck size={18}/><p>This guide does not certify service-animal status, approve border entry or guarantee airline acceptance. Confirm current requirements with the airline, destination and transit animal-health authorities, and airport / ground transport providers before booking or departure.</p></footer>
    </main>
  );
}
