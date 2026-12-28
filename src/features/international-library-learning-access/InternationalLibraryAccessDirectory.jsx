import { useEffect, useMemo, useState } from 'react';
import { BookOpen, CalendarClock, CheckCircle2, ExternalLink, Globe2, LibraryBig, MapPin, Search, ShieldCheck } from 'lucide-react';
import {
  buildDiscoveryChecklist,
  DESTINATIONS,
  filterLibraryServices,
  getDirectoryEmptyState,
  getDirectoryErrorState,
  getDirectoryLoadingState,
  getDestination,
  getOfficialStatusLabel,
  getPrivacyNotice,
  getScopeNotice,
  getService,
  getServiceChecklist,
  getSourceFreshness,
  LIBRARY_SERVICES,
  OFFICIAL_DISCOVERY,
  SERVICE_TYPES,
  validateDirectoryFilters,
} from './internationalLibraryAccessService';
import './InternationalLibraryAccessDirectory.css';

function Panel({ eyebrow, title, children }) {
  return <section className="ilad-panel"><div className="ilad-heading"><div><small>{eyebrow}</small><h2>{title}</h2></div></div>{children}</section>;
}

function ServiceCard({ service, selected, onSelect }) {
  const destination = getDestination(service.destinationId);
  const freshness = getSourceFreshness(service);
  return <article className={selected ? 'ilad-service ilad-service--selected' : 'ilad-service'}>
    <div className="ilad-card-top"><span className="ilad-provider-type">{getOfficialStatusLabel(service)}</span><span className={'ilad-freshness ilad-freshness--' + freshness.state}>{freshness.label}</span></div>
    <h3>{service.provider}</h3>
    <p className="ilad-service-name">{service.serviceName}</p>
    <p className="ilad-location"><MapPin size={14}/>{destination.city}, {destination.country}</p>
    <div className="ilad-tags">{service.type.map((id) => <span key={id}>{SERVICE_TYPES.find((item) => item.id === id)?.label}</span>)}</div>
    <button type="button" onClick={onSelect} aria-pressed={selected}>{selected ? 'Selected service' : 'View access steps'}</button>
  </article>;
}

export default function InternationalLibraryAccessDirectory() {
  const [destinationId, setDestinationId] = useState('all');
  const [serviceType, setServiceType] = useState('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('tpl-newcomer');
  const [directoryStatus, setDirectoryStatus] = useState('loading');
  const [directoryError, setDirectoryError] = useState('');
  const [checkedItems, setCheckedItems] = useState([]);
  const [privateNote, setPrivateNote] = useState('');
  const [showDiscovery, setShowDiscovery] = useState(false);

  useEffect(() => {
    try {
      if (!Array.isArray(LIBRARY_SERVICES)) throw new Error('Service catalogue is not available.');
      setDirectoryStatus('ready');
      setDirectoryError('');
    } catch (error) {
      setDirectoryStatus('error');
      setDirectoryError(error.message);
    }
  }, []);

  const filters = { destinationId, serviceType, query };
  const validation = validateDirectoryFilters(filters);
  const services = useMemo(() => filterLibraryServices(filters), [destinationId, serviceType, query]);
  const selected = services.find((item) => item.id === selectedId) || getService(selectedId);
  const selectedDestination = selected ? getDestination(selected.destinationId) : null;
  const checklist = selected ? getServiceChecklist(selected.id) : [];
  const generalChecklist = selectedDestination ? buildDiscoveryChecklist(selectedDestination) : [];
  const allChecked = checklist.length > 0 && checklist.every((item) => checkedItems.includes(item));

  const toggleChecklistItem = (item) => setCheckedItems((current) => current.includes(item)
    ? current.filter((entry) => entry !== item)
    : [...current, item]);

  const clearFilters = () => {
    setDestinationId('all');
    setServiceType('all');
    setQuery('');
  };

  return (
    <main className="ilad-page">
      <header className="ilad-hero">
        <div className="ilad-kicker"><Globe2 size={16}/> NSOC26 · International community learning</div>
        <h1>International Public Library and Community Learning Access Directory for Indians Abroad</h1>
        <p>Find official public library systems, newcomer learning support, language programmes and community resources in selected destination cities. Review the local provider’s current rules before preparing documents or attending a class.</p>
        <div className="ilad-notice"><ShieldCheck size={19}/><p>{getPrivacyNotice()}</p></div>
      </header>

      <section className="ilad-scope"><MapPin size={17}/><p>{getScopeNotice()}</p></section>

      <Panel eyebrow="Discover services" title="Filter by destination and learning need">
        <div className="ilad-filters">
          <label><span>Destination city</span><select value={destinationId} onChange={(event) => { setDestinationId(event.target.value); setSelectedId(''); }}><option value="all">All listed destinations</option>{DESTINATIONS.map((item) => <option key={item.id} value={item.id}>{item.city}, {item.country}</option>)}</select></label>
          <label><span>Service type</span><select value={serviceType} onChange={(event) => setServiceType(event.target.value)}><option value="all">All service types</option>{SERVICE_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          <label className="ilad-search"><span>Search provider or service</span><div><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try English, newcomer, library..." /></div></label>
        </div>
        <div className="ilad-results-bar"><strong>{services.length} matching services</strong><button type="button" onClick={clearFilters}>Clear filters</button></div>
        {!validation.ok && <p className="ilad-error">{validation.errors.join(' ')}</p>}
        {directoryStatus === 'loading' && <div className="ilad-state"><strong>{getDirectoryLoadingState().title}</strong><p>{getDirectoryLoadingState().message}</p></div>}
        {directoryStatus === 'error' && <div className="ilad-state ilad-state--error"><strong>{getDirectoryErrorState(directoryError).title}</strong><p>{getDirectoryErrorState(directoryError).message}</p><button type="button" onClick={() => { setDirectoryError(''); setDirectoryStatus('ready'); }}>Retry directory</button></div>}
        {directoryStatus === 'ready' && services.length === 0 && <div className="ilad-state"><strong>{getDirectoryEmptyState(filters).title}</strong><p>{getDirectoryEmptyState(filters).message}</p><button type="button" onClick={clearFilters}>Show all listed services</button></div>}
        {directoryStatus === 'ready' && services.length > 0 && <div className="ilad-service-grid">{services.map((service) => <ServiceCard key={service.id} service={service} selected={selected?.id === service.id} onSelect={() => { setSelectedId(service.id); setCheckedItems([]); }}/>)}</div>}
      </Panel>

      {selected && <Panel eyebrow="Selected provider" title={selected.serviceName}>
        <div className="ilad-detail-top"><div><h3>{selected.provider}</h3><p>{selected.jurisdiction}</p></div><span className={'ilad-freshness ilad-freshness--' + getSourceFreshness(selected).state}>{getSourceFreshness(selected).label}</span></div>
        <div className="ilad-source-meta"><strong>{getOfficialStatusLabel(selected)}</strong><span>Last verified: {selected.lastVerified}</span><span>{selected.sourceLabel}</span></div>
        <p className="ilad-verification-note">{selected.verificationNote}</p>
        <div className="ilad-guidance-grid">
          <article><h3>Official requirements / provider statements</h3><ul>{selected.officialRequirements.map((item) => <li key={item}>{item}</li>)}</ul></article>
          <article><h3>General access guidance</h3><ul>{selected.generalGuidance.map((item) => <li key={item}>{item}</li>)}</ul></article>
        </div>
        <div className="ilad-time-sensitive"><CalendarClock size={17}/><p><strong>Time-sensitive:</strong> {selected.timeSensitiveReason}</p></div>
        <p className="ilad-caveat">{selected.notes}</p>
        <h3>Preparation checklist</h3>
        <p className="ilad-muted">This checklist is a preparation aid. The provider’s current instructions take priority.</p>
        <div className="ilad-checklist">{checklist.map((item) => <label key={item}><input type="checkbox" checked={checkedItems.includes(item)} onChange={() => toggleChecklistItem(item)}/><span>{item}</span></label>)}</div>
        {allChecked && <p className="ilad-complete"><CheckCircle2 size={16}/> Checklist reviewed. Confirm current requirements with the provider before visiting.</p>}
        <h3>Next steps and official links</h3>
        <div className="ilad-links">{selected.nextSteps.map((item) => <a key={item.url} href={item.url} target="_blank" rel="noreferrer">{item.label} <ExternalLink size={13}/></a>)}{selected.branchesUrl && <a href={selected.branchesUrl} target="_blank" rel="noreferrer">Find branches / locations <ExternalLink size={13}/></a>}</div>
        <label className="ilad-note"><span>Private reminder (optional, do not enter identity or contact details)</span><textarea value={privateNote} onChange={(event) => setPrivateNote(event.target.value.slice(0, 240))} rows={2} placeholder="e.g. Check next English conversation session."/><small>{privateNote.length}/240 characters. This reminder is not saved or submitted.</small></label>
      </Panel>}

      <Panel eyebrow="General destination preparation" title="Before contacting a local library">
        <p className="ilad-muted">Use these steps when you are not sure which provider serves your address. Local membership, in-branch access, borrowing and class registration can have different rules.</p>
        <div className="ilad-checklist ilad-checklist--static">{buildDiscoveryChecklist(selectedDestination).map((item) => <div key={item}><CheckCircle2 size={15}/><span>{item}</span></div>)}</div>
        <button type="button" className="ilad-secondary" onClick={() => setShowDiscovery((value) => !value)}>{showDiscovery ? 'Hide' : 'Show'} additional official discovery links</button>
        {showDiscovery && <div className="ilad-links">{OFFICIAL_DISCOVERY.map((item) => <a key={item.id} href={item.url} target="_blank" rel="noreferrer">{item.label} · {item.jurisdiction} <ExternalLink size={13}/></a>)}</div>}
      </Panel>

      <footer className="ilad-footer"><LibraryBig size={18}/><p>This directory is informational and covers selected cities only. It does not provide immigration advice, guarantee a library card, confirm class admission or reserve a place. Check current fees, eligibility, documents, dates and accessibility directly with the official provider.</p></footer>
    </main>
  );
}
