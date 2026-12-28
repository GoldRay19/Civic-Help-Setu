import { useMemo, useState } from 'react';
import { AlertCircle, ExternalLink, MapPin, ShieldCheck, Trees } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../services/accessControl';
import {
  AMENITY_EVIDENCE,
  createParkMaintenanceReport,
  createParkRecord,
  filterParks,
  getAmenityState,
  getParkSourceState,
  MAINTENANCE_CATEGORIES,
  moderateParkMaintenanceReport,
  moderateParkRecord,
  PARK_AMENITIES,
  readParkModerationAudit,
  readParkWorkspace,
  writeParkWorkspace,
} from './publicParkDirectoryService';
import './PublicParkDirectory.css';

function Field({ label, children }) {
  return <label className="ppd-field"><span>{label}</span>{children}</label>;
}

function ParkForm({ existing, onSave, onCancel }) {
  const [name, setName] = useState('');
  const [locality, setLocality] = useState('');
  const [district, setDistrict] = useState('');
  const [openingHours, setOpeningHours] = useState('Not published');
  const [contactRoute, setContactRoute] = useState('');
  const [accessibilityNotes, setAccessibilityNotes] = useState('');
  const [authority, setAuthority] = useState('');
  const [url, setUrl] = useState('');
  const [checkedAt, setCheckedAt] = useState('');
  const [observedAt, setObservedAt] = useState(new Date().toISOString().slice(0, 16));
  const [evidenceSource, setEvidenceSource] = useState('community-reported');
  const [amenities, setAmenities] = useState(() => PARK_AMENITIES.map((item) => ({ id: item.id, status: 'unknown', evidenceSource: 'unknown', observedAt: null })));
  const [error, setError] = useState('');
  const updateAmenity = (id, status) => setAmenities((current) => current.map((item) => item.id === id ? {
    ...item,
    status,
    evidenceSource: status === 'unknown' ? 'unknown' : evidenceSource,
    observedAt: status === 'unknown' ? null : observedAt,
  } : item));
  const submit = (event) => {
    event.preventDefault();
    const result = createParkRecord({
      name, locality, district, openingHours, contactRoute, accessibilityNotes,
      amenities,
      source: { authority, url, checkedAt },
    }, existing);
    if (!result.ok) { setError(result.errors.join(' ')); return; }
    onSave(result.park);
  };
  return (
    <form className="ppd-form" onSubmit={submit}>
      <div className="ppd-heading"><div><small>Park directory submission</small><h3>Add a public park candidate</h3></div><button type="button" className="ppd-secondary" onClick={onCancel}>Close</button></div>
      <p className="ppd-warning">Park candidates require an official local-body source and are not publicly listed until an administrator approves them. Do not add private residential addresses or personal contact details.</p>
      <div className="ppd-form-grid">
        <Field label="Park name"><input value={name} onChange={(event) => setName(event.target.value)} maxLength={140} required/></Field>
        <Field label="Public locality"><input value={locality} onChange={(event) => setLocality(event.target.value)} maxLength={140} required/></Field>
        <Field label="District"><input value={district} onChange={(event) => setDistrict(event.target.value)} maxLength={100} required/></Field>
        <Field label="Opening hours"><input value={openingHours} onChange={(event) => setOpeningHours(event.target.value)} maxLength={160} required/></Field>
        <Field label="Official contact / complaint route"><input value={contactRoute} onChange={(event) => setContactRoute(event.target.value)} maxLength={180} placeholder="Local-body portal / ward office"/></Field>
        <Field label="Accessibility notes"><textarea value={accessibilityNotes} onChange={(event) => setAccessibilityNotes(event.target.value)} maxLength={500} rows={2}/></Field>
      </div>
      <h4>Amenity status</h4>
      <div className="ppd-form-grid">
        <Field label="Evidence source for checked amenities"><select value={evidenceSource} onChange={(event) => setEvidenceSource(event.target.value)}>{AMENITY_EVIDENCE.filter((item) => item.value !== 'unknown').map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field>
        <Field label="Inspection / confirmation date"><input type="datetime-local" value={observedAt} onChange={(event) => setObservedAt(event.target.value)}/></Field>
      </div>
      <div className="ppd-amenity-form">{PARK_AMENITIES.map((item) => <Field key={item.id} label={item.label}><select value={amenities.find((entry) => entry.id === item.id)?.status || 'unknown'} onChange={(event) => updateAmenity(item.id, event.target.value)}><option value="unknown">Unknown</option><option value="available">Available</option><option value="unavailable">Unavailable</option></select></Field>)}</div>
      <h4>Official local-body source</h4>
      <div className="ppd-form-grid">
        <Field label="Responsible authority"><input value={authority} onChange={(event) => setAuthority(event.target.value)} maxLength={120} required/></Field>
        <Field label="Official source URL"><input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://" required/></Field>
        <Field label="Last checked"><input type="date" value={checkedAt} onChange={(event) => setCheckedAt(event.target.value)} required/></Field>
      </div>
      {error && <p className="ppd-error" role="alert">{error}</p>}
      <button type="submit">Submit park for review</button>
    </form>
  );
}

function ParkCard({ park, onReport }) {
  const source = getParkSourceState(park.source);
  return (
    <article className="ppd-card">
      <header><div><small>{park.district}</small><h3>{park.name}</h3><p><MapPin size={14} aria-hidden="true"/> {park.locality}</p></div><span className={`ppd-source ppd-source--${source.status}`}>{source.label}</span></header>
      <p className="ppd-meta">Opening hours: {park.openingHours}</p>
      <p className="ppd-meta">Local-body contact: {park.contactRoute || 'Not published'}</p>
      <p className="ppd-meta">{park.accessibilityNotes || 'Accessibility information not published'}</p>
      <div className="ppd-amenities">{PARK_AMENITIES.map((item) => {
        const amenity = park.amenities.find((entry) => entry.id === item.id);
        const state = getAmenityState(amenity);
        return <div key={item.id}><strong>{item.label}</strong><span className={`ppd-amenity-state ppd-amenity-state--${state.status}`}>{state.label}</span>{amenity && amenity.status !== 'unknown' && <small>{state.evidenceLabel || 'Evidence'} · {new Date(amenity.observedAt).toLocaleDateString()}</small>}</div>;
      })}</div>
      <a href={park.source.url} target="_blank" rel="noreferrer">{park.source.authority} source <ExternalLink size={13} aria-hidden="true"/></a>
      <button type="button" className="ppd-secondary" onClick={() => onReport(park.id)}>Report maintenance issue</button>
    </article>
  );
}

export default function PublicParkDirectory() {
  const { user } = useAuth();
  const canModerate = can('parks.moderate', user);
  const [workspace, setWorkspace] = useState(() => readParkWorkspace());
  const [panel, setPanel] = useState('');
  const [query, setQuery] = useState('');
  const [district, setDistrict] = useState('');
  const [amenity, setAmenity] = useState('');
  const [parkId, setParkId] = useState('');
  const [category, setCategory] = useState('other');
  const [observedAt, setObservedAt] = useState(new Date().toISOString().slice(0, 16));
  const [details, setDetails] = useState('');
  const [moderationReason, setModerationReason] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const publicParks = useMemo(() => filterParks(workspace.parks.filter((item) => item.status === 'approved'), { query, district, amenity }), [workspace.parks, query, district, amenity]);
  const pendingParks = workspace.parks.filter((item) => item.status === 'pending-review');
  const pendingReports = workspace.maintenanceReports.filter((item) => item.status === 'pending-review');
  const audit = useMemo(() => {
    if (!canModerate) return [];
    try { return readParkModerationAudit(workspace.parks, workspace.maintenanceReports); }
    catch { return []; }
  }, [canModerate, workspace.parks, workspace.maintenanceReports]);

  const persist = (next, message) => {
    setWorkspace(next);
    const result = writeParkWorkspace(next);
    setError(result.ok ? '' : result.message);
    setNotice(message);
  };

  const savePark = (park) => {
    persist({ ...workspace, parks: [park, ...workspace.parks] }, 'Park candidate submitted. It will appear in the public directory after admin approval.');
    setPanel('');
  };

  const saveMaintenanceReport = (event) => {
    event.preventDefault();
    const result = createParkMaintenanceReport({ parkId, category, observedAt, details });
    if (!result.ok) { setError(result.error); return; }
    persist({ ...workspace, maintenanceReports: [result.report, ...workspace.maintenanceReports] }, 'Maintenance report submitted anonymously and marked pending review.');
    setPanel('');
    setDetails('');
  };

  const moderatePark = (park, decision) => {
    try {
      const result = moderateParkRecord(park, decision, moderationReason);
      if (!result.ok) { setError(result.error); return; }
      persist({ ...workspace, parks: workspace.parks.map((item) => item.id === park.id ? result.park : item) }, 'Park moderation decision saved with an audit entry.');
      setModerationReason('');
    } catch (moderationError) { setError(moderationError.message); }
  };

  const moderateReport = (report, decision) => {
    try {
      const result = moderateParkMaintenanceReport(report, decision, moderationReason);
      if (!result.ok) { setError(result.error); return; }
      persist({ ...workspace, maintenanceReports: workspace.maintenanceReports.map((item) => item.id === report.id ? result.report : item) }, 'Maintenance report decision saved with an audit entry.');
      setModerationReason('');
    } catch (moderationError) { setError(moderationError.message); }
  };

  return (
    <main className="ppd-page">
      <header className="ppd-hero"><small>NSOC26 · Public parks and recreation</small><h1>Public Park Facility Directory with Maintenance Reporting</h1><p>Find approved park facilities, compare accessibility and amenity details, and submit maintenance observations.</p><div className="ppd-warning"><AlertCircle size={18} aria-hidden="true"/><span>No live municipal park registry is connected. Public listings are approved source-backed records; candidate submissions remain hidden until reviewed.</span></div></header>

      <section className="ppd-panel" aria-labelledby="ppd-directory-title"><div className="ppd-heading"><div><small>Approved local-body records</small><h2 id="ppd-directory-title">Public park directory</h2></div><Trees size={22} aria-hidden="true" /></div><div className="ppd-filters"><Field label="Search park / locality"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, locality or district"/></Field><Field label="District"><input value={district} onChange={(event) => setDistrict(event.target.value)} placeholder="Filter by district"/></Field><Field label="Amenity"><select value={amenity} onChange={(event) => setAmenity(event.target.value)}><option value="">Any amenity</option>{PARK_AMENITIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field></div>{publicParks.length ? <div className="ppd-grid">{publicParks.map((park) => <ParkCard key={park.id} park={park} onReport={(id) => { setParkId(id); setPanel('report'); }}/>)}</div> : <p className="ppd-empty">No approved parks match these filters. Clear filters or submit a source-backed park candidate for review.</p>}<button type="button" onClick={() => setPanel('new')}>Suggest a public park listing</button></section>

      {panel === 'new' && <section className="ppd-panel"><ParkForm existing={workspace.parks} onSave={savePark} onCancel={() => setPanel('')}/></section>}
      {panel === 'report' && <section className="ppd-panel"><form className="ppd-form" onSubmit={saveMaintenanceReport}><div className="ppd-heading"><div><small>Anonymous maintenance report</small><h2>Report a park issue</h2></div><button type="button" className="ppd-secondary" onClick={() => setPanel('')}>Close</button></div><Field label="Issue category"><select value={category} onChange={(event) => setCategory(event.target.value)}>{MAINTENANCE_CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field><Field label="Observed at"><input type="datetime-local" value={observedAt} onChange={(event) => setObservedAt(event.target.value)}/></Field><Field label="Factual details (max 500 characters)"><textarea value={details} onChange={(event) => setDetails(event.target.value)} maxLength={500} rows={3} required/></Field><p className="ppd-muted">Reporter identity is not collected. Do not include personal phone numbers, names or private addresses.</p>{error && <p className="ppd-error" role="alert">{error}</p>}<button type="submit">Submit maintenance report</button></form></section>}

      {workspace.parks.filter((item) => item.status === 'pending-review').length > 0 && <section className="ppd-panel"><h2>My local park candidates</h2>{workspace.parks.filter((item) => item.status === 'pending-review').map((park) => <article className="ppd-pending" key={park.id}><strong>{park.name}</strong><p>{park.locality} · Pending admin review</p></article>)}</section>}

      {canModerate && <section className="ppd-panel" aria-labelledby="ppd-moderation-title"><div className="ppd-heading"><div><small>Administrator controls</small><h2 id="ppd-moderation-title">Moderation queue</h2></div><ShieldCheck size={22} aria-hidden="true"/></div><Field label="Reason for moderation decision"><input value={moderationReason} onChange={(event) => setModerationReason(event.target.value)} maxLength={300} placeholder="Required for each action"/></Field>{pendingParks.map((park) => <article className="ppd-moderation-item" key={park.id}><strong>{park.name} · {park.locality}</strong><p>{park.source.authority} · {park.source.url}</p><div><button type="button" onClick={() => moderatePark(park, 'approved')}>Approve</button><button type="button" className="ppd-secondary" onClick={() => moderatePark(park, 'needs-correction')}>Needs correction</button><button type="button" className="ppd-danger" onClick={() => moderatePark(park, 'rejected')}>Reject</button></div></article>)}{pendingReports.map((report) => <article className="ppd-moderation-item" key={report.id}><strong>Maintenance report · {MAINTENANCE_CATEGORIES.find((item) => item.value === report.category)?.label}</strong><p>{report.details}</p><div><button type="button" onClick={() => moderateReport(report, 'acknowledged')}>Acknowledge</button><button type="button" onClick={() => moderateReport(report, 'resolved')}>Resolve</button><button type="button" className="ppd-danger" onClick={() => moderateReport(report, 'rejected')}>Reject</button></div></article>)}{!pendingParks.length && !pendingReports.length && <p className="ppd-empty">No pending park or maintenance submissions.</p>}<div className="ppd-audit"><h3>Moderation change history</h3>{audit.length ? audit.map((item, index) => <p key={item.changedAt + index}><strong>{item.action}</strong> · {item.subject} · {item.actor} · {item.reason}</p>) : <p>No moderation actions recorded.</p>}</div></section>}

      {error && <p className="ppd-error" role="alert">{error}</p>}{notice && <p className="ppd-success" role="status">{notice}</p>}{workspace.error && <p className="ppd-error" role="alert">{workspace.error}</p>}
      <footer className="ppd-footer"><ShieldCheck size={18} aria-hidden="true"/><p>Admin controls are role-gated and every moderation action is recorded in the change history. This browser-only prototype is not a substitute for server-side authorization or a shared municipal records API.</p></footer>
    </main>
  );
}
