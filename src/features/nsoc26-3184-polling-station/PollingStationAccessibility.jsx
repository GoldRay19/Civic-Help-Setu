import { useMemo, useState } from 'react';
import { Accessibility, AlertTriangle, CheckCircle2, ExternalLink, FileDown, MapPin, ShieldCheck, Vote } from 'lucide-react';
import {
  ACCESSIBILITY_OBSERVATION_GUIDANCE,
  createOfflineChecklistText,
  ECI_OFFICIAL_SOURCES,
  getAccessibilityReportNotice,
  getECIContactSummary,
  getFacilityChecklistSummary,
  getPollingFacilityItem,
  getStationBoundaryNotice,
  getStationSnapshotStatus,
  getVoterPrivacyNotice,
  POLL_DAY_PREPARATION,
  POLLING_AMF_ITEMS,
  validateFacilityObservation,
  validateStationSnapshot,
} from './pollingStationAccessibilityService';
import './PollingStationAccessibility.css';

function Panel({ eyebrow, title, children }) {
  return <section className="psa-panel"><div className="psa-panel-heading"><div><small>{eyebrow}</small><h2>{title}</h2></div></div>{children}</section>;
}

function Field({ label, children }) {
  return <label className="psa-field"><span>{label}</span>{children}</label>;
}

export default function PollingStationAccessibility() {
  const [completed, setCompleted] = useState([]);
  const [snapshotForm, setSnapshotForm] = useState({
    stationName: '',
    locality: '',
    district: '',
    state: '',
    sourceUrl: '',
    lastVerifiedAt: new Date().toISOString().slice(0, 10),
    electionCycle: '',
    boundaryChanged: false,
    boundaryChangeNote: '',
  });
  const [snapshot, setSnapshot] = useState(null);
  const [snapshotErrors, setSnapshotErrors] = useState([]);
  const [observationForm, setObservationForm] = useState({
    stationPublicName: '',
    facilityId: 'ramp',
    observedAt: new Date().toISOString().slice(0, 10),
    location: '',
    details: '',
  });
  const [observationErrors, setObservationErrors] = useState([]);
  const [observations, setObservations] = useState([]);
  const [observationNotice, setObservationNotice] = useState('');
  const summary = useMemo(() => getFacilityChecklistSummary(completed), [completed]);

  const toggleFacility = (id, checked) => {
    setCompleted((current) => checked ? [...new Set([...current, id])] : current.filter((item) => item !== id));
  };

  const updateSnapshot = (key, value) => setSnapshotForm((current) => ({ ...current, [key]: value }));
  const updateObservation = (key, value) => setObservationForm((current) => ({ ...current, [key]: value }));

  const saveSnapshot = (event) => {
    event.preventDefault();
    const result = validateStationSnapshot(snapshotForm);
    if (!result.ok) {
      setSnapshotErrors(result.errors);
      return;
    }
    setSnapshot(result.snapshot);
    setSnapshotErrors([]);
  };

  const saveObservation = (event) => {
    event.preventDefault();
    const result = validateFacilityObservation(observationForm);
    if (!result.ok) {
      setObservationErrors(result.errors);
      setObservationNotice('');
      return;
    }
    setObservations((current) => [...current, result.observation]);
    setObservationErrors([]);
    setObservationNotice('Non-identifying observation saved in this page session only.');
    setObservationForm((current) => ({ ...current, details: '', location: '' }));
  };

  const downloadChecklist = () => {
    const blob = new Blob([createOfflineChecklistText(completed)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'polling-station-accessibility-checklist.txt';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const snapshotStatus = getStationSnapshotStatus(snapshot || undefined);

  return (
    <main className="psa-page">
      <header className="psa-hero">
        <div className="psa-kicker"><Accessibility size={17} aria-hidden="true"/> NSOC26 · Accessible elections</div>
        <h1>Polling-Station Facility Readiness and Accessibility Verification Checklist</h1>
        <p>Use official Election Commission services to check the current polling station, review published accessibility arrangements and prepare non-identifying observations about missing facilities.</p>
        <div className="psa-critical"><AlertTriangle size={19} aria-hidden="true"/><p>This guide never asks for a voter ID / EPIC number and does not reveal, infer or store an individual's polling assignment. Use ECI's official lookup directly.</p></div>
      </header>

      <Panel eyebrow="Official polling-station lookup" title="Check your current station through ECI">
        <div className="psa-lookup-grid">
          <a className="psa-lookup-card" href="https://electoralsearch.eci.gov.in/" target="_blank" rel="noreferrer"><MapPin size={21}/><strong>ECI Electoral Search</strong><span>Find the current polling station through the official electoral search service.</span><small>Opens ECI in a new tab <ExternalLink size={12}/></small></a>
          <a className="psa-lookup-card" href="https://www.eci.gov.in/electors" target="_blank" rel="noreferrer"><Vote size={21}/><strong>ECI Electors services</strong><span>Official services for polling station, ERO, BLO and electoral-roll information.</span><small>Opens ECI in a new tab <ExternalLink size={12}/></small></a>
          <a className="psa-lookup-card" href="https://www.eci.gov.in/saksham-app" target="_blank" rel="noreferrer"><Accessibility size={21}/><strong>Saksham / ECINET assistance</strong><span>Review accessibility support, wheelchair and pick-up / drop assistance routes.</span><small>Opens ECI in a new tab <ExternalLink size={12}/></small></a>
        </div>
        <div className="psa-note"><ShieldCheck size={18}/><p>{getECIContactSummary()}</p></div>
        <div className="psa-warning-text">{getStationBoundaryNotice()}</div>
      </Panel>

      <Panel eyebrow="Published station information" title="Record a public-source station snapshot">
        <p className="psa-muted">Optional public-source snapshot only. Do not enter a voter's name, EPIC, roll serial or personal address. The snapshot is not linked to any person and must be rechecked after station rationalisation or boundary changes.</p>
        <form className="psa-form" onSubmit={saveSnapshot}>
          <div className="psa-form-grid">
            <Field label="Public polling-station name"><input required maxLength={160} value={snapshotForm.stationName} onChange={(event) => updateSnapshot('stationName', event.target.value)}/></Field>
            <Field label="Public locality / ward"><input required maxLength={120} value={snapshotForm.locality} onChange={(event) => updateSnapshot('locality', event.target.value)}/></Field>
            <Field label="District"><input required maxLength={100} value={snapshotForm.district} onChange={(event) => updateSnapshot('district', event.target.value)}/></Field>
            <Field label="State / union territory"><input required maxLength={80} value={snapshotForm.state} onChange={(event) => updateSnapshot('state', event.target.value)}/></Field>
            <Field label="Official source URL"><input required type="url" placeholder="https://eci.gov.in/..." value={snapshotForm.sourceUrl} onChange={(event) => updateSnapshot('sourceUrl', event.target.value)}/></Field>
            <Field label="Source last checked"><input required type="date" value={snapshotForm.lastVerifiedAt} onChange={(event) => updateSnapshot('lastVerifiedAt', event.target.value)}/></Field>
            <Field label="Election cycle / notification"><input maxLength={80} value={snapshotForm.electionCycle} onChange={(event) => updateSnapshot('electionCycle', event.target.value)} placeholder="Optional public label"/></Field>
          </div>
          <label className="psa-checkbox"><input type="checkbox" checked={snapshotForm.boundaryChanged} onChange={(event) => updateSnapshot('boundaryChanged', event.target.checked)}/><span>Boundary, polling part or station change has been reported</span></label>
          {snapshotForm.boundaryChanged && <Field label="Public notice / change note"><input maxLength={200} value={snapshotForm.boundaryChangeNote} onChange={(event) => updateSnapshot('boundaryChangeNote', event.target.value)}/></Field>}
          {snapshotErrors.length > 0 && <ul className="psa-errors" role="alert">{snapshotErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="psa-button">Save public-source snapshot</button>
        </form>
        {snapshot && <article className="psa-snapshot">
          <div><strong>{snapshot.stationName}</strong><span>{snapshot.locality}, {snapshot.district}, {snapshot.state}</span></div>
          <span className={'psa-status psa-status--' + snapshotStatus.status}>{snapshotStatus.label}</span>
          <p className="psa-muted">Source checked: {snapshot.lastVerifiedAt} · {snapshot.electionCycle || 'No election-cycle label'}</p>
          <a href={snapshot.sourceUrl} target="_blank" rel="noreferrer">Open source <ExternalLink size={13}/></a>
          {snapshot.boundaryChangeNote && <p className="psa-warning-text">{snapshot.boundaryChangeNote}</p>}
        </article>}
      </Panel>

      <Panel eyebrow="Assured Minimum Facilities" title="Review the station readiness checklist">
        <p className="psa-muted">ECI's March 2026 directions include drinking water, shaded waiting area, toilet with water, adequate lighting, ramp, voting compartment, signage, benches and Voter Assistance Booths. This checklist is for observation and preparation; it does not certify a station.</p>
        <div className="psa-progress-heading"><div><strong>{summary.percent}%</strong><span>{summary.label}</span></div><button type="button" className="psa-button psa-button--quiet" onClick={downloadChecklist}><FileDown size={15}/> Download offline checklist</button></div>
        <div className="psa-progress" role="progressbar" aria-label="Polling station checklist progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={summary.percent}><span style={{ width: summary.percent + '%' }}/></div>
        <div className="psa-checklist">
          {POLLING_AMF_ITEMS.map((item) => <label className="psa-check-item" key={item.id}>
            <input type="checkbox" checked={completed.includes(item.id)} onChange={(event) => toggleFacility(item.id, event.target.checked)}/>
            <span><strong>{item.title}</strong><small>{item.detail}</small></span>
          </label>)}
        </div>
        <p className="psa-muted">The checklist can be downloaded as a text file for offline use. Saved checks remain in page memory until the page is closed.</p>
      </Panel>

      <Panel eyebrow="Non-identifying feedback" title="Record a missing facility observation">
        <p className="psa-muted">{getAccessibilityReportNotice()}</p>
        <form className="psa-form" onSubmit={saveObservation}>
          <div className="psa-form-grid">
            <Field label="Public polling-station name"><input required maxLength={160} value={observationForm.stationPublicName} onChange={(event) => updateObservation('stationPublicName', event.target.value)}/></Field>
            <Field label="Facility observed"><select value={observationForm.facilityId} onChange={(event) => updateObservation('facilityId', event.target.value)}>{POLLING_AMF_ITEMS.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></Field>
            <Field label="Observation date"><input required type="date" value={observationForm.observedAt} onChange={(event) => updateObservation('observedAt', event.target.value)}/></Field>
            <Field label="Public location detail (optional)"><input maxLength={160} value={observationForm.location} onChange={(event) => updateObservation('location', event.target.value)} placeholder="e.g. main entrance"/></Field>
          </div>
          <Field label="Describe the facility gap (10–500 characters)"><textarea required rows={3} maxLength={500} value={observationForm.details} onChange={(event) => updateObservation('details', event.target.value)} placeholder="Example: The entrance ramp is blocked by construction material and cannot be used safely."/></Field>
          {observationErrors.length > 0 && <ul className="psa-errors" role="alert">{observationErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="psa-button">Save non-identifying observation</button>
          {observationNotice && <p className="psa-success" role="status">{observationNotice}</p>}
        </form>
        {observations.map((item) => <article className="psa-observation" key={item.id}><strong>{item.stationPublicName}</strong><span>{getPollingFacilityItem(item.facilityId)?.title} · {item.observedAt}</span><p>{item.details}</p><small>{item.notice}</small></article>)}
      </Panel>

      <Panel eyebrow="Assistance and reporting" title="Request help or report an accessibility barrier">
        <div className="psa-guidance-grid">
          <article><h3>Before poll day</h3><ul>{POLL_DAY_PREPARATION.map((item) => <li key={item}>{item}</li>)}</ul></article>
          <article><h3>When a facility is missing</h3><ul>{ACCESSIBILITY_OBSERVATION_GUIDANCE.map((item) => <li key={item}>{item}</li>)}</ul></article>
        </div>
        <div className="psa-source-grid">{ECI_OFFICIAL_SOURCES.map((source) => <article className="psa-source-card" key={source.id}>
          <strong>{source.title}</strong><p>{source.summary}</p><small>Link checked {source.checkedAt}</small><a href={source.url} target="_blank" rel="noreferrer">Open official source <ExternalLink size={13}/></a>
        </article>)}</div>
      </Panel>

      <footer className="psa-footer"><ShieldCheck size={18}/><p>{getVoterPrivacyNotice()}</p></footer>
    </main>
  );
}
