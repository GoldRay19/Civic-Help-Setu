import { useEffect, useRef, useState } from 'react';
import { CHECKLIST, CONCERNS, LOCAL_AREAS, REGIONS, SOURCES, STAGES } from './catalog.js';
import { buildChecklist, resolveGuide, sourceState, validateChoices } from './engine.js';
import './workspace.css';

const today = () => new Date().toISOString().slice(0, 10);
const initial = { urgency: '', region: '', concern: '', stage: '', localArea: '' };
const labels = { urgency: 'Is anyone in immediate danger?', region: 'State or territory', concern: 'What is the concern?', stage: 'Current reporting stage', localArea: 'Municipal area, if applicable' };
const options = { urgency: ['Immediate danger', 'No immediate danger', 'Unsure'], region: REGIONS, concern: CONCERNS, stage: STAGES, localArea: LOCAL_AREAS };

function SourceCard({ source }) {
  const freshness = source.status === 'verified' ? 'verified recently' :
    source.status === 'stale' ? 'last checked ' + (source.verified ? new Date(source.verified).toLocaleDateString() : 'unknown date') :
    source.status === 'unavailable' ? 'unavailable' :
    'under review';
  return <li>
    <strong>{source.title || 'Source unavailable'}</strong>
    <p>{source.authority} · {source.geography}</p>
    <p>Status: {freshness}</p>
    <p>Version: {source.version || 'Version unknown'}</p>
    <p>{source.status === 'verified' ? 'Publication date: ' + (source.published || 'Not stated on the page') : 'Link withheld pending source review'}</p>
    {source.status === 'verified' && source.url && <a href={source.url} target="_blank" rel="noreferrer" aria-label={'Open ' + source.title + ' (new tab)'}>Open official page (new tab)</a>}
  </li>;
}

export default function IndustrialHazardSafetyHub() {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [checked, setChecked] = useState({});
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false);
  const [message, setMessage] = useState('');
  const resultHeading = useRef(null);
  const guide = resolveGuide(values, today());
  const urgent = values.urgency === 'Immediate danger' || values.urgency === 'Unsure';
  useEffect(() => {
    const update = () => setOnline(navigator.onLine !== false);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  useEffect(() => { if (submitted) resultHeading.current?.focus(); }, [submitted]);

  function change(event) {
    const { name, value } = event.target;
    setValues(old => ({ ...old, ...(['region', 'concern'].includes(name) ? { localArea: '' } : {}), [name]: value }));
    setErrors(old => ({ ...old, [name]: undefined }));
    setSubmitted(false);
    setChecked({});
    setMessage('');
  }
  function submit(event) {
    event.preventDefault();
    const next = validateChoices(values);
    setErrors(next);
    if (Object.keys(next).length) {
      document.getElementById('industrial-' + Object.keys(next)[0])?.focus();
      return;
    }
    setSubmitted(true);
  }
  function reset() {
    setValues(initial); setErrors({}); setSubmitted(false); setChecked({}); setMessage('');
  }
  function download() {
    const content = buildChecklist(values, checked, today());
    if (!content) { setMessage('A checklist is unavailable for this selection.'); return; }
    try {
      const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url; link.download = 'industrial-safety-checklist.txt'; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage('Checklist prepared for download.');
    } catch { setMessage('Download unavailable. You can print the checklist instead.'); }
  }
  function field(name) {
    return <div className="ih-field" key={name}>
      <label htmlFor={'industrial-' + name}>{labels[name]}</label>
      <select id={'industrial-' + name} name={name} value={values[name]} onChange={change}
        aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? 'industrial-error-' + name : undefined}>
        <option value="">Choose an option</option>
        {options[name].map(option => <option key={option}>{option}</option>)}
      </select>
      {errors[name] && <span id={'industrial-error-' + name} className="ih-error">{errors[name]}</span>}
    </div>;
  }

  return <section className="ih-workspace" aria-labelledby="industrial-title">
    <h1 id="industrial-title">Industrial Hazard Incident Reporting and Public Safety Information Hub</h1>
    <p>Find an official information channel and prepare a factual follow-up checklist. This hub does not receive reports, dispatch responders, or determine responsibility.</p>
    <aside className="ih-alert" aria-label="Immediate safety">
      <strong>Immediate danger or uncertainty about safety</strong>
      <p>Move away from the affected area if safe to do so. Do not approach or handle unknown material. Contact emergency services in India on <a href="tel:112">112</a> and follow official instructions.</p>
      <a href={SOURCES.emergency.url} target="_blank" rel="noreferrer">Ministry of Home Affairs emergency information (new tab)</a>
      <p>India · Source checked {SOURCES.emergency.verified} · {sourceState(SOURCES.emergency, today())}</p>
    </aside>
    {!online && <p role="status" className="ih-alert">You appear to be offline. The checklist remains available. Official pages may require a connection.</p>}
    <form onSubmit={submit} noValidate>
      <h2>1. Choose the situation</h2>
      {field('urgency')}
      {urgent ? <p role="alert">Use the emergency guidance above. Do not wait to complete this form.</p> :
        values.urgency === 'No immediate danger' && <>
          <h2>2. Find the responsible channel</h2>
          {['region', 'concern', 'stage'].map(field)}
          {values.region === 'Maharashtra' && values.concern === CONCERNS[2] && field('localArea')}
          <button type="submit">Show reporting guidance</button>
        </>}
      <button type="button" onClick={reset}>Reset</button>
    </form>
    {submitted && !urgent && <section className="ih-result" aria-labelledby="industrial-result">
      <h2 id="industrial-result" tabIndex={-1} ref={resultHeading}>3. Reporting guidance</h2>
      <p>Selected area: {values.region}. Concern: {values.concern}. Stage: {values.stage}.</p>
      <p>{guide.kind === 'pollution' ? 'Check the relevant state pollution control board for environmental complaints.' :
        guide.kind === 'workplace' ? 'Check the state industrial safety and health directorate for workplace safety concerns.' :
          'Check the district administration or local body for the responsible office and coordination.'}
        {' '}Responsibilities can vary by location and incident.</p>
      {guide.state !== 'verified' && <p role="status" className="ih-alert">A matching source is {guide.state}. Use the official directory to identify the appropriate office and verify its current process.</p>}
      <h3>Official sources</h3>
      <ul className="ih-sources">{guide.sources.map(source => <SourceCard key={source.id} source={source} />)}</ul>
      <p>Links are informational. Opening one does not submit a report. No response deadline is assumed.</p>
      {values.region === 'Maharashtra' && values.concern === CONCERNS[2] && values.localArea === 'Mumbai municipal area' &&
        <p>The Mumbai disaster management page provides coordination information. Confirm the responsible ward office for non-emergency concerns.</p>}
      <h3>Possible official process</h3>
      <ol>
        <li>Confirm the responsible office and its published reporting channel.</li>
        <li>Use that channel if you choose to report. Keep any acknowledgement privately.</li>
        <li>The receiving authority determines its next steps. Check its published status or escalation instructions.</li>
      </ol>
      {values.stage !== 'Preparing a report' && <p>Check your acknowledgement with the receiving office. If needed, ask that office about its published escalation process.</p>}
      <fieldset className="ih-checklist"><legend>Preparation checklist</legend>
        {CHECKLIST.map((item, index) => <label key={item}>
          <input type="checkbox" checked={Boolean(checked[index])} onChange={event => setChecked(old => ({ ...old, [index]: event.target.checked }))} /> {item}
        </label>)}
      </fieldset>
      <button type="button" onClick={download}>Download checklist</button>
      <button type="button" onClick={() => window.print()}>Print checklist</button>
      <p role="status">{message}</p>
    </section>}
    <p className="ih-privacy">Selections and checklist progress stay in this page’s memory and are cleared on refresh. No files, names, exact addresses or personal identifiers are collected. Downloads and printouts are under your control.</p>
    <p>For incorrect guide information, use the <a href="https://github.com/GoldRay19/Civic-Help-Setu/issues" target="_blank" rel="noreferrer">project issue tracker (new tab)</a>. Share only the public source URL and general jurisdiction. Never post incident evidence or personal details there.</p>
  </section>;
}
