import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CalendarClock, ExternalLink, MapPin, Recycle, Search, ShieldCheck, Trash2 } from 'lucide-react';
import {
  filterWasteServices,
  getWasteDestination,
  getWasteEmptyState,
  getWasteErrorState,
  getWasteEvidenceChecklist,
  getWasteLoadingState,
  getWastePrivacyNotice,
  getWasteService,
  getWasteSourceFreshness,
  validateWasteFilters,
  WASTE_CATEGORIES,
  WASTE_DESTINATIONS,
  WASTE_GENERAL_SOURCES,
  WASTE_SERVICES,
} from './foreignMunicipalWasteService';
import './ForeignMunicipalWasteGuide.css';

function Panel({ eyebrow, title, children }) {
  return <section className="fmwg-panel"><div className="fmwg-heading"><div><small>{eyebrow}</small><h2>{title}</h2></div></div>{children}</section>;
}

export default function ForeignMunicipalWasteGuide() {
  const [destinationId, setDestinationId] = useState('all');
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('toronto-household');
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [checked, setChecked] = useState([]);
  const [reportNote, setReportNote] = useState('');
  const [showEvidence, setShowEvidence] = useState(false);

  useEffect(() => {
    try {
      if (!Array.isArray(WASTE_SERVICES)) throw new Error('The service catalogue is unavailable.');
      setStatus('ready');
    } catch (reason) {
      setError(reason.message);
      setStatus('error');
    }
  }, []);

  const filters = { destinationId, category, query };
  const validation = validateWasteFilters(filters);
  const services = useMemo(() => filterWasteServices(filters), [destinationId, category, query]);
  const selected = services.find((service) => service.id === selectedId) || null;
  const destination = selected ? getWasteDestination(selected.destinationId) : null;
  const evidenceChecklist = getWasteEvidenceChecklist();

  const reset = () => {
    setDestinationId('all');
    setCategory('all');
    setQuery('');
  };

  return (
    <main className="fmwg-page">
      <header className="fmwg-hero">
        <div className="fmwg-kicker"><Recycle size={16}/> NSOC26 · International municipal services</div>
        <h1>Foreign Municipal Waste and Recycling Service Access Guide for Indian Residents</h1>
        <p>Find local household waste, recycling, bulky-item and municipal reporting routes in selected destination cities. Rules depend on the municipality, property type and waste stream, so always confirm the current instructions before setting items out.</p>
        <div className="fmwg-notice"><ShieldCheck size={18}/><p>{getWastePrivacyNotice()}</p></div>
      </header>

      <Panel eyebrow="Find the local service" title="Filter by destination and waste category">
        <div className="fmwg-filters">
          <label><span>Destination city</span><select value={destinationId} onChange={(event) => { setDestinationId(event.target.value); setSelectedId(''); }}><option value="all">All listed cities</option>{WASTE_DESTINATIONS.map((item) => <option key={item.id} value={item.id}>{item.city}, {item.country}</option>)}</select></label>
          <label><span>Waste or service category</span><select value={category} onChange={(event) => setCategory(event.target.value)}><option value="all">All categories</option>{WASTE_CATEGORIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          <label className="fmwg-search"><span>Search provider or service</span><div><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try bulky, recycling, missed pickup..."/></div></label>
        </div>
        <div className="fmwg-result-bar"><strong>{services.length} matching municipal routes</strong><button type="button" onClick={reset}>Clear filters</button></div>
        {!validation.ok && <p className="fmwg-error">{validation.errors.join(' ')}</p>}
        {status === 'loading' && <div className="fmwg-state"><strong>{getWasteLoadingState().title}</strong><p>{getWasteLoadingState().message}</p></div>}
        {status === 'error' && <div className="fmwg-state fmwg-state--error"><strong>{getWasteErrorState(error).title}</strong><p>{getWasteErrorState(error).message}</p><button type="button" onClick={() => setStatus('ready')}>Retry guide</button></div>}
        {status === 'ready' && services.length === 0 && <div className="fmwg-state"><strong>{getWasteEmptyState(filters).title}</strong><p>{getWasteEmptyState(filters).message}</p><button type="button" onClick={reset}>Show all routes</button></div>}
        {status === 'ready' && services.length > 0 && <div className="fmwg-card-grid">{services.map((service) => {
          const city = getWasteDestination(service.destinationId);
          const freshness = getWasteSourceFreshness(service);
          return <article className={selected?.id === service.id ? 'fmwg-service fmwg-service--selected' : 'fmwg-service'} key={service.id}>
            <div className="fmwg-card-meta"><span>{service.authorityType.replace(/-/g, ' ')}</span><span className={'fmwg-freshness fmwg-freshness--' + freshness.state}>{freshness.label}</span></div>
            <h3>{service.provider}</h3><p>{service.service}</p><small><MapPin size={13}/>{city.city}, {city.country}</small>
            <button type="button" onClick={() => { setSelectedId(service.id); setChecked([]); }} aria-pressed={selected?.id === service.id}>{selected?.id === service.id ? 'Selected route' : 'View rules and next steps'}</button>
          </article>;
        })}</div>}
      </Panel>

      {selected && <Panel eyebrow="Official municipal route" title={selected.service}>
        <div className="fmwg-detail-header"><div><h3>{selected.provider}</h3><p>{selected.jurisdiction}</p></div><span className={'fmwg-freshness fmwg-freshness--' + getWasteSourceFreshness(selected).state}>Last reviewed {selected.lastVerified}</span></div>
        <p className="fmwg-verification">{selected.verificationNote}</p>
        {selected.importantChange && <div className="fmwg-change"><AlertTriangle size={17}/><p>{selected.importantChange}</p></div>}
        <div className="fmwg-guidance">
          <article><h3>Official municipal instructions</h3><ul>{selected.officialGuidance.map((item) => <li key={item}>{item}</li>)}</ul></article>
          <article><h3>General practical guidance</h3><ul>{selected.generalGuidance.map((item) => <li key={item}>{item}</li>)}</ul></article>
        </div>
        <div className="fmwg-time"><CalendarClock size={17}/><p><strong>Time-sensitive:</strong> {selected.timeSensitiveReason}</p></div>
        <h3>Service access checklist</h3>
        <div className="fmwg-checklist">{selected.checklist.map((item) => <label key={item}><input type="checkbox" checked={checked.includes(item)} onChange={() => setChecked((current) => current.includes(item) ? current.filter((entry) => entry !== item) : [...current, item])}/><span>{item}</span></label>)}</div>
        <h3>Official next steps</h3>
        <div className="fmwg-links">{selected.nextSteps.map((item) => <a key={item.url} href={item.url} target="_blank" rel="noreferrer">{item.label} <ExternalLink size={13}/></a>)}</div>
        <label className="fmwg-note"><span>Private note (optional; do not enter personal details)</span><textarea rows={2} maxLength={240} value={reportNote} onChange={(event) => setReportNote(event.target.value)} placeholder="e.g. Confirm apartment collection instructions with building management."/><small>{reportNote.length}/240 characters. This note is not saved or submitted.</small></label>
      </Panel>}

      <Panel eyebrow="Reporting and evidence" title="Prepare a factual municipal service report">
        <p className="fmwg-muted">Use the municipal authority's official form. Do not approach suspected dumpers, touch unknown waste or enter restricted areas to collect evidence.</p>
        <button type="button" className="fmwg-secondary" onClick={() => setShowEvidence((value) => !value)}>{showEvidence ? 'Hide' : 'Show'} reporting evidence checklist</button>
        {showEvidence && <ul className="fmwg-evidence">{evidenceChecklist.map((item) => <li key={item}>{item}</li>)}</ul>}
        <p className="fmwg-muted">A private note in this guide is not a complaint submission. Keep official case or service-request references securely.</p>
      </Panel>

      <Panel eyebrow="Official discovery" title="Find the responsible municipal authority">
        <div className="fmwg-links">{WASTE_GENERAL_SOURCES.map((item) => <a key={item.id} href={item.url} target="_blank" rel="noreferrer">{item.title} · {item.jurisdiction} <ExternalLink size={13}/></a>)}</div>
      </Panel>

      <footer className="fmwg-footer"><Trash2 size={18}/><p>This guide currently covers selected services in Toronto and New York City only. It does not replace local bylaws, building rules or collection notices, and it does not submit a complaint. Check the current municipal website for accepted items, fees, schedules and reporting requirements.</p></footer>
    </main>
  );
}
