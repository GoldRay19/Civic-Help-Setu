import { useMemo, useState } from 'react';
import { AlertCircle, Info, MapPin, PlugZap, Search, ShieldCheck } from 'lucide-react';
import { CONNECTORS, DEMO_CHARGERS, POWER_BANDS, createCommunityReport, createCorrection, filterChargers, operatorAvailabilityLabel, readReports, saveReports } from './evChargingDirectoryService';
import './PublicEvChargingDirectory.css';

const POWER_LABELS = { 'up-to-7kW': 'Up to 7 kW', '7-to-22kW': '7–22 kW', '22-to-50kW': '22–50 kW', '50kW-plus': '50 kW+', unknown: 'Not published' };

function ChargerCard({ charger, onReport, onCorrection }) {
  return <article className="evd-card">
    <header><div><small>Fictional demonstration record</small><h3>{charger.name}</h3><p><MapPin size={14} aria-hidden="true" /> {charger.locality}</p></div><span>{charger.access.replaceAll('-', ' ')}</span></header>
    <p className="evd-status"><AlertCircle size={16} aria-hidden="true" /> {operatorAvailabilityLabel(charger)}</p>
    <dl>{[['Operator', charger.operator], ['Power', POWER_LABELS[charger.power]], ['Connectors', charger.connectors.join(', ')], ['Payment', charger.payment.join(', ')], ['Accessible parking', charger.accessibleParking === 'yes' ? 'Reported present' : 'Not confirmed'], ['Step-free approach', charger.stepFreeApproach === 'yes' ? 'Reported present' : 'Not confirmed'], ['Hours', charger.hours], ['Last verified', 'No verified timestamp']].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || 'Not published'}</dd></div>)}</dl>
    <div className="evd-actions"><button type="button" onClick={() => onReport(charger.id)}>Report condition</button><button type="button" className="evd-secondary" onClick={() => onCorrection(charger.id)}>Suggest correction / duplicate</button></div>
  </article>;
}

export default function PublicEvChargingDirectory() {
  const [reports, setReports] = useState(() => readReports());
  const [query, setQuery] = useState('');
  const [connector, setConnector] = useState('');
  const [power, setPower] = useState('');
  const [accessibility, setAccessibility] = useState('');
  const [chargerId, setChargerId] = useState('');
  const [mode, setMode] = useState('observation');
  const [status, setStatus] = useState('available');
  const [observedAt, setObservedAt] = useState(new Date().toISOString().slice(0, 16));
  const [reason, setReason] = useState('incorrect-details');
  const [note, setNote] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const filtered = useMemo(() => filterChargers(DEMO_CHARGERS, { query, connector, power, accessibility }), [query, connector, power, accessibility]);

  const start = (id, nextMode) => { setChargerId(id); setMode(nextMode); setNotice(''); setError(''); };
  const submit = (event) => {
    event.preventDefault();
    const result = mode === 'observation'
      ? createCommunityReport({ chargerId, status, observedAt, note })
      : createCorrection({ chargerId, reason, details: note });
    if (!result.ok) { setError(result.message || Object.values(result.errors || {})[0]); return; }
    const next = [result.record, ...reports];
    const saved = saveReports(next);
    setReports(next);
    setChargerId('');
    setNote('');
    setNotice(mode === 'observation' ? 'Community report saved as pending review. It does not change operator availability.' : 'Correction suggestion saved as pending review. It does not change directory data.');
    setError(saved.ok ? '' : saved.message);
  };

  return <main className="evd-page">
    <header className="evd-hero"><small>NSOC26 · Electric mobility</small><h1>Public EV Charging Station Reliability and Accessibility Directory</h1><p>Compare published connector, power, access and payment details. Community reports remain separate from operator-confirmed availability.</p><div className="evd-notice"><Info size={18} aria-hidden="true" /><span>No live operator feed is connected. Availability is unknown. Demonstration locations are fictional and must not be used for navigation.</span></div></header>
    <section className="evd-panel" aria-labelledby="evd-title"><div className="evd-heading"><div><small>Directory search</small><h2 id="evd-title">Charging locations</h2></div><span>{filtered.length} result(s)</span></div>
      <div className="evd-filters"><label>Search location / operator<span className="evd-search"><Search size={16} aria-hidden="true" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, operator or locality" /></span></label><label>Connector<select value={connector} onChange={(e) => setConnector(e.target.value)}><option value="">All connectors</option>{CONNECTORS.map((item) => <option key={item}>{item}</option>)}</select></label><label>Power rating<select value={power} onChange={(e) => setPower(e.target.value)}><option value="">All ratings</option>{POWER_BANDS.map((item) => <option key={item} value={item}>{POWER_LABELS[item]}</option>)}</select></label><label>Accessibility<select value={accessibility} onChange={(e) => setAccessibility(e.target.value)}><option value="">Any / unknown</option><option value="accessibleParking">Accessible parking</option><option value="stepFreeApproach">Step-free approach</option></select></label></div>
      <p className="evd-muted"><PlugZap size={15} aria-hidden="true" /> Confirm compatibility, access restrictions and operating hours with the operator before travel. Route and timetable data are outside this directory.</p>
      {filtered.length ? <div className="evd-grid">{filtered.map((charger) => <ChargerCard key={charger.id} charger={charger} onReport={(id) => start(id, 'observation')} onCorrection={(id) => start(id, 'correction')} />)}</div> : <p role="status" className="evd-empty">No matching locations. Clear filters or change your search.</p>}
    </section>
    {chargerId && <section className="evd-panel" aria-labelledby="evd-form-title"><div className="evd-heading"><div><small>Community moderation</small><h2 id="evd-form-title">{mode === 'observation' ? 'Report current condition' : 'Suggest correction / duplicate'}</h2></div><button type="button" className="evd-secondary" onClick={() => setChargerId('')}>Close</button></div><form onSubmit={submit}>
      {mode === 'observation' ? <><label>Observed condition<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="available">Appeared available</option><option value="unavailable">Appeared unavailable</option><option value="damaged">Equipment appeared damaged</option><option value="access-issue">Access / parking issue</option><option value="other">Other</option></select></label><label>Observation date and time<input type="datetime-local" value={observedAt} onChange={(e) => setObservedAt(e.target.value)} /></label></> : <label>Correction reason<select value={reason} onChange={(e) => setReason(e.target.value)}><option value="incorrect-details">Incorrect details</option><option value="duplicate-location">Possible duplicate location</option><option value="accessibility">Accessibility information</option><option value="payment">Payment information</option><option value="other">Other</option></select></label>}
      <label>Details (optional, max 400 characters)<textarea rows={3} maxLength={400} value={note} onChange={(e) => setNote(e.target.value)} /></label>{error && <p className="evd-error" role="alert">{error}</p>}<button type="submit">Submit for moderation</button></form></section>}
    {notice && <p className="evd-success" role="status">{notice}</p>}
    <footer className="evd-footer"><ShieldCheck size={18} aria-hidden="true" /><p>Community reports are timestamped and pending moderation. They never override an operator feed. A live status must have a trusted source and fresh timestamp; otherwise availability remains unknown.</p></footer>
  </main>;
}
