import { useMemo, useState } from 'react';
import { AlertCircle, Clock3, ExternalLink, Info, MapPin, ShieldCheck, Toilet } from 'lucide-react';
import {
  createAmenityObservation,
  createMaintenanceReport,
  createToiletFacility,
  EVIDENCE_SOURCES,
  findAmenityContradictions,
  getAccessibleAmenityLabel,
  getAmenityFreshness,
  readToiletWorkspace,
  TOILET_AMENITIES,
  writeToiletWorkspace,
} from './publicToiletDisclosureService';
import './PublicToiletDisclosureCards.css';

const COPY = {
  en: {
    title: 'Public Toilet Functional-Amenity Inspection and Maintenance Disclosure',
    subtitle: 'Review time-stamped amenity information, separate operator-confirmed data from community reports and flag maintenance issues.',
    warning: 'No live local-body toilet directory is connected. Facility and amenity details remain unverified until supported by a current source.',
    addFacility: 'Add facility candidate',
    empty: 'No facility records are loaded. Check the responsible local body’s official facility list.',
  },
  hi: {
    title: 'सार्वजनिक शौचालय सुविधा निरीक्षण और रखरखाव जानकारी',
    subtitle: 'समय सहित सुविधा की जानकारी देखें और ऑपरेटर द्वारा पुष्टि की गई जानकारी को सामुदायिक रिपोर्ट से अलग रखें।',
    warning: 'नगर निकाय की लाइव शौचालय निर्देशिका उपलब्ध नहीं है। वर्तमान स्रोत मिलने तक सुविधा की जानकारी अप्रमाणित रहेगी।',
    addFacility: 'सुविधा रिकॉर्ड जोड़ें',
    empty: 'कोई सुविधा रिकॉर्ड उपलब्ध नहीं है। संबंधित नगर निकाय की आधिकारिक सूची देखें।',
  },
};

function Field({ label, children }) {
  return <label className="ptd-field"><span>{label}</span>{children}</label>;
}

function FacilityForm({ onSave, onCancel }) {
  const [name, setName] = useState('');
  const [locality, setLocality] = useState('');
  const [localBody, setLocalBody] = useState('');
  const [openingSchedule, setOpeningSchedule] = useState('Not published');
  const [contactRoute, setContactRoute] = useState('');
  const [error, setError] = useState('');
  const submit = (event) => {
    event.preventDefault();
    const result = createToiletFacility({ name, locality, localBody, openingSchedule, contactRoute });
    if (!result.ok) { setError(result.errors.join(' ')); return; }
    onSave(result.facility);
  };
  return <form className="ptd-form" onSubmit={submit}><div className="ptd-heading"><div><small>Local facility candidate</small><h3>Add a public toilet facility</h3></div><button type="button" className="ptd-secondary" onClick={onCancel}>Close</button></div><div className="ptd-form-grid"><Field label="Facility name"><input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required/></Field><Field label="Public locality"><input value={locality} onChange={(event) => setLocality(event.target.value)} maxLength={120} required/></Field><Field label="Responsible local body"><input value={localBody} onChange={(event) => setLocalBody(event.target.value)} maxLength={120} required/></Field><Field label="Opening schedule"><input value={openingSchedule} onChange={(event) => setOpeningSchedule(event.target.value)} maxLength={160} required/></Field><Field label="Official local-body contact route"><input value={contactRoute} onChange={(event) => setContactRoute(event.target.value)} maxLength={180} placeholder="Official portal / ward office"/></Field></div>{error && <p className="ptd-error" role="alert">{error}</p>}<button type="submit">Save facility candidate</button></form>;
}

function FacilityCard({ facility, observations, conflicts, onReport, onMaintenance }) {
  const latest = TOILET_AMENITIES.map((amenity) => {
    const record = observations.filter((item) => item.facilityId === facility.id && item.amenityId === amenity.id).sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt))[0];
    return { amenity, record, freshness: getAmenityFreshness(record) };
  });
  const conflictCount = conflicts.filter((item) => item.key.startsWith(facility.id + '|')).length;
  return <article className="ptd-card"><header><div><small>Community-entered facility candidate</small><h3>{facility.name}</h3><p><MapPin size={14} aria-hidden="true"/> {facility.locality}</p></div><span>Pending review</span></header><p className="ptd-meta">Opening schedule: {facility.openingSchedule}</p><p className="ptd-meta">Responsible local body: {facility.localBody}</p>{facility.contactRoute && <p><a href={facility.contactRoute.startsWith('http') ? facility.contactRoute : undefined}>{facility.contactRoute} <ExternalLink size={13} aria-hidden="true"/></a></p>}<h4>Amenity inspection card</h4><div className="ptd-amenities">{latest.map(({ amenity, record, freshness }) => <div key={amenity.id} className="ptd-amenity"><div><strong>{amenity.label}</strong><span className={`ptd-state ptd-state--${freshness.status}`}>{freshness.label}</span></div>{record ? <p>{freshness.evidenceLabel || EVIDENCE_SOURCES.find((item) => item.value === record.evidenceSource)?.label} · {new Date(record.observedAt).toLocaleString()}</p> : <p>No inspection record</p>}</div>)}</div>{conflictCount > 0 && <p className="ptd-conflict" role="status"><AlertCircle size={15} aria-hidden="true"/> {conflictCount} contradictory amenity report(s) need review.</p>}<div className="ptd-actions"><button type="button" onClick={() => onReport(facility.id)}>Record amenity inspection</button><button type="button" className="ptd-secondary" onClick={() => onMaintenance(facility.id)}>Report maintenance issue</button></div></article>;
}

export default function PublicToiletDisclosureCards() {
  const [workspace, setWorkspace] = useState(() => readToiletWorkspace());
  const [language, setLanguage] = useState('en');
  const [panel, setPanel] = useState('');
  const [facilityId, setFacilityId] = useState('');
  const [amenityId, setAmenityId] = useState('running-water');
  const [status, setStatus] = useState('unknown');
  const [evidenceSource, setEvidenceSource] = useState('community-reported');
  const [observedAt, setObservedAt] = useState(new Date().toISOString().slice(0, 16));
  const [details, setDetails] = useState('');
  const [issue, setIssue] = useState('water');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const copy = COPY[language];
  const conflicts = useMemo(() => findAmenityContradictions(workspace.observations), [workspace.observations]);
  const selectedFacility = workspace.facilities.find((item) => item.id === facilityId);

  const persist = (next, message) => {
    setWorkspace(next);
    const result = writeToiletWorkspace(next);
    setError(result.ok ? '' : result.message);
    setNotice(message);
  };

  const saveFacility = (facility) => {
    persist({ ...workspace, facilities: [facility, ...workspace.facilities] }, 'Facility candidate saved locally and marked pending review.');
    setPanel('');
  };

  const saveAmenity = (event) => {
    event.preventDefault();
    const result = createAmenityObservation({ facilityId, amenityId, status, evidenceSource, observedAt, details });
    if (!result.ok) { setError(result.error); return; }
    persist({ ...workspace, observations: [result.observation, ...workspace.observations] }, 'Amenity observation saved with evidence source and timestamp.');
    setPanel('');
    setDetails('');
  };

  const saveMaintenance = (event) => {
    event.preventDefault();
    const result = createMaintenanceReport({ facilityId, issue, observedAt, details });
    if (!result.ok) { setError(result.error); return; }
    persist({ ...workspace, maintenanceReports: [result.report, ...workspace.maintenanceReports] }, 'Maintenance issue saved locally as pending review.');
    setPanel('');
    setDetails('');
  };

  return (
    <main className="ptd-page">
      <header className="ptd-hero"><div className="ptd-language"><span>Language / भाषा</span><button type="button" className={language === 'en' ? 'is-active' : ''} onClick={() => setLanguage('en')}>English</button><button type="button" className={language === 'hi' ? 'is-active' : ''} onClick={() => setLanguage('hi')}>हिन्दी</button></div><small>NSOC26 · Public sanitation</small><h1>{copy.title}</h1><p>{copy.subtitle}</p><div className="ptd-warning"><Info size={18} aria-hidden="true"/><span>{copy.warning}</span></div></header>

      <section className="ptd-panel" aria-labelledby="ptd-directory-title"><div className="ptd-heading"><div><small>Time-stamped disclosure cards</small><h2 id="ptd-directory-title">Public toilet facilities</h2></div><button type="button" onClick={() => setPanel('facility')}>{copy.addFacility}</button></div>{workspace.facilities.length ? <div className="ptd-grid">{workspace.facilities.map((facility) => <FacilityCard key={facility.id} facility={facility} observations={workspace.observations} conflicts={conflicts} onReport={(id) => { setFacilityId(id); setPanel('amenity'); }} onMaintenance={(id) => { setFacilityId(id); setPanel('maintenance'); }}/>)}</div> : <p className="ptd-empty">{copy.empty}</p>}</section>

      {panel === 'facility' && <section className="ptd-panel"><FacilityForm onSave={saveFacility} onCancel={() => setPanel('')}/></section>}
      {panel === 'amenity' && selectedFacility && <section className="ptd-panel"><form className="ptd-form" onSubmit={saveAmenity}><div className="ptd-heading"><div><small>Inspection / observation</small><h2>Record amenity status</h2><p>{selectedFacility.name}</p></div><button type="button" className="ptd-secondary" onClick={() => setPanel('')}>Close</button></div><div className="ptd-form-grid"><Field label="Amenity"><select value={amenityId} onChange={(event) => setAmenityId(event.target.value)}>{TOILET_AMENITIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field><Field label="Status"><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="unknown">Unknown</option><option value="available">Available</option><option value="unavailable">Unavailable</option></select></Field><Field label="Evidence source"><select value={evidenceSource} onChange={(event) => setEvidenceSource(event.target.value)}>{EVIDENCE_SOURCES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field><Field label="Observed / inspected at"><input type="datetime-local" value={observedAt} onChange={(event) => setObservedAt(event.target.value)}/></Field></div><Field label="Details (max 240 characters)"><textarea value={details} onChange={(event) => setDetails(event.target.value)} maxLength={240} rows={2}/></Field><p className="ptd-muted">Official records, operator-confirmed reports and community observations are displayed as separate evidence classes. Volatile status expires based on its source type.</p>{error && <p className="ptd-error" role="alert">{error}</p>}<button type="submit">Save amenity observation</button></form></section>}

      {panel === 'maintenance' && selectedFacility && <section className="ptd-panel"><form className="ptd-form" onSubmit={saveMaintenance}><div className="ptd-heading"><div><small>Maintenance disclosure</small><h2>Report a maintenance issue</h2><p>{selectedFacility.name}</p></div><button type="button" className="ptd-secondary" onClick={() => setPanel('')}>Close</button></div><Field label="Issue category"><select value={issue} onChange={(event) => setIssue(event.target.value)}><option value="water">Water supply</option><option value="cleaning">Cleaning</option><option value="lighting">Lighting</option><option value="accessibility">Accessibility</option><option value="disposal-bin">Menstrual hygiene disposal bin</option><option value="other">Other</option></select></Field><Field label="Observed at"><input type="datetime-local" value={observedAt} onChange={(event) => setObservedAt(event.target.value)}/></Field><Field label="Details (max 300 characters)"><textarea value={details} onChange={(event) => setDetails(event.target.value)} maxLength={300} rows={2}/></Field><p className="ptd-muted">Reporter identity is not collected or shown publicly. The report remains pending review.</p>{error && <p className="ptd-error" role="alert">{error}</p>}<button type="submit">Save maintenance report</button></form></section>}

      {workspace.maintenanceReports.length > 0 && <section className="ptd-panel"><h2>Maintenance reports</h2>{workspace.maintenanceReports.map((item) => <article className="ptd-report" key={item.id}><strong>{workspace.facilities.find((facility) => facility.id === item.facilityId)?.name || 'Facility removed'} · {item.issue}</strong><p>{new Date(item.observedAt).toLocaleString()} · Pending review</p><p>{item.details}</p></article>)}</section>}
      {error && <p className="ptd-error" role="alert">{error}</p>}{notice && <p className="ptd-success" role="status">{notice}</p>}{workspace.error && <p className="ptd-error" role="alert">{workspace.error}</p>}
      <footer className="ptd-footer"><ShieldCheck size={18} aria-hidden="true"/><p>Opening hours, water, cleaning and other amenities can change. Recheck expired claims and use the responsible local body’s official route for maintenance follow-up.</p></footer>
    </main>
  );
}
