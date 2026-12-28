import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ClipboardCopy, ExternalLink, Globe2, HeartHandshake, MapPin, PawPrint, ShieldCheck } from 'lucide-react';
import {
  ANIMAL_CASE_TYPES,
  ANIMAL_DESTINATIONS,
  ANIMAL_SERVICES,
  buildLostPetReportDraft,
  CROSS_BORDER_TRAVEL_SOURCES,
  filterAnimalServices,
  getAnimalCrossBorderChecklist,
  getAnimalDestination,
  getAnimalEmptyState,
  getAnimalPrivacyNotice,
  getAnimalSafetyNotice,
  getAnimalSourceFreshness,
  validateAnimalFilters,
} from './animalWelfareDirectoryService';
import './CrossBorderAnimalWelfareDirectory.css';

function Field({ label, children }) {
  return <label className="cbawd-field"><span>{label}</span>{children}</label>;
}

export default function CrossBorderAnimalWelfareDirectory() {
  const [destinationId, setDestinationId] = useState('all');
  const [caseType, setCaseType] = useState('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('toronto-lost-found');
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [animalType, setAnimalType] = useState('Dog');
  const [lastSeenArea, setLastSeenArea] = useState('');
  const [description, setDescription] = useState('');
  const [reportDraft, setReportDraft] = useState('');
  const [feedback, setFeedback] = useState('');
  const [showCrossBorder, setShowCrossBorder] = useState(false);

  useEffect(() => {
    try {
      if (!Array.isArray(ANIMAL_SERVICES)) throw new Error('Animal service directory is unavailable.');
      setStatus('ready');
    } catch (reason) {
      setError(reason.message);
      setStatus('error');
    }
  }, []);

  const filters = { destinationId, caseType, query };
  const validation = validateAnimalFilters(filters);
  const services = useMemo(() => filterAnimalServices(filters), [destinationId, caseType, query]);
  const selected = services.find((item) => item.id === selectedId) || null;
  const destination = selected ? getAnimalDestination(selected.destinationId) : null;

  const resetFilters = () => {
    setDestinationId('all');
    setCaseType('all');
    setQuery('');
  };

  const prepareReport = () => {
    const result = buildLostPetReportDraft({ animalType, lastSeenArea, description });
    if (!result.ok) {
      setFeedback(result.errors.join(' '));
      setReportDraft('');
      return;
    }
    setReportDraft(result.draft);
    setFeedback('Draft prepared. Submit it only through the verified local authority or shelter channel.');
  };

  const copyDraft = async () => {
    try {
      await navigator.clipboard.writeText(reportDraft);
      setFeedback('Draft copied. It has not been submitted to any authority.');
    } catch {
      setFeedback('Copy is unavailable. Select and copy the draft manually.');
    }
  };

  return (
    <main className="cbawd-page">
      <header className="cbawd-hero">
        <div className="cbawd-kicker"><Globe2 size={16}/> NSOC26 · International animal welfare access</div>
        <h1>Cross-Border Animal Welfare and Lost Pet Reunification Resource Directory</h1>
        <p>Find official local animal-control, shelter, animal-welfare and lost-pet reporting routes in selected destinations. When a pet is across a national border, begin with the authority where the animal was last seen and verify travel rules before arranging transport.</p>
        <div className="cbawd-notice"><ShieldCheck size={18}/><p>{getAnimalPrivacyNotice()}</p></div>
        <div className="cbawd-safety"><AlertTriangle size={18}/><p>{getAnimalSafetyNotice()}</p></div>
      </header>

      <section className="cbawd-panel">
        <div className="cbawd-heading"><div><small>Find local animal services</small><h2>Filter by destination and case type</h2></div><PawPrint size={22}/></div>
        <div className="cbawd-filters">
          <Field label="Destination"><select value={destinationId} onChange={(event) => { setDestinationId(event.target.value); setSelectedId(''); }}><option value="all">All listed destinations</option>{ANIMAL_DESTINATIONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
          <Field label="Situation"><select value={caseType} onChange={(event) => setCaseType(event.target.value)}><option value="all">All case types</option>{ANIMAL_CASE_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
          <Field label="Search provider"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try shelter, animal control, lost pet..."/></Field>
        </div>
        <div className="cbawd-result-bar"><strong>{services.length} matching resources</strong><button type="button" onClick={resetFilters}>Clear filters</button></div>
        {!validation.ok && <p className="cbawd-error">{validation.errors.join(' ')}</p>}
        {status === 'loading' && <p className="cbawd-state">Loading official animal welfare resources…</p>}
        {status === 'error' && <p className="cbawd-state cbawd-state--error">{error} <button type="button" onClick={() => setStatus('ready')}>Retry</button></p>}
        {status === 'ready' && services.length === 0 && <div className="cbawd-state"><strong>{getAnimalEmptyState().title}</strong><p>{getAnimalEmptyState().message}</p><button type="button" onClick={resetFilters}>Show all resources</button></div>}
        {status === 'ready' && services.length > 0 && <div className="cbawd-card-grid">{services.map((service) => {
          const place = getAnimalDestination(service.destinationId);
          const freshness = getAnimalSourceFreshness(service);
          return <article className={selected?.id === service.id ? 'cbawd-card cbawd-card--active' : 'cbawd-card'} key={service.id}>
            <div className="cbawd-card-meta"><span>{service.authorityType.replace(/-/g, ' ')}</span><span className={'cbawd-freshness cbawd-freshness--' + freshness.state}>{freshness.label}</span></div>
            <h3>{service.provider}</h3><p>{service.service}</p><small><MapPin size={13}/>{place.label}</small>
            <button type="button" onClick={() => setSelectedId(service.id)} aria-pressed={selected?.id === service.id}>{selected?.id === service.id ? 'Selected resource' : 'View official steps'}</button>
          </article>;
        })}</div>}
      </section>

      {selected && <section className="cbawd-panel">
        <div className="cbawd-heading"><div><small>Official provider guidance</small><h2>{selected.service}</h2></div><HeartHandshake size={22}/></div>
        <div className="cbawd-source-meta"><strong>{selected.provider}</strong><span>{selected.jurisdiction}</span><span>Last verified: {selected.lastVerified}</span><span className={'cbawd-freshness cbawd-freshness--' + getAnimalSourceFreshness(selected).state}>{getAnimalSourceFreshness(selected).label}</span></div>
        <h3>Official instructions</h3>
        <ul className="cbawd-guidance">{selected.officialGuidance.map((item) => <li key={item}>{item}</li>)}</ul>
        <h3>Practical guidance</h3>
        <ul className="cbawd-guidance">{selected.generalGuidance.map((item) => <li key={item}>{item}</li>)}</ul>
        <div className="cbawd-safety"><AlertTriangle size={17}/><p>{selected.safetyNotice}</p></div>
        <h3>What to do next</h3>
        <ol className="cbawd-checklist">{selected.checklist.map((item) => <li key={item}>{item}</li>)}</ol>
        <div className="cbawd-links">{selected.nextSteps.map((item) => <a key={item.url} href={item.url} target="_blank" rel="noreferrer">{item.label} <ExternalLink size={13}/></a>)}</div>
      </section>}

      <section className="cbawd-panel">
        <div className="cbawd-heading"><div><small>Lost-pet report preparation</small><h2>Prepare a non-identifying report draft</h2></div></div>
        <p className="cbawd-muted">Use a general area only. Do not enter a home address, owner name, phone number, full microchip ID or private veterinary details here.</p>
        <div className="cbawd-form-grid">
          <Field label="Animal type"><select value={animalType} onChange={(event) => setAnimalType(event.target.value)}><option>Dog</option><option>Cat</option><option>Bird</option><option>Rabbit</option><option>Other companion animal</option></select></Field>
          <Field label="General last-seen area"><input value={lastSeenArea} onChange={(event) => setLastSeenArea(event.target.value)} maxLength={100} placeholder="e.g. neighbourhood or public landmark"/></Field>
        </div>
        <Field label="Non-identifying description (optional)"><textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={2} maxLength={300} placeholder="e.g. medium brown dog with a white chest; last seen near a public park."/></Field>
        <button type="button" className="cbawd-primary" onClick={prepareReport}>Prepare report wording</button>
        {reportDraft && <div className="cbawd-draft"><pre>{reportDraft}</pre><button type="button" onClick={copyDraft}><ClipboardCopy size={15}/> Copy draft</button></div>}
        {feedback && <p className="cbawd-feedback" role="status">{feedback}</p>}
      </section>

      <section className="cbawd-panel">
        <div className="cbawd-heading"><div><small>Cross-border reunification</small><h2>Before arranging international pet transport</h2></div></div>
        <p className="cbawd-muted">A pet's local shelter release process and a country's import / export rules are separate steps. Verify both with the responsible authority before paying a transporter or booking travel.</p>
        <button type="button" className="cbawd-secondary" onClick={() => setShowCrossBorder((value) => !value)}>{showCrossBorder ? 'Hide' : 'Show'} cross-border checklist</button>
        {showCrossBorder && <ol className="cbawd-checklist">{getAnimalCrossBorderChecklist().map((item) => <li key={item}>{item}</li>)}</ol>}
        <div className="cbawd-links">{CROSS_BORDER_TRAVEL_SOURCES.map((item) => <a key={item.id} href={item.url} target="_blank" rel="noreferrer">{item.title} · {item.jurisdiction} <ExternalLink size={13}/></a>)}</div>
      </section>

      <footer className="cbawd-footer"><ShieldCheck size={18}/><p>This directory is informational and covers selected local services only. It does not locate a pet, verify ownership, arrange shelter release, provide veterinary diagnosis or book international transport. Confirm every step with the official local authority and the destination country's animal-health authority.</p></footer>
    </main>
  );
}
