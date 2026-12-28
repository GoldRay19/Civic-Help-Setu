import { useMemo, useState } from 'react';
import { AlertCircle, CalendarClock, ExternalLink, FileText, HeartHandshake, Info, ShieldCheck } from 'lucide-react';
import {
  createPrivateFollowUp,
  createStateProfile,
  filterStateProfiles,
  getStateRecordState,
  INDIAN_STATES_AND_UTS,
  readDomesticWorkerWorkspace,
  REGISTRATION_STATES,
  WORKER_GUIDANCE,
  writeDomesticWorkerWorkspace,
} from './domesticWorkerWelfareService';
import './DomesticWorkerWelfareGuide.css';

function Field({ label, children }) {
  return <label className="dww-field"><span>{label}</span>{children}</label>;
}

function StateProfileForm({ state, onSave, onCancel }) {
  const [registrationStatus, setRegistrationStatus] = useState('unknown');
  const [eligibility, setEligibility] = useState('Not published — confirm with the State authority.');
  const [renewal, setRenewal] = useState('Not published — confirm with the State authority.');
  const [benefits, setBenefits] = useState('Not published — confirm with the State authority.');
  const [complaintRoute, setComplaintRoute] = useState('Not published — confirm with the State authority.');
  const [department, setDepartment] = useState('');
  const [url, setUrl] = useState('');
  const [checkedAt, setCheckedAt] = useState('');
  const [error, setError] = useState('');
  const submit = (event) => {
    event.preventDefault();
    const result = createStateProfile({
      state,
      registrationStatus,
      eligibility,
      renewal,
      benefits,
      complaintRoute,
      source: { department, url, checkedAt },
    });
    if (!result.ok) { setError(result.errors.join(' ')); return; }
    onSave(result.profile);
  };
  return (
    <form className="dww-form" onSubmit={submit}>
      <div className="dww-heading"><div><small>State source record</small><h3>Add official domestic-worker information</h3></div><button type="button" className="dww-secondary" onClick={onCancel}>Close</button></div>
      <p className="dww-warning">Only enter information from a current State labour department or notified welfare-board source. The record remains a community-entered candidate pending review.</p>
      <Field label="Registration mechanism status"><select value={registrationStatus} onChange={(event) => setRegistrationStatus(event.target.value)}>{REGISTRATION_STATES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field>
      <Field label="Eligibility (max 500 characters)"><textarea value={eligibility} onChange={(event) => setEligibility(event.target.value)} maxLength={500} rows={2}/></Field>
      <Field label="Renewal (max 300 characters)"><textarea value={renewal} onChange={(event) => setRenewal(event.target.value)} maxLength={300} rows={2}/></Field>
      <Field label="Benefits (max 500 characters)"><textarea value={benefits} onChange={(event) => setBenefits(event.target.value)} maxLength={500} rows={2}/></Field>
      <Field label="Wage dispute / complaint route (max 500 characters)"><textarea value={complaintRoute} onChange={(event) => setComplaintRoute(event.target.value)} maxLength={500} rows={2}/></Field>
      <div className="dww-form-grid">
        <Field label="Labour department / welfare board"><input value={department} onChange={(event) => setDepartment(event.target.value)} maxLength={120} required/></Field>
        <Field label="Official source URL"><input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://" required/></Field>
        <Field label="Last checked date"><input type="date" value={checkedAt} onChange={(event) => setCheckedAt(event.target.value)} required/></Field>
      </div>
      {error && <p className="dww-error" role="alert">{error}</p>}
      <button type="submit">Save State source candidate</button>
    </form>
  );
}

export default function DomesticWorkerWelfareGuide() {
  const [workspace, setWorkspace] = useState(() => readDomesticWorkerWorkspace());
  const [selectedState, setSelectedState] = useState('Delhi');
  const [query, setQuery] = useState('');
  const [panel, setPanel] = useState('');
  const [eventDate, setEventDate] = useState(new Date().toISOString().slice(0, 10));
  const [event, setEvent] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const filtered = useMemo(() => filterStateProfiles(workspace.profiles, query), [workspace.profiles, query]);
  const profile = workspace.profiles.find((item) => item.state === selectedState) || null;
  const state = getStateRecordState(profile);

  const persist = (next, message) => {
    setWorkspace(next);
    const result = writeDomesticWorkerWorkspace(next);
    setError(result.ok ? '' : result.message);
    setNotice(message);
  };

  const saveProfile = (record) => {
    persist({ ...workspace, profiles: [record, ...workspace.profiles.filter((item) => item.state !== record.state)] }, 'State information saved locally as pending review.');
    setPanel('');
  };

  const saveFollowUp = (eventObject) => {
    eventObject.preventDefault();
    const result = createPrivateFollowUp({ state: selectedState, date: eventDate, event });
    if (!result.ok) { setError(result.error); return; }
    persist({ ...workspace, followUps: [result.entry, ...workspace.followUps] }, 'Private follow-up note saved in this browser.');
    setEvent('');
  };

  return (
    <main className="dww-page">
      <header className="dww-hero"><small>NSOC26 · Worker welfare access</small><h1>Domestic Worker Registration and State Welfare-Service Access Guide</h1><p>Check whether a State-specific registration or welfare route is documented, and prepare safe wage-dispute or workplace-support referrals.</p><div className="dww-warning"><AlertCircle size={18} aria-hidden="true"/><span>State schemes and registration systems vary. No State-specific scheme database is preloaded. Missing or unverified information is shown as unknown rather than inferred from another State.</span></div></header>

      <section className="dww-panel" aria-labelledby="dww-state-title">
        <div className="dww-heading"><div><small>State-by-State discovery</small><h2 id="dww-state-title">Select a State or Union Territory</h2></div><HeartHandshake size={22} aria-hidden="true"/></div>
        <div className="dww-state-select"><Field label="State / UT"><select value={selectedState} onChange={(event) => { setSelectedState(event.target.value); setError(''); }} >{INDIAN_STATES_AND_UTS.map((item) => <option key={item}>{item}</option>)}</select></Field><button type="button" onClick={() => setPanel('profile')}>Add / update official source</button></div>
        <div className={`dww-state-card dww-state-card--${state.status}`}><div><small>Registration mechanism</small><strong>{state.label}</strong><p>{state.detail}</p></div>{profile && <><dl><div><dt>Eligibility</dt><dd>{profile.eligibility}</dd></div><div><dt>Renewal</dt><dd>{profile.renewal}</dd></div><div><dt>Benefits</dt><dd>{profile.benefits}</dd></div><div><dt>Complaint route</dt><dd>{profile.complaintRoute}</dd></div></dl><p className="dww-source">{profile.source.department} · checked {profile.source.checkedAt}</p><a href={profile.source.url} target="_blank" rel="noreferrer">Open official source <ExternalLink size={13} aria-hidden="true"/></a><p className="dww-note">Community-entered source candidate — pending review, not a government confirmation.</p></>}</div>
        {!profile && <p className="dww-empty">No official source record is loaded for {selectedState}. Registration status, eligibility, renewal and benefits are unknown.</p>}
      </section>

      {panel === 'profile' && <section className="dww-panel"><StateProfileForm state={selectedState} onSave={saveProfile} onCancel={() => setPanel('')}/></section>}

      <section className="dww-panel" aria-labelledby="dww-guidance-title"><div className="dww-heading"><div><small>Safe service journey</small><h2 id="dww-guidance-title">Worker guidance</h2></div><ShieldCheck size={22} aria-hidden="true"/></div><div className="dww-guidance-grid">{WORKER_GUIDANCE.map((item) => <article key={item.id}><h3>{item.title}</h3><p>{item.detail}</p></article>)}</div><p className="dww-warning"><Info size={16} aria-hidden="true"/> If there is immediate danger, prioritize safety and contact local emergency services or a trusted support organization. This guide does not replace emergency support.</p></section>

      <section className="dww-panel" aria-labelledby="dww-followup-title"><div className="dww-heading"><div><small>Private local notes</small><h2 id="dww-followup-title">Registration / welfare follow-up chronology</h2></div><CalendarClock size={22} aria-hidden="true"/></div><form className="dww-form" onSubmit={saveFollowUp}><div className="dww-form-grid"><Field label="Date"><input type="date" value={eventDate} onChange={(event) => setEventDate(event.target.value)}/></Field><Field label="Event / follow-up note (max 180 characters)"><input value={event} onChange={(event) => setEvent(event.target.value)} maxLength={180} placeholder="Asked labour office about registration window" required/></Field></div><button type="submit">Save private follow-up note</button></form>{workspace.followUps.filter((item) => item.state === selectedState).map((item) => <article className="dww-followup" key={item.id}><strong>{new Date(item.date).toLocaleDateString()}</strong><p>{item.event}</p></article>)}</section>

      <section className="dww-panel"><div className="dww-heading"><div><small>Local source workspace</small><h2>Saved State source records</h2></div><FileText size={22} aria-hidden="true"/></div><Field label="Search saved State / department"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search State or labour authority"/></Field>{filtered.length ? filtered.map((item) => <button key={item.id} type="button" className="dww-profile-link" onClick={() => setSelectedState(item.state)}>{item.state} · {getStateRecordState(item).label}</button>) : <p className="dww-empty">No matching State source records.</p>}</section>

      {error && <p className="dww-error" role="alert">{error}</p>}
      {notice && <p className="dww-success" role="status">{notice}</p>}
      {workspace.error && <p className="dww-error" role="alert">{workspace.error}</p>}
      <footer className="dww-footer"><ShieldCheck size={18} aria-hidden="true"/><p>This workspace does not ask for worker identity documents, employer addresses or household details. Confirm registration and welfare routes with the relevant State labour authority.</p></footer>
    </main>
  );
}
