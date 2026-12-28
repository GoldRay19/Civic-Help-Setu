import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ClipboardCopy, ExternalLink, Globe2, MapPin, ShieldCheck } from 'lucide-react';
import {
  buildEnvironmentalReportDraft,
  ENVIRONMENTAL_DESTINATIONS,
  ENVIRONMENTAL_ROUTES,
  filterEnvironmentalRoutes,
  getEnvironmentalDestination,
  getEnvironmentalEmptyState,
  getEnvironmentalEvidenceChecklist,
  getEnvironmentalPrivacyNotice,
  getEnvironmentalSafetyNotice,
  getEnvironmentalSourceFreshness,
  INCIDENT_TYPES,
  validateEnvironmentalFilters,
} from './environmentalHarmReportingService';
import './EnvironmentalHarmReportingGuide.css';

function Field({ label, children }) {
  return <label className="ehrg-field"><span>{label}</span>{children}</label>;
}

export default function EnvironmentalHarmReportingGuide() {
  const [destinationId, setDestinationId] = useState('all');
  const [incidentType, setIncidentType] = useState('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('ontario-pollution');
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [showEvidence, setShowEvidence] = useState(false);
  const [reportIncidentType, setReportIncidentType] = useState('other');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState('');
  const [location, setLocation] = useState('');
  const [observations, setObservations] = useState('');
  const [draft, setDraft] = useState('');
  const [feedback, setFeedback] = useState('');
  const [ongoing, setOngoing] = useState(false);

  useEffect(() => {
    try {
      if (!Array.isArray(ENVIRONMENTAL_ROUTES)) throw new Error('The environmental reporting directory is unavailable.');
      setStatus('ready');
    } catch (reason) {
      setError(reason.message);
      setStatus('error');
    }
  }, []);

  const filters = { destinationId, incidentType, query };
  const validation = validateEnvironmentalFilters(filters);
  const routes = useMemo(() => filterEnvironmentalRoutes(filters), [destinationId, incidentType, query]);
  const selected = routes.find((route) => route.id === selectedId) || null;

  const reset = () => {
    setDestinationId('all');
    setIncidentType('all');
    setQuery('');
  };

  const prepareDraft = () => {
    const result = buildEnvironmentalReportDraft({ incidentType: reportIncidentType, date, time, location, observations, ongoing });
    if (!result.ok) {
      setFeedback(result.errors.join(' '));
      setDraft('');
      return;
    }
    setDraft(result.draft);
    setFeedback('Draft prepared. It has not been submitted. Use the official authority reporting channel.');
  };

  const copyDraft = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      setFeedback('Draft copied. No report has been sent.');
    } catch {
      setFeedback('Copy is unavailable. Select and copy the draft manually.');
    }
  };

  return (
    <main className="ehrg-page">
      <header className="ehrg-hero">
        <div className="ehrg-kicker"><Globe2 size={16}/> NSOC26 · International environmental reporting</div>
        <h1>International Environmental Harm Reporting and Citizen Evidence Guide</h1>
        <p>Find official reporting routes for pollution, illegal dumping, waterway harm, wildlife impacts and other environmental incidents in selected jurisdictions. Prepare factual observations safely and send reports only through the responsible authority.</p>
        <div className="ehrg-notice"><ShieldCheck size={18}/><p>{getEnvironmentalPrivacyNotice()}</p></div>
        <div className="ehrg-safety"><AlertTriangle size={18}/><p>{getEnvironmentalSafetyNotice()}</p></div>
      </header>

      <section className="ehrg-panel">
        <div className="ehrg-heading"><div><small>Find the responsible authority</small><h2>Filter by destination and incident type</h2></div></div>
        <div className="ehrg-filters">
          <Field label="Jurisdiction"><select value={destinationId} onChange={(event) => { setDestinationId(event.target.value); setSelectedId(''); }}><option value="all">All listed jurisdictions</option>{ENVIRONMENTAL_DESTINATIONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
          <Field label="Incident type"><select value={incidentType} onChange={(event) => setIncidentType(event.target.value)}><option value="all">All incident types</option>{INCIDENT_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
          <Field label="Search authority"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try water, dumping, environment agency..."/></Field>
        </div>
        <div className="ehrg-result-bar"><strong>{routes.length} reporting routes</strong><button type="button" onClick={reset}>Clear filters</button></div>
        {!validation.ok && <p className="ehrg-error">{validation.errors.join(' ')}</p>}
        {status === 'loading' && <p className="ehrg-state">Loading official environmental reporting routes…</p>}
        {status === 'error' && <p className="ehrg-state ehrg-state--error">{error} <button type="button" onClick={() => setStatus('ready')}>Retry</button></p>}
        {status === 'ready' && routes.length === 0 && <div className="ehrg-state"><strong>{getEnvironmentalEmptyState().title}</strong><p>{getEnvironmentalEmptyState().message}</p><button type="button" onClick={reset}>Show all routes</button></div>}
        {status === 'ready' && routes.length > 0 && <div className="ehrg-card-grid">{routes.map((route) => {
          const place = getEnvironmentalDestination(route.destinationId);
          const freshness = getEnvironmentalSourceFreshness(route);
          return <article className={selected?.id === route.id ? 'ehrg-card ehrg-card--active' : 'ehrg-card'} key={route.id}>
            <div className="ehrg-card-meta"><span>{route.authorityType.replace(/-/g, ' ')}</span><span className={'ehrg-freshness ehrg-freshness--' + freshness.state}>{freshness.label}</span></div>
            <h3>{route.provider}</h3><p>{route.service}</p><small><MapPin size={13}/>{place.label}</small>
            <button type="button" onClick={() => setSelectedId(route.id)} aria-pressed={selected?.id === route.id}>{selected?.id === route.id ? 'Selected route' : 'View reporting steps'}</button>
          </article>;
        })}</div>}
      </section>

      {selected && <section className="ehrg-panel">
        <div className="ehrg-heading"><div><small>Official reporting route</small><h2>{selected.service}</h2></div></div>
        <div className="ehrg-source-meta"><strong>{selected.provider}</strong><span>{selected.jurisdiction}</span><span>Last verified: {selected.lastVerified}</span><span className={'ehrg-freshness ehrg-freshness--' + getEnvironmentalSourceFreshness(selected).state}>{getEnvironmentalSourceFreshness(selected).label}</span></div>
        <h3>Official authority instructions</h3>
        <ul className="ehrg-guidance">{selected.officialGuidance.map((item) => <li key={item}>{item}</li>)}</ul>
        <h3>General preparation guidance</h3>
        <ul className="ehrg-guidance">{selected.generalGuidance.map((item) => <li key={item}>{item}</li>)}</ul>
        <div className="ehrg-caution"><AlertTriangle size={16}/><p>{selected.caution}</p></div>
        <h3>Reporting next steps</h3>
        <ol className="ehrg-checklist">{selected.checklist.map((item) => <li key={item}>{item}</li>)}</ol>
        <div className="ehrg-links">{selected.nextSteps.map((item) => <a href={item.url} target="_blank" rel="noreferrer" key={item.url}>{item.label} <ExternalLink size={13}/></a>)}</div>
      </section>}

      <section className="ehrg-panel">
        <div className="ehrg-heading"><div><small>Citizen evidence preparation</small><h2>Prepare a factual incident note</h2></div></div>
        <p className="ehrg-muted">This is a local wording aid only. Do not enter names, contact details or identity numbers. Use exact location and contact details only in the official authority form if requested.</p>
        <div className="ehrg-form-grid">
          <Field label="Incident type"><select value={reportIncidentType} onChange={(event) => setReportIncidentType(event.target.value)}>{INCIDENT_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
          <Field label="Incident date"><input type="date" value={date} onChange={(event) => setDate(event.target.value)}/></Field>
          <Field label="Approximate time (optional)"><input type="time" value={time} onChange={(event) => setTime(event.target.value)}/></Field>
          <Field label="General public location / landmark"><input value={location} onChange={(event) => setLocation(event.target.value)} maxLength={140} placeholder="e.g. public footpath beside the river"/></Field>
        </div>
        <Field label="What did you observe?"><textarea rows={3} maxLength={600} value={observations} onChange={(event) => setObservations(event.target.value)} placeholder="Describe visible facts, not assumptions about cause or responsibility."/></Field>
        <label className="ehrg-toggle"><input type="checkbox" checked={ongoing} onChange={(event) => setOngoing(event.target.checked)}/><span>The incident may still be ongoing</span></label>
        <button type="button" className="ehrg-primary" onClick={prepareDraft}>Prepare report wording</button>
        {draft && <div className="ehrg-draft"><pre>{draft}</pre><button type="button" onClick={copyDraft}><ClipboardCopy size={15}/> Copy draft</button></div>}
        {feedback && <p className="ehrg-feedback" role="status">{feedback}</p>}
      </section>

      <section className="ehrg-panel">
        <div className="ehrg-heading"><div><small>Safe evidence checklist</small><h2>What to record before reporting</h2></div></div>
        <button type="button" className="ehrg-secondary" onClick={() => setShowEvidence((value) => !value)}>{showEvidence ? 'Hide' : 'Show'} evidence checklist</button>
        {showEvidence && <ol className="ehrg-checklist">{getEnvironmentalEvidenceChecklist().map((item) => <li key={item}>{item}</li>)}</ol>}
      </section>

      <footer className="ehrg-footer"><ShieldCheck size={18}/><p>This guide does not investigate incidents, verify allegations, submit reports or provide emergency response. Use the official authority for the exact location and incident type. If anyone is in immediate danger, move away and contact local emergency services.</p></footer>
    </main>
  );
}
