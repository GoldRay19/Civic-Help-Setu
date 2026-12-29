import { useEffect, useRef, useState } from 'react';
import { DISTRICTS, ISSUES, SOURCES, STATES } from './catalog.js';
import { buildSummary, emptyChoices, prepareGuide, relevantState, usesVisited, validateChoices } from './engine.js';
import './navigator.css';

const today = () => new Date().toISOString().slice(0, 10);
const labels = {
  issue: 'What do you need help with?',
  home: 'Issuing state or UT',
  scope: 'Which state handled the grievance?',
  visited: 'State or UT where the transaction occurred',
  district: 'District in the selected routing state (optional)',
};

function SourceCard({ source }) {
  return <li>
    <strong>{source.title || 'Source details unavailable'}</strong>
    <p>{source.issuingAuthority} · {source.jurisdiction} · {source.district ? source.district + ', ' : ''}{source.state}{source.issuingReference ? ' · Issuing-state reference' : ''}</p>
    <p>Catalogue record v{source.version} · Checked {source.lastVerifiedAt || 'unknown'} · {source.effectiveStatus}</p>
    <p>Publication date: {source.publicationDate || 'Not recorded'} · Effective date: {source.effectiveDate || 'Not recorded'}</p>
    {source.canPresentAsCurrentVerified
      ? <><a href={source.safeUrl} target="_blank" rel="noreferrer">Open {source.title} (new tab)</a><p>{source.safeUrl}</p></>
      : <p role="status">Source needs review. Its guidance is not confirmed current.</p>}
  </li>;
}

export default function Navigator({ records = SOURCES }) {
  const [values, setValues] = useState(emptyChoices);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [checked, setChecked] = useState({});
  const [message, setMessage] = useState('');
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false);
  const resultRef = useRef(null);
  const referenceDate = today();
  const guide = submitted ? prepareGuide(values, referenceDate, records) : null;

  useEffect(() => {
    const update = () => setOnline(navigator.onLine !== false);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  useEffect(() => { if (submitted) resultRef.current?.focus(); }, [submitted]);

  function change(event) {
    const { name, value } = event.target;
    setValues(old => ({
      ...old,
      ...(['issue', 'home', 'scope', 'visited'].includes(name) ? { district: '' } : {}),
      ...(name === 'issue' ? { scope: '', visited: '' } : {}),
      ...(name === 'scope' ? { visited: '' } : {}),
      [name]: value,
    }));
    setErrors({}); setSubmitted(false); setChecked({}); setMessage('');
  }
  function submit(event) {
    event.preventDefault();
    const next = validateChoices(values);
    setErrors(next);
    if (Object.keys(next).length) {
      document.getElementById('pds-dispute-' + Object.keys(next)[0])?.focus();
      return;
    }
    setSubmitted(true);
  }
  function reset() {
    setValues(emptyChoices); setErrors({}); setSubmitted(false); setChecked({}); setMessage('');
  }
  function download() {
    try {
      const text = buildSummary(values, checked, referenceDate, records);
      if (!text) throw new Error('No summary');
      const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url; link.download = 'ration-preparation.txt'; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage('Preparation summary ready for download.');
    } catch { setMessage('Download unavailable. Use print to keep a copy.'); }
  }
  function field(name, options, optional = false) {
    return <div className="pdsd-field" key={name}>
      <label htmlFor={'pds-dispute-' + name}>{labels[name]}</label>
      <select id={'pds-dispute-' + name} name={name} value={values[name]} onChange={change}
        required={!optional} aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? 'pds-dispute-error-' + name : undefined}>
        <option value="">{optional ? 'Not specified' : 'Choose an option'}</option>
        {options.map(option => <option key={option} value={option}>{name === 'scope' ? (option === 'home' ? 'Issuing state' : 'Transaction state') : option}</option>)}
      </select>
      {errors[name] && <span id={'pds-dispute-error-' + name} className="pdsd-error">{errors[name]}</span>}
    </div>;
  }

  return <main className="pdsd-workspace" aria-labelledby="pdsd-title">
    <header>
      <p>Independent civic information · India</p>
      <h1 id="pdsd-title">Public Distribution System Portability and Ration Entitlement Dispute Assistant</h1>
      <p>Find the relevant food-supply authority and prepare a private checklist for corrections, portability problems or grievances. This guide cannot check live entitlements, decide eligibility or submit a complaint.</p>
    </header>
    {!online && <p className="pdsd-notice" role="status">You are offline. The guide remains available if already loaded. Official links require a connection.</p>}
    <form onSubmit={submit} noValidate>
      <h2>1. Identify the issue</h2>
      <fieldset><legend>Routing details</legend>
        <div className="pdsd-field">
          <label htmlFor="pds-dispute-issue">{labels.issue}</label>
          <select id="pds-dispute-issue" name="issue" value={values.issue} onChange={change} required
            aria-invalid={Boolean(errors.issue)} aria-describedby={errors.issue ? 'pds-dispute-error-issue' : undefined}>
            <option value="">Choose an issue</option>
            {ISSUES.map(issue => <option key={issue.id} value={issue.id}>{issue.label}</option>)}
          </select>
          {errors.issue && <span id="pds-dispute-error-issue" className="pdsd-error">{errors.issue}</span>}
        </div>
        {field('home', STATES)}
        {values.issue === 'grievance' && field('scope', ['home', 'visited'])}
        {usesVisited(values) && field('visited', STATES)}
        {relevantState(values) && field('district', [...(DISTRICTS[relevantState(values)] || []), 'Other or unknown'], true)}
      </fieldset>
      <button type="submit">Show guidance</button>
      <button type="button" onClick={reset}>Reset</button>
    </form>
    {guide && <section className="pdsd-result" aria-labelledby="pdsd-result-title">
      <h2 id="pdsd-result-title" tabIndex={-1} ref={resultRef}>2. Guidance for {guide.state || 'your selection'}</h2>
      {guide.status === 'error' ? <p role="alert">Source information could not be loaded. Try again later.</p> :
        guide.status === 'empty' ? <p role="status">No source records are available for this selection.</p> : <>
          <p>{usesVisited(values) ? 'Start with the state where the transaction occurred. The issuing state remains relevant for card-record questions.' :
            'Start with the issuing state’s food-supply department for the card or grievance record.'}</p>
          {!guide.stateAvailable && <p className="pdsd-notice" role="status">A current state-specific reference is unavailable. Use the national directory to find the state portal.</p>}
          {!guide.districtAvailable && <p className="pdsd-notice" role="status">No verified district contact is listed for this selection. Ask the state department for the designated district officer.</p>}
          <h3>Official sources</h3>
          <ul className="pdsd-sources">{guide.sources.map(source => <SourceCard key={source.id} source={source} />)}</ul>
          <p>External links open official sites with their own privacy and submission processes. Check the current instructions there before sharing information.</p>
          <fieldset className="pdsd-checklist"><legend>3. Preparation checklist</legend>
            {guide.steps.map((step, index) => <label key={step}>
              <input type="checkbox" checked={Boolean(checked[index])} onChange={event => setChecked(old => ({ ...old, [index]: event.target.checked }))} /> {step}
            </label>)}
          </fieldset>
          <button type="button" onClick={download}>Download summary</button>
          <button type="button" onClick={() => window.print()}>Print checklist</button>
          <p role="status">{message}</p>
        </>}
    </section>}
    <aside className="pdsd-notice">
      <h2>Privacy and limits</h2>
      <p>Selections and checklist progress stay in this page’s memory and clear on refresh. No names, card numbers, OTPs, biometrics or documents are collected. Downloads and printouts remain under your control.</p>
      <p>If guidance is incorrect, use the project issue tracker and share only the public source URL and general jurisdiction. Do not post personal records or grievance details.</p>
      <a href="https://github.com/GoldRay19/Civic-Help-Setu/issues" target="_blank" rel="noreferrer">Report incorrect guide information (new tab)</a>
    </aside>
  </main>;
}
