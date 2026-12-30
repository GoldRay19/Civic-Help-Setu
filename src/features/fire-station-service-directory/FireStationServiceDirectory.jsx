import { useMemo, useState } from 'react';
import { AlertCircle, ClipboardCheck, FileText, Plus, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { FEATURE, RECORD_STATUSES, buildPreparationNote, classifyRecord, filterRecords, summarizeRecords, validateRecord } from './model.js';
import { PUBLIC_FIRE_SERVICE_TYPES, COVERAGE_REVIEW_DIMENSIONS, reviewCoverageAnswers, serviceTypeSearch, validateStationEntry, compareStationEntries } from './coverage-and-services.js';
import { FIRE_SERVICE_SCENARIOS, findFireServiceScenarios, getFireServiceScenario, buildScenarioActionList } from './fire-service-scenarios.js';
import { FIRE_SERVICE_ROUTES, routeFireServiceConcern, buildAuthorityEnquiry, validatePublicStationContact } from './authority-routing.js';
import { SERVICE_DIRECTORY_QUALITY_CHECKS, scoreDirectoryQuality, buildDirectoryReviewSummary, createDirectoryRecord, directoryRecordWarnings, buildDirectoryCorrectionRequest } from './service-directory-planning.js';
import './fire-station-service-directory.css';

const EMPTY_RECORD = { title: '', jurisdiction: '', category: FEATURE.categories[0], sourceUrl: '', publicationDate: '', lastChecked: '', notes: '' };

export default function FireStationServiceDirectory() {
  const [records, setRecords] = useState([]);
  const [form, setForm] = useState(EMPTY_RECORD);
  const [errors, setErrors] = useState([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [checked, setChecked] = useState({});
  const [jurisdiction, setJurisdiction] = useState('');
  const [concern, setConcern] = useState('');
  const [notes, setNotes] = useState('');
  const [brief, setBrief] = useState('');
  const [feedback, setFeedback] = useState('');
  const [serviceSearch, setServiceSearch] = useState('');
  const [scenarioSearch, setScenarioSearch] = useState('');
  const [selectedScenario, setSelectedScenario] = useState('response-time');
  const [coverageAnswers, setCoverageAnswers] = useState({});
  const [qualityAnswers, setQualityAnswers] = useState({});
  const [stationEntry, setStationEntry] = useState({ stationName: '', authority: '', publicAddress: '', district: '', serviceType: '', sourceUrl: '', sourceDate: '', lastChecked: '' });
  const [stationErrors, setStationErrors] = useState([]);
  const [stationWarnings, setStationWarnings] = useState([]);
  const [correctionNote, setCorrectionNote] = useState('');

  const serviceResults = useMemo(() => serviceTypeSearch(serviceSearch), [serviceSearch]);
  const scenarioResults = useMemo(() => findFireServiceScenarios(scenarioSearch), [scenarioSearch]);
  const activeScenario = useMemo(() => getFireServiceScenario(selectedScenario), [selectedScenario]);
  const coverageScore = useMemo(() => reviewCoverageAnswers(coverageAnswers), [coverageAnswers]);
  const qualityScore = useMemo(() => scoreDirectoryQuality(qualityAnswers), [qualityAnswers]);


  const visibleRecords = useMemo(() => filterRecords(records, { query, category, status }), [records, query, category, status]);
  const summary = useMemo(() => summarizeRecords(records), [records]);
  const doneCount = FEATURE.checklist.filter((item) => checked[item.id]).length;
  const progress = Math.round(doneCount / Math.max(FEATURE.checklist.length, 1) * 100);

  function updateField(name, value) { setForm((current) => ({ ...current, [name]: value })); }

  function addRecord(event) {
    event.preventDefault();
    const nextErrors = validateRecord(form);
    setErrors(nextErrors);
    if (nextErrors.length) { setFeedback('Review the highlighted source details before adding a record.'); return; }
    const entry = { ...form, id: Date.now() + '-' + records.length };
    setRecords((current) => [entry, ...current]);
    setForm(EMPTY_RECORD);
    setErrors([]);
    setFeedback('Source record added to this page session and marked according to its recorded review date.');
  }

  function prepareBrief(event) {
    event.preventDefault();
    setBrief(buildPreparationNote({ jurisdiction, concern, notes, records }));
    setFeedback('A local preparation note is ready. Review it before contacting the responsible authority.');
  }

  return (
    <main className="civic-learn" aria-labelledby="civic-learn-title">
      <header className="civic-learn__hero">
        <span className="civic-learn__eyebrow"><ShieldCheck size={16} aria-hidden="true" /> Civic information workspace</span>
        <h1 id="civic-learn-title">{FEATURE.title.replace(/^\\[NSOC26\\]\\[level\\d+\\]\\[feature\\]\\s*/i, '')}</h1>
        <p>{FEATURE.summary}</p>
        <p className="civic-learn__jurisdiction">{FEATURE.jurisdiction}</p>
      </header>

      <section className="civic-learn__notice" role="note"><AlertCircle size={19} aria-hidden="true" /><div><strong>Important information boundary</strong><p>This workspace is a preparation aid. It does not connect to government databases, certify a record, determine eligibility or submit a complaint. Missing or old information is not proof of a violation.</p></div></section>

      <section className="civic-learn__panel" aria-labelledby="civic-learn-path-title">
        <div className="civic-learn__heading"><div><span className="civic-learn__kicker">01 · Process map</span><h2 id="civic-learn-path-title">Understand the service pathway</h2></div><span className="civic-learn__counter">{FEATURE.stages.length} steps</span></div>
        <ol className="civic-learn__timeline">{FEATURE.stages.map((stage, index) => <li key={stage.title}><span>{index + 1}</span><div><h3>{stage.title}</h3><p>{stage.detail}</p></div></li>)}</ol>
      </section>

      <section className="civic-learn__panel" aria-labelledby="civic-learn-records-title">
        <div className="civic-learn__heading"><div><span className="civic-learn__kicker">02 · Public source register</span><h2 id="civic-learn-records-title">Record and review official information</h2></div><FileText size={22} aria-hidden="true" /></div>
        <p className="civic-learn__muted">The register starts empty. Add only a public source you have opened and checked. Entries stay in this browser page session and are not submitted to an authority.</p>
        <div className="civic-learn__metrics"><div><strong>{summary.total}</strong><span>Session records</span></div><div><strong>{summary['Reviewed recently']}</strong><span>Recently reviewed</span></div><div><strong>{summary['Aging source'] + summary['Outdated source']}</strong><span>Needs re-check</span></div><div><strong>{summary.Unverified + summary['Date needs checking']}</strong><span>Unverified</span></div></div>
        <form className="civic-learn__form" onSubmit={addRecord} noValidate>
          <label>Record category<select value={form.category} onChange={(event) => updateField('category', event.target.value)}>{FEATURE.categories.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label>Public record title<input value={form.title} onChange={(event) => updateField('title', event.target.value)} maxLength={180} placeholder="Name of the public notice, register or report" /></label>
          <label>Jurisdiction / authority<input value={form.jurisdiction} onChange={(event) => updateField('jurisdiction', event.target.value)} maxLength={140} placeholder="State/UT, district or local authority" /></label>
          <label>Official source URL<input type="url" value={form.sourceUrl} onChange={(event) => updateField('sourceUrl', event.target.value)} placeholder="https://" /></label>
          <label>Publication / effective date<input type="date" value={form.publicationDate} onChange={(event) => updateField('publicationDate', event.target.value)} /></label>
          <label>Last checked date<input type="date" value={form.lastChecked} onChange={(event) => updateField('lastChecked', event.target.value)} /></label>
          <label className="civic-learn__wide">Public notes<textarea rows="3" maxLength={700} value={form.notes} onChange={(event) => updateField('notes', event.target.value)} placeholder="Record document version, scope or a question that needs confirmation." /></label>
          {errors.length > 0 && <ul className="civic-learn__errors" role="alert">{errors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="civic-learn__primary"><Plus size={16} aria-hidden="true" /> Add source record</button>
        </form>
        <div className="civic-learn__filters"><label><span>Search records</span><div><Search size={16} aria-hidden="true" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Title, jurisdiction or notes" /></div></label><label><span>Category</span><select value={category} onChange={(event) => setCategory(event.target.value)}><option value="">All categories</option>{FEATURE.categories.map((item) => <option key={item}>{item}</option>)}</select></label><label><span>Source status</span><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{RECORD_STATUSES.map((item) => <option key={item}>{item}</option>)}</select></label></div>
        {visibleRecords.length === 0 ? <div className="civic-learn__empty" role="status"><strong>No matching source records</strong><p>{records.length ? 'Adjust the filters or search term.' : 'No official records are preloaded. Add a source only after checking it on the issuing authority website.'}</p></div> : <div className="civic-learn__record-list">{visibleRecords.map((record) => <article className="civic-learn__record" key={record.id}><div><span className="civic-learn__tag">{record.category}</span><h3>{record.title}</h3><p>{record.jurisdiction}</p><small>{classifyRecord(record)} · Published: {record.publicationDate || 'Not recorded'} · Checked: {record.lastChecked || 'Not recorded'}</small><a href={record.sourceUrl} target="_blank" rel="noreferrer">Open recorded source</a></div><button type="button" className="civic-learn__remove" aria-label={'Remove ' + record.title} onClick={() => setRecords((current) => current.filter((item) => item.id !== record.id))}><Trash2 size={16} aria-hidden="true" /></button></article>)}</div>}
      </section>

      <section className="civic-learn__panel" aria-labelledby="civic-learn-check-title">
        <div className="civic-learn__heading"><div><span className="civic-learn__kicker">03 · Readiness review</span><h2 id="civic-learn-check-title">Preparation checklist</h2></div><strong>{progress}%</strong></div>
        <div className="civic-learn__progress" role="progressbar" aria-label="Preparation checklist progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow={progress}><span style={{ width: progress + '%' }} /></div>
        <div className="civic-learn__checklist">{FEATURE.checklist.map((item) => <label key={item.id}><input type="checkbox" checked={Boolean(checked[item.id])} onChange={(event) => setChecked((current) => ({ ...current, [item.id]: event.target.checked }))} /><span><strong>{item.label}</strong><small>{item.detail}</small></span></label>)}</div>
        <h3>Evidence to gather safely</h3><ul className="civic-learn__evidence">{FEATURE.evidence.map((item) => <li key={item}>{item}</li>)}</ul>
      </section>

      <section className="civic-learn__panel" aria-labelledby="civic-learn-draft-title">
        <div className="civic-learn__heading"><div><span className="civic-learn__kicker">04 · Enquiry preparation</span><h2 id="civic-learn-draft-title">Prepare a factual enquiry note</h2></div><ClipboardCheck size={22} aria-hidden="true" /></div>
        <form className="civic-learn__form" onSubmit={prepareBrief}>
          <label>State / UT / district / local body<input value={jurisdiction} onChange={(event) => setJurisdiction(event.target.value)} maxLength={140} /></label>
          <label>Type of concern or request<input value={concern} onChange={(event) => setConcern(event.target.value)} maxLength={180} placeholder="Describe the public information or service question" /></label>
          <label className="civic-learn__wide">Observations / questions<textarea rows="4" maxLength={1200} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Keep the note factual. Do not enter personal identifiers or restricted information." /></label>
          <button type="submit" className="civic-learn__primary">Prepare local note</button>
        </form>
        <p className="civic-learn__feedback" role="status" aria-live="polite">{feedback || 'Nothing is sent to Civic Help Setu or an authority. Your entries remain in this page session.'}</p>
        {brief && <div className="civic-learn__brief"><h3>Preparation note</h3><pre>{brief}</pre><button type="button" className="civic-learn__secondary" onClick={() => { setBrief(''); setFeedback('Preparation note cleared from this page session.'); }}>Clear note</button></div>}
      </section>

      <section className="civic-learn__panel" aria-labelledby="civic-learn-scenarios-title"><span className="civic-learn__kicker">05 · Common situations</span><h2 id="civic-learn-scenarios-title">Questions and safe next steps</h2><div className="civic-learn__scenario-grid">{FEATURE.scenarios.map((item) => <article key={item.title}><h3>{item.title}</h3><p>{item.detail}</p></article>)}</div></section>
      <section className="civic-learn__panel">
        <span className="civic-learn__kicker">06 · Public service catalogue</span>
        <h2>Separate fire service information by purpose</h2>
        <p className="civic-learn__muted">This catalogue defines what belongs in a public directory and what must remain unknown or private unless the authority explicitly publishes it.</p>
        <label>Search public service types<input value={serviceSearch} onChange={(event) => setServiceSearch(event.target.value)} placeholder="Education, inspection, emergency contact..." /></label>
        <div className="civic-learn__scenario-grid">{serviceResults.map((item) => <article key={item.id}><h3>{item.title}</h3><h4>Public fields</h4><ul>{item.publicFields.map((field) => <li key={field}>{field}</li>)}</ul><h4>Disclosure boundaries</h4><ul>{item.exclusions.map((field) => <li key={field}>{field}</li>)}</ul></article>)}</div>
      </section>

      <section className="civic-learn__panel">
        <span className="civic-learn__kicker">07 · Station record quality</span>
        <h2>Validate a public station record</h2>
        <p className="civic-learn__muted">Use only details from an official public source. Response times, staffing and live availability are not inferred or stored.</p>
        <form className="civic-learn__form" onSubmit={(event) => {
          event.preventDefault();
          const nextErrors = validateStationEntry(stationEntry);
          setStationErrors(nextErrors);
          if (!nextErrors.length) {
            const record = createDirectoryRecord(stationEntry);
            setStationWarnings(directoryRecordWarnings(record));
            setCorrectionNote(buildDirectoryCorrectionRequest(record, 'Please confirm that this public record is current.'));
          }
        }}>
          <label>Station name<input value={stationEntry.stationName} onChange={(event) => setStationEntry((current) => ({ ...current, stationName: event.target.value }))} /></label>
          <label>Fire authority<input value={stationEntry.authority} onChange={(event) => setStationEntry((current) => ({ ...current, authority: event.target.value }))} /></label>
          <label>Public address / locality<input value={stationEntry.publicAddress} onChange={(event) => setStationEntry((current) => ({ ...current, publicAddress: event.target.value }))} /></label>
          <label>District / jurisdiction<input value={stationEntry.district} onChange={(event) => setStationEntry((current) => ({ ...current, district: event.target.value }))} /></label>
          <label>Service type<input value={stationEntry.serviceType} onChange={(event) => setStationEntry((current) => ({ ...current, serviceType: event.target.value }))} /></label>
          <label>Official source URL<input type="url" value={stationEntry.sourceUrl} onChange={(event) => setStationEntry((current) => ({ ...current, sourceUrl: event.target.value }))} /></label>
          <label>Source publication date<input type="date" value={stationEntry.sourceDate} onChange={(event) => setStationEntry((current) => ({ ...current, sourceDate: event.target.value }))} /></label>
          <label>Last checked<input type="date" value={stationEntry.lastChecked} onChange={(event) => setStationEntry((current) => ({ ...current, lastChecked: event.target.value }))} /></label>
          <button className="civic-learn__primary" type="submit">Validate station record</button>
        </form>
        {stationErrors.length > 0 && <ul className="civic-learn__errors" role="alert">{stationErrors.map((item) => <li key={item}>{item}</li>)}</ul>}
        {stationWarnings.length > 0 && <div className="civic-learn__notice"><div><strong>Record quality warnings</strong><ul>{stationWarnings.map((item) => <li key={item}>{item}</li>)}</ul></div></div>}
        {correctionNote && <div className="civic-learn__brief"><pre>{correctionNote}</pre></div>}
      </section>

      <section className="civic-learn__panel">
        <span className="civic-learn__kicker">08 · Coverage review</span>
        <h2>Check whether a public directory entry is complete</h2>
        <div className="civic-learn__metrics"><div><strong>{coverageScore.percentage}%</strong><span>Coverage review</span></div><div><strong>{coverageScore.completed}</strong><span>Checks complete</span></div><div><strong>{coverageScore.outstanding.length}</strong><span>Outstanding</span></div></div>
        <div className="civic-learn__checklist">{COVERAGE_REVIEW_DIMENSIONS.map((item) => <label key={item.id}><input type="checkbox" checked={Boolean(coverageAnswers[item.id])} onChange={(event) => setCoverageAnswers((current) => ({ ...current, [item.id]: event.target.checked }))} /><span><strong>{item.label}</strong><small>{item.question}</small></span></label>)}</div>
      </section>

      <section className="civic-learn__panel">
        <span className="civic-learn__kicker">09 · Scenario navigator</span>
        <h2>Find a safe next step for a directory question</h2>
        <label>Search scenarios<input value={scenarioSearch} onChange={(event) => setScenarioSearch(event.target.value)} placeholder="Address, duplicate, response time, training..." /></label>
        <label>Scenario<select value={selectedScenario} onChange={(event) => setSelectedScenario(event.target.value)}>{scenarioResults.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
        {activeScenario && <div className="civic-learn__scenario-grid"><article><h3>First check</h3><p>{activeScenario.firstCheck}</p><h3>Safe next step</h3><p>{activeScenario.safeNextStep}</p></article><article><h3>Do not</h3><p>{activeScenario.doNot}</p><ul>{buildScenarioActionList(activeScenario).map((item) => <li key={item}>{item}</li>)}</ul></article></div>}
      </section>

      <section className="civic-learn__panel">
        <span className="civic-learn__kicker">10 · Authority routing</span>
        <h2>Choose the appropriate public enquiry route</h2>
        <div className="civic-learn__scenario-grid">{FIRE_SERVICE_ROUTES.map((route) => <article key={route.id}><h3>{route.title}</h3><p><strong>Office:</strong> {route.office}</p><p><strong>Channel:</strong> {route.channel}</p><p>{route.note}</p></article>)}</div>
        <p><strong>Emergency reminder:</strong> {routeFireServiceConcern({ category: 'emergency', immediateDanger: true }).note}</p>
      </section>

      <section className="civic-learn__panel">
        <span className="civic-learn__kicker">11 · Directory quality review</span>
        <h2>Review completeness and public-source quality</h2>
        <div className="civic-learn__metrics"><div><strong>{qualityScore.percentage}%</strong><span>Quality checks</span></div><div><strong>{qualityScore.completed}</strong><span>Completed</span></div><div><strong>{qualityScore.outstanding.length}</strong><span>Outstanding</span></div></div>
        <div className="civic-learn__checklist">{SERVICE_DIRECTORY_QUALITY_CHECKS.map((item) => <label key={item.id}><input type="checkbox" checked={Boolean(qualityAnswers[item.id])} onChange={(event) => setQualityAnswers((current) => ({ ...current, [item.id]: event.target.checked }))} /><span><strong>{item.label}</strong><small>{item.why}</small></span></label>)}</div>
        <div className="civic-learn__brief"><pre>{buildDirectoryReviewSummary(qualityAnswers)}</pre></div>
      </section>

      <section className="civic-learn__panel civic-learn__privacy"><h2>Privacy and responsible use</h2><ul>{FEATURE.privacy.map((item) => <li key={item}>{item}</li>)}</ul><h3>Official discovery sources</h3><ul>{FEATURE.sources.map((item) => <li key={item}>{item}</li>)}</ul><p>Always verify current rules, service availability, forms and jurisdiction with the responsible authority. This workspace is not an official government portal.</p></section>
    </main>
  );
}
