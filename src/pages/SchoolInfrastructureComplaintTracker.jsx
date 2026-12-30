import { useMemo, useState } from 'react';
import { filterServiceChecklist, calculateChecklistProgress } from './SchoolInfrastructureComplaintTrackerWorkflow';
import { CheckCircle2, Circle, ClipboardList, FileText, Search, ShieldCheck, ArrowRight, RotateCcw } from 'lucide-react';
import './SchoolInfrastructureComplaintTracker.css';

const serviceName = "Government school infrastructure complaint and follow-up tracker";
const workflow = [
  { id: '1', title: "Unsafe classroom or damaged roof", detail: "Record the school name and locality" },
  { id: '2', title: "Drinking-water access", detail: "Describe the facility and its condition" },
  { id: '3', title: "Toilet and handwashing facilities", detail: "Attach dated photographs only when safe" },
  { id: '4', title: "Electricity and classroom lighting", detail: "Submit to the school head or designated authority" },
  { id: '5', title: "Boundary wall and campus safety", detail: "Keep the acknowledgement and reference number" },
  { id: '6', title: "Ramp and accessible facilities", detail: "Follow up through the education department grievance channel" },
  { id: '7', title: "Furniture and classroom equipment", detail: "Record the school name and locality" },
  { id: '8', title: "Playground maintenance", detail: "Describe the facility and its condition" },
];
const guidance = [
  "Record the school name and locality",
  "Describe the facility and its condition",
  "Attach dated photographs only when safe",
  "Submit to the school head or designated authority",
  "Keep the acknowledgement and reference number",
  "Follow up through the education department grievance channel"
];

export default function SchoolInfrastructureComplaintTracker() {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState([]);
  const [notes, setNotes] = useState('');
  const [reference, setReference] = useState('');
  const [stage, setStage] = useState('Preparation');
  const [submitted, setSubmitted] = useState(false);
  const visibleItems = useMemo(() => filterServiceChecklist(workflow, query), [query]);
  const completed = selected.length;
  const progress = calculateChecklistProgress(completed, workflow.length);
  const toggleItem = (id) => setSelected((current) => current.includes(id)
    ? current.filter((value) => value !== id) : [...current, id]);
  const reset = () => {
    setSelected([]); setNotes(''); setReference('');
    setStage('Preparation'); setSubmitted(false);
  };
  const saveFollowUp = (event) => { event.preventDefault(); setSubmitted(true); };

  return (
    <main className="civic-service-page">
      <section className="civic-service-hero">
        <div className="civic-service-eyebrow"><ShieldCheck size={16} /> CIVIC HELP SETU · PUBLIC SERVICE GUIDE</div>
        <div className="civic-service-hero-grid">
          <div>
            <h1>{serviceName}</h1>
            <p className="civic-service-lead">Organise the required information, prepare a clear request, and keep a traceable record of every follow-up step.</p>
            <div className="civic-service-notice"><ShieldCheck size={18} /><span>Use the competent authority's official instructions. This planner does not submit an application or verify live service status.</span></div>
          </div>
          <div className="civic-service-progress-card">
            <span className="civic-service-muted">Preparation progress</span><strong>{progress}%</strong>
            <div className="civic-service-progress"><span style={{ width: progress + '%' }} /></div>
            <small>{completed} of {workflow.length} checklist items completed</small>
          </div>
        </div>
      </section>
      <section className="civic-service-layout">
        <div className="civic-service-main">
          <article className="civic-service-panel">
            <div className="civic-service-panel-heading"><div><span className="civic-service-kicker">STEP 01</span><h2>Preparation checklist</h2></div><ClipboardList size={22} /></div>
            <p className="civic-service-muted">Tick each item only after checking it against the relevant official instructions.</p>
            <label className="civic-service-search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a checklist item" /></label>
            <div className="civic-service-checklist">
              {visibleItems.map((item) => {
                const done = selected.includes(item.id);
                return <button type="button" key={item.id} className={done ? 'civic-check-row is-done' : 'civic-check-row'} onClick={() => toggleItem(item.id)}>
                  {done ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                  <span><strong>{item.title}</strong><small>{item.detail}</small></span>
                </button>;
              })}
              {visibleItems.length === 0 && <p className="civic-service-empty">No checklist item matches that search.</p>}
            </div>
          </article>
          <article className="civic-service-panel">
            <div className="civic-service-panel-heading"><div><span className="civic-service-kicker">STEP 02</span><h2>Recommended process</h2></div><ArrowRight size={22} /></div>
            <ol className="civic-service-steps">
              {guidance.map((step, index) => <li key={step}><span>{String(index + 1).padStart(2, '0')}</span><div><strong>{step}</strong><small>Keep a dated note of the action and any acknowledgement received.</small></div></li>)}
            </ol>
          </article>
          <article className="civic-service-panel">
            <div className="civic-service-panel-heading"><div><span className="civic-service-kicker">STEP 03</span><h2>Follow-up record</h2></div><FileText size={22} /></div>
            <form className="civic-service-form" onSubmit={saveFollowUp}>
              <label>Current stage<select value={stage} onChange={(event) => setStage(event.target.value)}><option>Preparation</option><option>Request submitted</option><option>Acknowledgement received</option><option>Under review</option><option>Response received</option><option>Escalation required</option><option>Closed</option></select></label>
              <label>Application or acknowledgement reference<input value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Enter a reference (avoid sensitive identifiers)" /></label>
              <label>Follow-up notes<textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={4} placeholder="Record dates, office contacted, response received, and next action." /></label>
              <div className="civic-service-form-actions"><button className="civic-service-primary" type="submit">Update local tracker</button><button className="civic-service-secondary" type="button" onClick={reset}><RotateCcw size={16} /> Reset</button></div>
              {submitted && <p className="civic-service-success" role="status">Tracker updated in this page session. Copy your notes to a secure personal record before leaving.</p>}
            </form>
          </article>
        </div>
        <aside className="civic-service-aside">
          <article className="civic-service-panel civic-service-side-panel"><span className="civic-service-kicker">QUICK REFERENCE</span><h2>Before you contact an office</h2><ul><li>Use only the official department or local authority channel.</li><li>Ask for the current form, fee, timeline and required documents.</li><li>Keep copies of submissions and acknowledgement receipts.</li><li>Do not share passwords, OTPs or unnecessary personal records.</li></ul></article>
          <article className="civic-service-panel civic-service-side-panel"><span className="civic-service-kicker">TRACKER SNAPSHOT</span><h2>Your progress</h2><div className="civic-service-stat"><strong>{completed}</strong><span>Checklist items complete</span></div><div className="civic-service-stat"><strong>{stage}</strong><span>Current stage</span></div><div className="civic-service-stat"><strong>{reference ? 'Added' : '—'}</strong><span>Reference recorded</span></div></article>
          <article className="civic-service-panel civic-service-side-panel"><span className="civic-service-kicker">IMPORTANT</span><h2>Privacy and accuracy</h2><p>Keep sensitive documents on your own device. This page keeps entries in component state only; it does not send them to a government office or save them to an account.</p></article>
        </aside>
      </section>
    </main>
  );
}
