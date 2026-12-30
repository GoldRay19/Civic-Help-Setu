import { useMemo, useState } from 'react';
import { AlertCircle, ClipboardCheck, FileText, Plus, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { FEATURE, RECORD_STATUSES, buildPreparationNote, classifyRecord, filterRecords, summarizeRecords, validateRecord } from './model.js';
import { BUILDING_CATEGORIES, categoryDisclosureChecklist, findBuildingCategory, getBuildingCategory } from './building-category-guidance.js';
import { SAFE_PUBLIC_REQUESTS, classifyDisclosureRequest, evaluatePublicRequest, buildSafeDisclosureChecklist } from './safe-disclosure.js';
import { REQUEST_TEMPLATES, buildTemplateQuestions, buildAccessibleFormatRequest, routeConcern, getRequestTemplate } from './request-templates.js';
import { ACCESSIBILITY_REVIEW_AREAS, buildAccessibilityReviewSummary, scoreAccessibilityReview, buildAccessibilityEnquiry } from './accessibility-review.js';
import { PUBLIC_AREA_HAZARDS, searchPublicAreaHazards, getPublicAreaHazard, buildHazardReportChecklist } from './hazard-triage.js';
import './public-building-evacuation-accessibility.css';

const EMPTY_RECORD = { title: '', jurisdiction: '', category: FEATURE.categories[0], sourceUrl: '', publicationDate: '', lastChecked: '', notes: '' };

export default function PublicBuildingEvacuationGuide() {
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
  const [buildingSearch, setBuildingSearch] = useState('');
  const [selectedBuilding, setSelectedBuilding] = useState('municipal-office');
  const [requestPurpose, setRequestPurpose] = useState('Request public evacuation and accessibility information');
  const [requestDetails, setRequestDetails] = useState('');
  const [personalDataIncluded, setPersonalDataIncluded] = useState(false);
  const [requestAssessment, setRequestAssessment] = useState(null);
  const [selectedTemplate, setSelectedTemplate] = useState('public-plan');
  const [formatChoice, setFormatChoice] = useState('screen-reader-friendly HTML');
  const [formatLanguage, setFormatLanguage] = useState('');
  const [accessChecks, setAccessChecks] = useState({});
  const [hazardSearch, setHazardSearch] = useState('');
  const [selectedHazard, setSelectedHazard] = useState('blocked-exit');
  const [hazardReport, setHazardReport] = useState('');
  const [categoryQuestions, setCategoryQuestions] = useState('');

  const buildingResults = useMemo(() => findBuildingCategory(buildingSearch), [buildingSearch]);
  const buildingGuide = useMemo(() => getBuildingCategory(selectedBuilding), [selectedBuilding]);
  const buildingChecklist = useMemo(() => categoryDisclosureChecklist(buildingGuide), [buildingGuide]);
  const hazardResults = useMemo(() => searchPublicAreaHazards(hazardSearch), [hazardSearch]);
  const activeHazard = useMemo(() => getPublicAreaHazard(selectedHazard), [selectedHazard]);
  const hazardChecklist = useMemo(() => buildHazardReportChecklist(activeHazard), [activeHazard]);
  const accessibilityScore = useMemo(() => scoreAccessibilityReview(accessChecks), [accessChecks]);
  const accessibilitySummary = useMemo(() => buildAccessibilityReviewSummary(accessChecks), [accessChecks]);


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
        <span className="civic-learn__kicker">06 · Building category guide</span>
        <h2>Find public information relevant to the facility</h2>
        <p className="civic-learn__muted">Different public buildings have different responsible offices. This guide suggests public-facing information topics and explicitly excludes sensitive operational details.</p>
        <label>Search building categories<input value={buildingSearch} onChange={(event) => setBuildingSearch(event.target.value)} placeholder="Hospital, school, railway station..." /></label>
        <label>Facility category<select value={selectedBuilding} onChange={(event) => setSelectedBuilding(event.target.value)}>{buildingResults.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        {buildingGuide && <div className="civic-learn__scenario-grid"><article><h3>Public information topics</h3><ul>{buildingGuide.publicInfo.map((item) => <li key={item}>{item}</li>)}</ul></article><article><h3>Suggested responsible route</h3><p>{buildingGuide.route}</p><p><strong>Disclosure boundary:</strong> {buildingGuide.caution}</p></article></div>}
        <h3>Category disclosure checklist</h3>
        <div className="civic-learn__checklist">{buildingChecklist.map((item) => <label key={item.id}><input type="checkbox" /><span><strong>{item.title}</strong><small>{item.safe ? 'Public information topic' : 'Security / privacy boundary — do not request this information'}</small></span></label>)}</div>
        <button type="button" className="civic-learn__secondary" onClick={() => setCategoryQuestions(buildingGuide ? buildingGuide.publicInfo.map((item) => 'Please provide the publicly shareable information for: ' + item.toLowerCase() + '.').join('\n') : '')}>Prepare category questions</button>
        {categoryQuestions && <pre className="civic-learn__brief">{categoryQuestions}</pre>}
      </section>

      <section className="civic-learn__panel">
        <span className="civic-learn__kicker">07 · Safe disclosure checker</span>
        <h2>Review wording before making a public request</h2>
        <p className="civic-learn__muted">The wording check is a basic warning aid, not a complete security review. Always review the final request manually.</p>
        <div className="civic-learn__form">
          <label>Purpose<input value={requestPurpose} onChange={(event) => setRequestPurpose(event.target.value)} /></label>
          <label className="civic-learn__wide">Proposed request details<textarea rows="4" value={requestDetails} onChange={(event) => setRequestDetails(event.target.value)} placeholder="Describe the public information you need. Do not include access codes or personal details." /></label>
          <label><input type="checkbox" checked={personalDataIncluded} onChange={(event) => setPersonalDataIncluded(event.target.checked)} /> The draft includes personal or medical information</label>
          <button type="button" className="civic-learn__primary" onClick={() => setRequestAssessment(evaluatePublicRequest({ purpose: requestPurpose, details: requestDetails, includesPersonalData: personalDataIncluded }))}>Check request wording</button>
        </div>
        {requestAssessment && <div className="civic-learn__notice" role="status"><div><strong>{requestAssessment.ready ? 'No basic warning detected' : 'Review required'}</strong><ul>{requestAssessment.issues.map((item) => <li key={item}>{item}</li>)}</ul>{requestAssessment.ready && <p>Review manually and send only through an official channel.</p>}</div></div>}
        <h3>Safe public request examples</h3><div className="civic-learn__scenario-grid">{SAFE_PUBLIC_REQUESTS.map((item) => <article key={item.id}><h4>{item.title}</h4><p>{item.request}</p></article>)}</div>
        <ul>{buildSafeDisclosureChecklist().map((item) => <li key={item}>{item}</li>)}</ul>
      </section>

      <section className="civic-learn__panel">
        <span className="civic-learn__kicker">08 · Accessible format and enquiry template</span>
        <h2>Prepare an accessible information request</h2>
        <label>Request type<select value={selectedTemplate} onChange={(event) => setSelectedTemplate(event.target.value)}>{REQUEST_TEMPLATES.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
        <label>Preferred format<select value={formatChoice} onChange={(event) => setFormatChoice(event.target.value)}>{['screen-reader-friendly HTML','accessible PDF','large print','plain text','Braille','audio'].map((item) => <option key={item}>{item}</option>)}</select></label>
        <label>Preferred language (optional)<input value={formatLanguage} onChange={(event) => setFormatLanguage(event.target.value)} /></label>
        <p>{buildAccessibleFormatRequest(formatChoice, formatLanguage)}</p>
        <div className="civic-learn__brief"><pre>{buildTemplateQuestions(getRequestTemplate(selectedTemplate), { facility: 'Public facility', jurisdiction, observation: concern }).join('\n')}</pre></div>
        <p><strong>Suggested route:</strong> {routeConcern({ category: selectedTemplate === 'blocked-exit' ? 'blocked-exit' : 'information' }).route}</p>
      </section>

      <section className="civic-learn__panel">
        <span className="civic-learn__kicker">09 · Accessibility review</span>
        <h2>Review public access information area by area</h2>
        <div className="civic-learn__metrics"><div><strong>{accessibilityScore.percentage}%</strong><span>Review progress</span></div><div><strong>{accessibilityScore.completed}</strong><span>Checks completed</span></div><div><strong>{accessibilityScore.total - accessibilityScore.completed}</strong><span>Open questions</span></div></div>
        <div className="civic-learn__checklist">{ACCESSIBILITY_REVIEW_AREAS.map((area) => <article key={area.id}><h3>{area.title}</h3>{area.checks.map((item, index) => <label key={area.id + ':' + index}><input type="checkbox" checked={Boolean(accessChecks[area.id + ':' + index])} onChange={(event) => setAccessChecks((current) => ({ ...current, [area.id + ':' + index]: event.target.checked }))} /><span>{item}</span></label>)}</article>)}</div>
        <button type="button" className="civic-learn__primary" onClick={() => setBrief(buildAccessibilityEnquiry(accessibilitySummary, 'Public facility'))}>Prepare enquiry from open questions</button>
      </section>

      <section className="civic-learn__panel">
        <span className="civic-learn__kicker">10 · Public area hazard triage</span>
        <h2>Choose a safe reporting route for an observed barrier</h2>
        <label>Search hazard types<input value={hazardSearch} onChange={(event) => setHazardSearch(event.target.value)} placeholder="Blocked exit, lift, signage..." /></label>
        <label>Observed hazard<select value={selectedHazard} onChange={(event) => setSelectedHazard(event.target.value)}>{hazardResults.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
        {activeHazard && <div className="civic-learn__scenario-grid"><article><h3>What to observe</h3><p>{activeHazard.observe}</p><h3>Safe action</h3><p>{activeHazard.safeAction}</p></article><article><h3>Suggested reporting route</h3><p>{activeHazard.reportTo}</p><h3>Do not</h3><p>{activeHazard.never}</p></article></div>}
        <ul>{hazardChecklist.map((item) => <li key={item}>{item}</li>)}</ul>
        <button type="button" className="civic-learn__secondary" onClick={() => setHazardReport(activeHazard ? [activeHazard.title, activeHazard.observe, activeHazard.safeAction, activeHazard.reportTo, activeHazard.never].join('\n\n') : '')}>Prepare hazard report notes</button>
        {hazardReport && <pre className="civic-learn__brief">{hazardReport}</pre>}
      </section>

      <section className="civic-learn__panel civic-learn__privacy"><h2>Privacy and responsible use</h2><ul>{FEATURE.privacy.map((item) => <li key={item}>{item}</li>)}</ul><h3>Official discovery sources</h3><ul>{FEATURE.sources.map((item) => <li key={item}>{item}</li>)}</ul><p>Always verify current rules, service availability, forms and jurisdiction with the responsible authority. This workspace is not an official government portal.</p></section>
    </main>
  );
}
