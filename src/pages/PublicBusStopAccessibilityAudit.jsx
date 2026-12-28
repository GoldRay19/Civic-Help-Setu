import { useMemo, useState } from 'react';
import { AlertCircle, ClipboardList, Download, Info, MapPin, Search, ShieldCheck } from 'lucide-react';
import {
  BUS_STOP_FEATURES,
  DEMO_STOPS,
  assessStopAccessibility,
  buildImprovementReport,
  createObservation,
  filterStops,
  isRecordStale,
  readStoredObservations,
  saveStoredObservations,
} from '../services/busStopAccessibilityAuditService';
import './PublicBusStopAccessibilityAudit.css';

const initialForm = () => ({
  name: '',
  locality: '',
  district: '',
  observedAt: new Date().toISOString().slice(0, 10),
  note: '',
  features: Object.fromEntries(BUS_STOP_FEATURES.map(({ key }) => [key, 'unknown'])),
});

function FeatureValue({ value }) {
  const label = value === 'yes' ? 'Observed present' : value === 'no' ? 'Observed absent' : 'Not checked';
  return <span className={`bus-audit__value bus-audit__value--${value}`}>{label}</span>;
}

function StopCard({ stop, onReport }) {
  const assessment = assessStopAccessibility(stop);
  const stale = isRecordStale(stop);
  return (
    <article className="bus-audit__stop-card">
      <div className="bus-audit__stop-heading">
        <div>
          <p className="bus-audit__eyebrow">{stop.sourceType === 'official' ? 'Official inventory' : stop.sourceType === 'citizen-observation' ? 'Citizen observation' : 'Demo record'}</p>
          <h3>{stop.name}</h3>
          <p className="bus-audit__location"><MapPin size={15} aria-hidden="true" /> {stop.locality}{stop.district ? `, ${stop.district}` : ''}</p>
        </div>
        <span className={`bus-audit__status bus-audit__status--${stop.moderationStatus}`}>{stop.moderationStatus.replaceAll('-', ' ')}</span>
      </div>
      <p className="bus-audit__assessment"><strong>{assessment.label}.</strong> {assessment.reason}</p>
      {stale && <p className="bus-audit__stale"><AlertCircle size={15} aria-hidden="true" /> Verification is missing or overdue. Confirm with the responsible transport authority.</p>}
      <dl className="bus-audit__features">
        {BUS_STOP_FEATURES.map(({ key, label }) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd><FeatureValue value={stop.features?.[key] || 'unknown'} /></dd>
          </div>
        ))}
      </dl>
      {stop.note && <p className="bus-audit__note">{stop.note}</p>}
      <button className="bus-audit__secondary" type="button" onClick={() => onReport(stop)}>
        <ClipboardList size={16} aria-hidden="true" /> Build improvement report
      </button>
    </article>
  );
}

export default function PublicBusStopAccessibilityAudit() {
  const [observations, setObservations] = useState(() => readStoredObservations());
  const [query, setQuery] = useState('');
  const [source, setSource] = useState('all');
  const [feature, setFeature] = useState('all');
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');
  const [report, setReport] = useState('');
  const [storageWarning, setStorageWarning] = useState('');

  const records = useMemo(() => [...DEMO_STOPS, ...observations], [observations]);
  const visibleStops = useMemo(
    () => filterStops(records, { query, source, feature }),
    [records, query, source, feature],
  );

  const updateForm = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setNotice('');
  };

  const updateFeature = (key, value) => {
    setForm((current) => ({ ...current, features: { ...current.features, [key]: value } }));
  };

  const submitObservation = (event) => {
    event.preventDefault();
    const result = createObservation(form);
    if (!result.ok) {
      setErrors(result.errors);
      setNotice('Please correct the highlighted fields.');
      return;
    }
    const next = [result.record, ...observations];
    const saved = saveStoredObservations(next);
    setObservations(next);
    setErrors({});
    setForm(initialForm());
    setNotice('Observation added as pending review. It is not an official inventory record.');
    setStorageWarning(saved.ok ? '' : saved.message);
  };

  const openReport = (stop) => {
    setReport(buildImprovementReport(stop));
    setNotice('');
  };

  const downloadReport = () => {
    if (!report || typeof document === 'undefined') return;
    const blob = new Blob([report], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'bus-stop-improvement-review.txt';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="bus-audit">
      <header className="bus-audit__hero">
        <p className="bus-audit__eyebrow">NSOC26 · Public transport accessibility</p>
        <h1>Public Bus Stop Accessibility and Passenger Amenity Audit</h1>
        <p>Review stop-level waiting and boarding conditions separately from bus routes and timetable accuracy. Search the demonstration directory, record an observation, and prepare an improvement brief.</p>
        <div className="bus-audit__notice"><Info size={18} aria-hidden="true" /><span>This tool does not certify accessibility or publish official stop data. The visible sample stops are fictional. Citizen observations stay in this browser and remain pending review.</span></div>
      </header>

      <section className="bus-audit__panel" aria-labelledby="directory-heading">
        <div className="bus-audit__section-heading">
          <div><p className="bus-audit__eyebrow">Find a stop</p><h2 id="directory-heading">Stop directory</h2></div>
          <span className="bus-audit__count">{visibleStops.length} result{visibleStops.length === 1 ? '' : 's'}</span>
        </div>
        <div className="bus-audit__filters">
          <label className="bus-audit__search"><span>Search stop or locality</span><span className="bus-audit__search-control"><Search size={17} aria-hidden="true" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Enter a stop, landmark or locality" /></span></label>
          <label><span>Record source</span><select value={source} onChange={(event) => setSource(event.target.value)}><option value="all">All sources</option><option value="official">Official inventory</option><option value="citizen-observation">Citizen observations</option><option value="demo">Demonstration records</option></select></label>
          <label><span>Feature observed present</span><select value={feature} onChange={(event) => setFeature(event.target.value)}><option value="all">Any feature</option>{BUS_STOP_FEATURES.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}</select></label>
        </div>
        <p className="bus-audit__text-only"><Info size={15} aria-hidden="true" /> Text and list results are provided; no map location is inferred from citizen-entered descriptions.</p>
        {visibleStops.length === 0 ? <div className="bus-audit__empty" role="status"><Search size={22} aria-hidden="true" /><strong>No matching stop records</strong><span>Try another search or clear one of the filters. No result does not mean a stop is absent.</span></div> : <div className="bus-audit__stop-list">{visibleStops.map((stop) => <StopCard key={stop.id} stop={stop} onReport={openReport} />)}</div>}
      </section>

      <section className="bus-audit__panel" aria-labelledby="observation-heading">
        <div className="bus-audit__section-heading"><div><p className="bus-audit__eyebrow">Community reporting</p><h2 id="observation-heading">Add a passenger amenity observation</h2></div></div>
        <p className="bus-audit__muted">Do not enter names, phone numbers, identity numbers, vehicle registration numbers or photographs containing identifiable people. Each answer describes an observation, not a compliance finding.</p>
        <form className="bus-audit__form" onSubmit={submitObservation} noValidate>
          <div className="bus-audit__form-grid">
            <label><span>Stop name or nearby landmark *</span><input value={form.name} onChange={(event) => updateForm('name', event.target.value)} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'bus-stop-name-error' : undefined} maxLength={100} />{errors.name && <small id="bus-stop-name-error" className="bus-audit__error">{errors.name}</small>}</label>
            <label><span>Locality / neighbourhood *</span><input value={form.locality} onChange={(event) => updateForm('locality', event.target.value)} aria-invalid={Boolean(errors.locality)} aria-describedby={errors.locality ? 'bus-stop-locality-error' : undefined} maxLength={100} />{errors.locality && <small id="bus-stop-locality-error" className="bus-audit__error">{errors.locality}</small>}</label>
            <label><span>District (optional)</span><input value={form.district} onChange={(event) => updateForm('district', event.target.value)} maxLength={80} /></label>
            <label><span>Date observed *</span><input type="date" value={form.observedAt} onChange={(event) => updateForm('observedAt', event.target.value)} aria-invalid={Boolean(errors.observedAt)} />{errors.observedAt && <small className="bus-audit__error">{errors.observedAt}</small>}</label>
          </div>
          <fieldset className="bus-audit__fieldset">
            <legend>What did you observe at this stop?</legend>
            <p>Choose “Not checked” if you could not safely or confidently assess a feature.</p>
            {BUS_STOP_FEATURES.map(({ key, label, help }) => <div className="bus-audit__feature-input" key={key}><div><strong>{label}</strong><small>{help}</small></div><select aria-label={label} value={form.features[key]} onChange={(event) => updateFeature(key, event.target.value)}><option value="unknown">Not checked</option><option value="yes">Observed present</option><option value="no">Observed absent</option></select></div>)}
          </fieldset>
          <label><span>Additional note (optional, max 500 characters)</span><textarea rows={3} maxLength={500} value={form.note} onChange={(event) => updateForm('note', event.target.value)} aria-invalid={Boolean(errors.note)} /><small className="bus-audit__counter">{form.note.length}/500</small>{errors.note && <small className="bus-audit__error">{errors.note}</small>}</label>
          {notice && <p className="bus-audit__form-notice" role="status">{notice}</p>}
          {storageWarning && <p className="bus-audit__error" role="alert">{storageWarning}</p>}
          <button className="bus-audit__primary" type="submit">Save observation for review</button>
        </form>
      </section>

      {report && <section className="bus-audit__panel" aria-labelledby="report-heading"><div className="bus-audit__section-heading"><div><p className="bus-audit__eyebrow">Authority handoff</p><h2 id="report-heading">Stop-level improvement report</h2></div><button className="bus-audit__secondary" type="button" onClick={downloadReport}><Download size={16} aria-hidden="true" /> Download report</button></div><textarea className="bus-audit__report" readOnly value={report} rows={12} aria-label="Generated stop improvement report" /><p className="bus-audit__muted">Review the record source and moderation status before sharing. A citizen observation is not an official finding.</p></section>}

      <footer className="bus-audit__footer"><ShieldCheck size={18} aria-hidden="true" /><p>Accessibility is not inferred from a single amenity. A verified inventory must record all listed features, remain current, and be reviewed by the responsible authority before any public accessibility claim is made.</p></footer>
    </main>
  );
}
