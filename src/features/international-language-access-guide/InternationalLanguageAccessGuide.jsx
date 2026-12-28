import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, ClipboardCopy, ExternalLink, Globe2, Languages, MessageCircle, ShieldCheck } from 'lucide-react';
import {
  ACCESS_TYPES,
  buildInterpreterRequest,
  filterLanguageServices,
  getLanguageEmptyState,
  getLanguageErrorState,
  getLanguageEvidenceChecklist,
  getLanguageLoadingState,
  getLanguagePrivacyNotice,
  getLanguageSourceFreshness,
  INTERPRETATION_MODES,
  LANGUAGE_ACCESS_SERVICES,
  SUPPORTED_LANGUAGE_EXAMPLES,
  validateLanguageFilters,
} from './languageAccessService';
import './InternationalLanguageAccessGuide.css';

function Field({ label, children }) {
  return <label className="ilag-field"><span>{label}</span>{children}</label>;
}

export default function InternationalLanguageAccessGuide() {
  const [city, setCity] = useState('all');
  const [type, setType] = useState('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('nyc-city-agencies');
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [language, setLanguage] = useState('Hindi');
  const [dialect, setDialect] = useState('');
  const [mode, setMode] = useState('phone');
  const [requestText, setRequestText] = useState('');
  const [copyMessage, setCopyMessage] = useState('');
  const [showEvidence, setShowEvidence] = useState(false);

  useEffect(() => {
    try {
      if (!Array.isArray(LANGUAGE_ACCESS_SERVICES)) throw new Error('The official service catalogue is unavailable.');
      setStatus('ready');
    } catch (reason) {
      setError(reason.message);
      setStatus('error');
    }
  }, []);

  const filters = { city, type, query };
  const validation = validateLanguageFilters(filters);
  const services = useMemo(() => filterLanguageServices(filters), [city, type, query]);
  const selected = services.find((item) => item.id === selectedId) || null;
  const freshness = selected ? getLanguageSourceFreshness(selected) : null;

  const prepareRequest = () => {
    const result = buildInterpreterRequest({
      language,
      dialect,
      mode,
      serviceName: selected?.provider || 'the public service',
    });
    if (!result.ok) {
      setCopyMessage(result.errors.join(' '));
      return;
    }
    setRequestText(result.message);
    setCopyMessage('Request wording prepared. Review it and send it only through the official provider channel.');
  };

  const copyRequest = async () => {
    try {
      await navigator.clipboard.writeText(requestText);
      setCopyMessage('Request wording copied. It has not been sent to the provider.');
    } catch {
      setCopyMessage('Copy is unavailable in this browser. Select and copy the request text manually.');
    }
  };

  return (
    <main className="ilag-page">
      <header className="ilag-hero">
        <div className="ilag-kicker"><Globe2 size={16}/> NSOC26 · International public-service access</div>
        <h1>International Public Service Language Access and Interpreter Request Guide</h1>
        <p>Find official language-access instructions for selected government, health, education and justice services. Prepare a clear interpreter request without entering personal case, immigration or medical details.</p>
        <div className="ilag-notice"><ShieldCheck size={19}/><p>{getLanguagePrivacyNotice()}</p></div>
      </header>

      <div className="ilag-scope"><Languages size={17}/><p> { ' ' }This directory covers selected New York City and New York State services. Check the service jurisdiction before relying on the listed request route.</p></div>

      <section className="ilag-panel">
        <div className="ilag-heading"><div><small>Find language support</small><h2>Choose the public service you need</h2></div></div>
        <div className="ilag-filters">
          <Field label="Jurisdiction"><select value={city} onChange={(event) => { setCity(event.target.value); setSelectedId(''); }}><option value="all">All listed jurisdictions</option><option value="New York City">New York City</option><option value="New York State">New York State</option></select></Field>
          <Field label="Service type"><select value={type} onChange={(event) => setType(event.target.value)}><option value="all">All public services</option>{ACCESS_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
          <Field label="Search agency or provider"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try school, health, court, city agency..."/></Field>
        </div>
        <div className="ilag-result-bar"><strong>{services.length} matching routes</strong><button type="button" onClick={() => { setCity('all'); setType('all'); setQuery(''); }}>Clear filters</button></div>
        {!validation.ok && <p className="ilag-error">{validation.errors.join(' ')}</p>}
        {status === 'loading' && <p className="ilag-state"><strong>{getLanguageLoadingState().title}</strong> — {getLanguageLoadingState().message}</p>}
        {status === 'error' && <p className="ilag-state ilag-state--error"><strong>{getLanguageErrorState(error).title}</strong> — {getLanguageErrorState(error).message} <button type="button" onClick={() => setStatus('ready')}>Retry</button></p>}
        {status === 'ready' && services.length === 0 && <p className="ilag-state"><strong>{getLanguageEmptyState().title}</strong> — {getLanguageEmptyState().message}</p>}
        {status === 'ready' && services.length > 0 && <div className="ilag-card-grid">{services.map((service) => <article key={service.id} className={selected?.id === service.id ? 'ilag-card ilag-card--active' : 'ilag-card'}>
          <div className="ilag-card-meta"><span>{service.city}, {service.country}</span><span>{getLanguageSourceFreshness(service).label}</span></div>
          <h3>{service.provider}</h3><p>{service.jurisdiction}</p>
          <div className="ilag-tags">{service.type.map((id) => <span key={id}>{ACCESS_TYPES.find((item) => item.id === id)?.label}</span>)}</div>
          <button type="button" onClick={() => { setSelectedId(service.id); setRequestText(''); setCopyMessage(''); }} aria-pressed={selected?.id === service.id}>{selected?.id === service.id ? 'Selected route' : 'View request steps'}</button>
        </article>)}</div>}
      </section>

      {selected && <section className="ilag-panel">
        <div className="ilag-heading"><div><small>Official provider instructions</small><h2>{selected.provider}</h2></div><Languages size={22}/></div>
        <div className="ilag-source-meta"><span>{selected.jurisdiction}</span><span>Last verified: {selected.lastVerified}</span><span className={'ilag-freshness ilag-freshness--' + freshness.state}>{freshness.label}</span></div>
        <h3>What the official source says</h3>
        <ul className="ilag-guidance">{selected.officialRequirements.map((item) => <li key={item}>{item}</li>)}</ul>
        <h3>Practical preparation guidance</h3>
        <ul className="ilag-guidance">{selected.generalGuidance.map((item) => <li key={item}>{item}</li>)}</ul>
        <div className="ilag-caution"><ShieldCheck size={16}/><p>{selected.caution}</p></div>
        <div className="ilag-time-sensitive"><CalendarClock size={16}/><p><strong>Time-sensitive:</strong> {selected.timeSensitiveReason}</p></div>
        <h3>Request checklist</h3>
        <ol className="ilag-checklist">{selected.checklist.map((item) => <li key={item}>{item}</li>)}</ol>
        <h3>Official request and feedback links</h3>
        <div className="ilag-links">{selected.nextSteps.map((item) => <a href={item.url} target="_blank" rel="noreferrer" key={item.url}>{item.label} <ExternalLink size={13}/></a>)}</div>
      </section>}

      <section className="ilag-panel">
        <div className="ilag-heading"><div><small>Prepare your words</small><h2>Build a simple interpreter request</h2></div><MessageCircle size={22}/></div>
        <p className="ilag-muted">This creates wording only. It does not contact an agency, book an interpreter or store the request.</p>
        <div className="ilag-form-grid">
          <Field label="Preferred language"><select value={language} onChange={(event) => setLanguage(event.target.value)}>{SUPPORTED_LANGUAGE_EXAMPLES.map((item) => <option key={item}>{item}</option>)}</select></Field>
          <Field label="Dialect (optional)"><input value={dialect} onChange={(event) => setDialect(event.target.value)} maxLength={60} placeholder="e.g. regional dialect"/></Field>
          <Field label="Preferred interpretation mode"><select value={mode} onChange={(event) => setMode(event.target.value)}>{INTERPRETATION_MODES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
        </div>
        <button type="button" className="ilag-primary" onClick={prepareRequest}>Prepare request wording</button>
        {requestText && <div className="ilag-request"><p>{requestText}</p><button type="button" onClick={copyRequest}><ClipboardCopy size={15}/> Copy wording</button></div>}
        {copyMessage && <p className="ilag-feedback" role="status">{copyMessage}</p>}
      </section>

      <section className="ilag-panel">
        <div className="ilag-heading"><div><small>Before an appointment</small><h2>Language access preparation checklist</h2></div></div>
        <button type="button" className="ilag-secondary" onClick={() => setShowEvidence((value) => !value)}>{showEvidence ? 'Hide' : 'Show'} checklist</button>
        {showEvidence && <ol className="ilag-checklist">{getLanguageEvidenceChecklist().map((item) => <li key={item}>{item}</li>)}</ol>}
      </section>

      <footer className="ilag-footer"><ShieldCheck size={18}/><p>Language-access rights and procedures differ by jurisdiction and provider. This guide is not a substitute for the official agency, school, health provider or court instructions. For urgent medical or legal deadlines, contact the responsible service directly and do not wait for this guide to arrange assistance.</p></footer>
    </main>
  );
}
