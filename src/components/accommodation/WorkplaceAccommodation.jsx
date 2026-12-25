import { useState } from 'react';
import { Link } from 'react-router-dom';
import StandardPageHeader from '../common/StandardPageHeader';
import { addEvent, chronology, draft, evidence, law, pathways, stages } from './guide';
import './guide.css';

function Select({ label, options, value, change }) {
  return <label>{label}
    <select value={value} onChange={event => change(event.target.value)}>
      {options.map(option => <option key={option}>{option}</option>)}
    </select>
  </label>;
}

function Timeline() {
  const [events, setEvents] = useState([]);
  const [date, setDate] = useState('');
  const [stage, setStage] = useState('Request');
  const [record, setRecord] = useState(evidence[0]);
  const [error, setError] = useState('');
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  function append(event) {
    event.preventDefault();
    try {
      setEvents(addEvent(events, { date, stage, record }, today));
      setDate('');
      setError('');
    } catch (problem) {
      setError(problem.message);
    }
  }

  function download() {
    try {
      const url = URL.createObjectURL(new Blob([chronology(events)], { type: 'text/plain;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'chronology.txt';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError('Download unavailable. Copy the entries below to a private location.');
    }
  }

  return <section>
    <h2>Private evidence chronology</h2>
    <p>Record dates and document types only. Entries clear when you leave this page. Anyone with access to your downloads could read the exported file.</p>
    <form autoComplete="off" onSubmit={append}>
      <div className="work-fields">
        <label>Event date<input required type="date" min="0001-01-01" max={today} value={date} onChange={event => setDate(event.target.value)} /></label>
        <Select label="Event stage" options={Object.keys(stages)} value={stage} change={setStage} />
        <Select label="Evidence type" options={evidence} value={record} change={setRecord} />
      </div>
      <button className="btn btn-primary">Add event</button>
    </form>
    {error && <p role="alert">{error}</p>}
    <p role="status">{events.length ? 'Events recorded • ' + events.length : 'No events recorded.'}</p>
    <ol>{events.map(item => {
      const name = [item.date, item.stage, item.record].join(' · ');
      return <li key={name}>{name} <button type="button" className="btn btn-secondary" aria-label={'Remove ' + name}
        onClick={() => { setEvents(events.filter(event => event !== item)); setError(''); }}>Remove</button></li>;
    })}</ol>
    <button type="button" className="btn btn-secondary" disabled={!events.length} onClick={download}>Download chronology (.txt)</button>
  </section>;
}

export default function WorkplaceAccommodation() {
  const [employer, setEmployer] = useState('Contract worker or unsure');
  const [stage, setStage] = useState('Request');
  const [format, setFormat] = useState('accessible email');
  const [ambiguous, setAmbiguous] = useState(false);
  return <div className="container section work-guide">
    <StandardPageHeader eyebrow="Public employment" title="Workplace accommodation"
      subtitle="Plan a request, ask for a review or document a barrier. Nothing is filed or sent here." />
    <section>
      <h2>General rights in India</h2>
      <p>Section 20(2) requires government establishments to provide reasonable accommodation and an accessible work environment for employees with disabilities. An accommodation is a change that removes a barrier without imposing a disproportionate or undue burden (§2(y)). A specific adjustment is not guaranteed.</p>
      <p>Section 21 calls for an equal opportunity policy. Ask for the current copy. Check coverage and any exemption notifications with a qualified adviser (§§2, 20).</p>
      <p>For suspected non-compliance with section 20, section 23 allows a complaint to the establishment’s Grievance Redressal Officer. The two-week inquiry period starts at complaint registration. It does not set a deadline for approving an initial request. If dissatisfied with the action taken, you may approach the District-Level Committee on disability.</p>
      <a href={law.url} target="_blank" rel="noreferrer">{law.title} · §§2, 20–23 (PDF)</a>
      <p>{law.authority} · {law.jurisdiction} · Published {law.published} · Checked {law.checked}</p>
      <Link to="/disability-grievance-navigator">Explore disability grievance authorities</Link>
    </section>
    <section>
      <h2>Check your employer’s process</h2>
      <p>These are planning suggestions. Local policies and individual service rules are unverified here.</p>
      <Select label="Employment context" options={Object.keys(pathways)} value={employer} change={setEmployer} />
      <p role="status">{pathways[employer]}</p>
      <label><input type="checkbox" checked={ambiguous} onChange={event => setAmbiguous(event.target.checked)} /> Coverage is unclear or policies conflict</label>
      {ambiguous && <p role="alert">Human review needed. Take the policy versions and the clarification draft below to your establishment officer or a qualified legal adviser. This page cannot resolve conflicting rules or arrange review.</p>}
    </section>
    <section>
      <h2>Prepare a message</h2>
      <p>Choose any step. This is a suggested sequence. Skip steps that do not apply.</p>
      <p><strong>Protect your privacy.</strong> Leave out diagnoses, medical records, names and employee IDs. Describe the work task and barrier. Ask about a secure channel before providing any sensitive evidence.</p>
      <div className="work-fields">
        {!ambiguous && <Select label="Planning step" options={Object.keys(stages)} value={stage} change={setStage} />}
        <Select label="Communication preference" options={['accessible email', 'screen-reader friendly text', 'large print', 'Braille', 'captioned meetings', 'sign language interpretation']} value={format} change={setFormat} />
      </div>
      <h3>{ambiguous ? 'Clarification' : stage} template</h3>
      <p>Copy this into a private editor and replace the bracketed prompts before sharing.</p>
      <blockquote aria-live="polite">{draft(stage, format, ambiguous)}</blockquote>
    </section>
    <Timeline />
  </div>;
}
