import React, { useMemo, useState } from 'react';

import './workspace.css';

import { buildPreparationSummary, getProgress, matchesQuery } from './engine.js';

const title = 'Public Cremation Facility Drinking Water and Sanitation Complaint Guide';

const intro = 'A practical workspace for recording facility observations, preparing a clear complaint and identifying the local authority channel. It does not report live facility conditions or submit complaints.';

const tasks = [
  { id: 'facility', label: 'Identify the facility and responsible local body', detail: 'Record the public facility name, locality, ward or district, and the municipal or other authority shown on an official notice.' },
  { id: 'water', label: 'Describe the drinking-water concern', detail: 'Note whether drinking water is unavailable, visibly contaminated, inaccessible, or not maintained. Avoid making a health diagnosis.' },
  { id: 'sanitation', label: 'Describe the sanitation concern', detail: 'Record the affected area, observed condition, accessibility impact and whether the issue is recurring.' },
  { id: 'date', label: 'Record when the issue was observed', detail: 'Use the date and approximate time of observation. Distinguish direct observation from information reported by someone else.' },
  { id: 'evidence', label: 'Prepare safe supporting evidence', detail: 'Use a brief description or a photograph of the public-area condition where lawful. Avoid capturing mourners, visitors, identity documents or private rituals.' },
  { id: 'contact', label: 'Confirm the correct complaint channel', detail: 'Check the facility notice board or the official municipal / district website for the responsible department and current contact route.' },
  { id: 'receipt', label: 'Keep the acknowledgement and follow-up date', detail: 'If a complaint is submitted through an official channel, retain its reference number privately and note the expected follow-up date.' }
];

const questions = [
  'Is safe drinking water available to visitors during the facility operating period?',
  'Are drinking-water points, taps and storage containers visibly maintained?',
  'Are toilets and handwashing facilities usable, clean and accessible?',
  'Is there a clear local authority contact or complaint register?',
  'Is there a safe way to report an urgent hazard without confronting staff or visitors?'
];

export default function CremationWaterSanitationWorkspace() {
  const [query, setQuery] = useState('');

  const [done, setDone] = useState([]);

  const [location, setLocation] = useState('');

  const [authority, setAuthority] = useState('');

  const [observedOn, setObservedOn] = useState('');

  const [description, setDescription] = useState('');

  const [channel, setChannel] = useState('Not yet confirmed');

  const [message, setMessage] = useState('');

  const progress = getProgress(tasks, done);

  const visibleTasks = useMemo(() => tasks.filter((item) => matchesQuery(item, query)), [query]);

  const summary = useMemo(() => buildPreparationSummary({ title, location, authority, observedOn, description, channel, completed: tasks.filter((item) => done.includes(item.id)).map((item) => item.label) }), [location, authority, observedOn, description, channel, done]);

  function toggle(id) {
    setDone((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);

  }
  function download() {
    const blob = new Blob([summary], { type: 'text/plain;charset=utf-8' });

    const url = URL.createObjectURL(blob);

    const anchor = document.createElement('a');

    anchor.href = url;

    anchor.download = 'cremation-facility-water-sanitation-complaint-notes.txt';

    anchor.click();

    URL.revokeObjectURL(url);

    setMessage('Your preparation note has been downloaded.');

  }

  return <main className="nsw-page">
    <header className="nsw-hero">
      <p className="nsw-eyebrow">Civic service workspace · Facility maintenance</p>
      <h1>{title}</h1>
      <p>{intro}</p>
      <div className="nsw-notice" role="note">
<strong>Important:</strong> Use only verified local authority information. Do not include names of visitors, Aadhaar numbers, phone OTPs, medical details or other sensitive personal data.</div>
      <div className="nsw-progress" aria-label={`Checklist progress: ${progress.percent}%`}>
        <div>
<span>Preparation progress</span>
<strong>{progress.completed} of {progress.total} complete</strong>
</div>
        <div className="nsw-track">
<span style={{ width: progress.percent + '%' }} />
</div>
      </div>
    </header>
    <section className="nsw-layout">
      <div className="nsw-main">
        <section className="nsw-card">
          <div className="nsw-section-head">
<div>
<p className="nsw-eyebrow">Step 1</p>
<h2>Complaint preparation checklist</h2>
</div>
<span className="nsw-count">{progress.percent}%</span>
</div>
          <label className="nsw-search">
<span className="nsw-sr-only">Filter checklist</span>
<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a checklist item…" />
</label>
          <div className="nsw-task-list">
            {visibleTasks.map((task) => <label className={`nsw-task ${done.includes(task.id) ? 'is-done' : ''}`} key={task.id}>
              <input type="checkbox" checked={done.includes(task.id)} onChange={() => toggle(task.id)} />
              <span>
<strong>{task.label}</strong>
<small>{task.detail}</small>
</span>
            </label>)}
            {visibleTasks.length === 0 && <p className="nsw-empty">No checklist items match that search.</p>}
          </div>
        </section>
        <section className="nsw-card">
          <p className="nsw-eyebrow">Step 2</p>
<h2>Observation prompts</h2>
          <p className="nsw-muted">Use these prompts to make the report specific and actionable. They are not a formal inspection standard.</p>
          <ul className="nsw-prompt-list">{questions.map((question) => <li key={question}>{question}</li>)}</ul>
        </section>
        <section className="nsw-card">
          <p className="nsw-eyebrow">Step 3</p>
<h2>Prepare your local record</h2>
          <div className="nsw-fields">
            <label>Facility locality / ward<input value={location} maxLength={140} onChange={(event) => setLocation(event.target.value)} placeholder="Area, ward or district (no private address)" />
</label>
            <label>Responsible authority (if verified)<input value={authority} maxLength={140} onChange={(event) => setAuthority(event.target.value)} placeholder="Municipal body / department" />
</label>
            <label>Date observed<input type="date" value={observedOn} onChange={(event) => setObservedOn(event.target.value)} />
</label>
            <label>Complaint channel<select value={channel} onChange={(event) => setChannel(event.target.value)}>
<option>Not yet confirmed</option>
<option>Official municipal portal</option>
<option>Facility complaint register</option>
<option>Official helpline / office</option>
<option>District administration channel</option>
</select>
</label>
            <label className="nsw-wide">What was observed?<textarea value={description} maxLength={900} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the location within the public facility, the observed issue and its impact. Separate facts from assumptions." />
</label>
          </div>
          <div className="nsw-actions">
<button type="button" onClick={download}>Download preparation note</button>
<button className="nsw-button-secondary" type="button" onClick={() => { setLocation('');
 setAuthority('');
 setObservedOn('');
 setDescription('');
 setChannel('Not yet confirmed');
 setDone([]);
 setMessage('Workspace cleared.');
 }}>Clear workspace</button>
</div>
          <p className="nsw-status" aria-live="polite">{message || 'Your entries remain in this page session; they are not submitted to an authority.'}</p>
        </section>
      </div>
      <aside className="nsw-side">
        <section className="nsw-card nsw-side-card">
<h2>Where to verify</h2>
<ul>
<li>Facility notice board and designated manager</li>
<li>Official municipal corporation / municipality website</li>
<li>District administration public grievance page</li>
<li>State urban development or local-government department</li>
</ul>
<p className="nsw-muted">Confirm jurisdiction, working hours and current contact details before sharing a complaint.</p>
</section>
        <section className="nsw-card nsw-side-card">
<h2>Safe reporting tips</h2>
<ul>
<li>Describe the issue, not the people using the facility.</li>
<li>Do not enter sensitive identifiers in this workspace.</li>
<li>For immediate danger, use the locally verified emergency route.</li>
<li>Keep the complaint acknowledgement for follow-up.</li>
</ul>
</section>
      </aside>
    </section>
  </main>;

}
