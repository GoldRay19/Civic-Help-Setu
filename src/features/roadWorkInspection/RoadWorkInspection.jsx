import { useEffect, useId, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ExternalLink, Printer, Route } from 'lucide-react';
import { localToday } from '../../services/recordWorkspaceService.js';
import {
  checklist, guidanceFor, observations, periodAdvice, records, roadOwners,
  sourceLabels, stages, validateStep,
} from './guidance.js';
import './inspection.css';

const loadSources = () => import('./sources.js').then((module) => module.default);
const steps = ['Road authority', 'Evidence', 'Follow-up', 'Your plan'];
const blank = { owner: '', observation: '', observed: '', record: '', start: '', end: '', stage: '' };
const corrections = 'https://github.com/GoldRay19/Civic-Help-Setu/issues/new?template=incorrect_information.md';

function Sources({ route }) {
  return (
    <aside className="rwi-sources" aria-label="Official guidance for your choice">
      <h3>Official guidance</h3>
      {!route && <p>Choose a road owner to see the relevant public sources. A road’s location alone does not identify its maintainer.</p>}
      {route?.warning && <p className="rwi-notice" role="status">{route.warning}</p>}
      {route?.records.map((source) => (
        <section key={source.id}>
          <strong>{source.title}</strong>
          <p>{source.issuer} · {source.geography}</p>
          <p className="rwi-meta">{source.version}</p>
          <p className="rwi-meta"><b>{sourceLabels[source.state]}</b> · Last verified {source.checked}</p>
          {!route.blocked && <p>{source.guidance}</p>}
          {source.url ? (
            <a href={source.url} target="_blank" rel="noopener noreferrer">
              {source.url} <ExternalLink size={14} aria-hidden="true" />
              <span className="rwi-quiet"> (opens new tab)</span>
            </a>
          ) : <p>No verified URL available.</p>}
        </section>
      ))}
    </aside>
  );
}

function Evidence({ answers, update, today, checked, onToggle }) {
  return (
    <>
      <label>What did you observe?
        <select value={answers.observation} required onChange={(event) => update('observation', event.target.value)}>
          <option value="">Choose a condition</option>
          {Object.entries(observations).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <label>Observation date (optional)
        <input type="date" max={today} value={answers.observed} onChange={(event) => update('observed', event.target.value)} />
      </label>
      <p>The defect liability period is the time a contract sets for addressing covered defects. Check the actual work order and amendments. Ranges vary by project.</p>
      <label>What does the work record show?
        <select value={answers.record} required onChange={(event) => update('record', event.target.value)}>
          <option value="">Choose the available evidence</option>
          {Object.entries(records).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      {answers.record === 'dates' && (
        <div className="rwi-dates">
          <label>Published start date
            <input type="date" required value={answers.start} onChange={(event) => update('start', event.target.value)} />
          </label>
          <label>Published end date
            <input type="date" required value={answers.end} onChange={(event) => update('end', event.target.value)} />
          </label>
        </div>
      )}
      <p role="status">{periodAdvice(answers)}</p>
      <fieldset>
        <legend>Preparation checklist · {checked.length} of {checklist.length} ready</legend>
        <p>These are suggestions. Keep copies privately and check the official channel for required documents.</p>
        {checklist.map((item) => (
          <label key={item} className="rwi-choice">
            <input type="checkbox" checked={checked.includes(item)} onChange={() => onToggle(item)} />
            {item}
          </label>
        ))}
      </fieldset>
    </>
  );
}

function Plan({ answers, checked, route, today }) {
  const { owner, observation, observed, stage, record, start, end } = answers;
  return (
    <>
      <p className="rwi-meta">Prepared {today} · Personal checklist only · Nothing filed</p>
      <h3>{route.verifyFirst ? 'Confirm the route first' : roadOwners[owner].name}</h3>
      <p>{roadOwners[owner].scope}</p>
      {route.verifyFirst && <p>Ask which office holds the latest maintenance record for this stretch. Confirm its reporting procedure before using a grievance channel.</p>}
      <h3>Resident observation · unverified</h3>
      <p>{observations[observation]}{observed && ' · ' + observed}</p>
      <p>{records[record]}{record === 'dates' && ' · ' + start + ' to ' + end}</p>
      <p>{periodAdvice(answers)}</p>
      <h3>{stages[stage].label}</h3>
      <p>{stages[stage].action}</p>
      <h3>Suggested wording for the responsible office</h3>
      <blockquote>
        Please confirm who maintains [road section and public landmarks].
        I observed the following condition{observed && ' on ' + observed} — {observations[observation].toLowerCase()}.
        {' '}{stage === 'closed' ? 'Please review the closure and consider a fresh inspection.' :
          stage === 'resolved' ? 'Please share the final repair record.' :
          'Please advise whether an inspection can be arranged and share any recorded findings.'}
        {' '}Which work order, defect clause or maintenance arrangement applies to this section?
      </blockquote>
      <h3>Records to keep</h3>
      <ul>{checklist.map((item) => <li key={item}>{checked.includes(item) ? 'Ready' : 'To check'} — {item}</li>)}</ul>
      <p>Review and complete the wording privately. Only the authority can confirm inspection results, contractual responsibility or an outcome.</p>
    </>
  );
}

function Wizard({ sources, today }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState(blank);
  const [checked, setChecked] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const name = useId();
  const title = useRef(null);
  const errorBox = useRef(null);
  const packet = useRef(null);
  const route = guidanceFor(answers.owner, sources, today);
  const final = step === steps.length - 1;

  function update(field, value) {
    setError('');
    if (field === 'owner' && value !== answers.owner) {
      setChecked([]);
      setAnswers({ ...blank, owner: value });
    } else {
      setAnswers((prev) => ({
        ...prev, [field]: value,
        ...(field === 'record' ? { start: '', end: '' } : {}),
      }));
    }
  }

  function go(next) {
    setError('');
    setMessage('');
    setStep(next);
    requestAnimationFrame(() => title.current?.focus());
  }

  function advance(event) {
    event.preventDefault();
    if (final) return;
    const issue = validateStep(step, answers, today);
    if (issue) {
      setError(issue);
      requestAnimationFrame(() => errorBox.current?.focus());
      return;
    }
    go(step + 1);
  }

  function printPlan() {
    // The surrounding support hub may contain unrelated private preparation notes.
    const plan = packet.current;
    plan.classList.add('rwi-printing');
    try {
      window.print();
    } finally {
      plan.classList.remove('rwi-printing');
    }
  }

  async function copyPlan() {
    try {
      await navigator.clipboard.writeText(packet.current.innerText);
      setMessage('Plan and sources copied to your clipboard.');
    } catch {
      setMessage('Clipboard unavailable. Select the plan and sources to copy them manually.');
    }
  }

  return (
    <>
      <ol className="rwi-steps" aria-label="Preparation steps">
        {steps.map((label, index) => (
          <li key={label} aria-current={step === index ? 'step' : undefined}>
            <span>{index < step ? <Check size={16} aria-label="Complete" /> : index + 1}</span>{label}
          </li>
        ))}
      </ol>
      <form onSubmit={advance} noValidate autoComplete="off">
        <div className="rwi-layout" ref={packet}>
          <section className="rwi-panel">
            <h2 tabIndex={-1} ref={title}>Step {step + 1} of 4 · {steps[step]}</h2>
            {error && <p role="alert" tabIndex={-1} ref={errorBox} className="rwi-notice">{error}</p>}
            {step === 0 && (
              <fieldset>
                <legend>Who maintains this stretch?</legend>
                <p>Match the public work board or latest handover order. Changing the authority clears later answers.</p>
                {Object.entries(roadOwners).map(([key, owner]) => (
                  <label key={key} className="rwi-choice">
                    <input type="radio" required name={name} value={key} checked={answers.owner === key} onChange={() => update('owner', key)} />
                    <span><b>{owner.name}</b><span className="rwi-meta">{owner.level} · {owner.scope}</span></span>
                  </label>
                ))}
              </fieldset>
            )}
            {step === 1 && (
              <Evidence answers={answers} update={update} today={today} checked={checked}
                onToggle={(item) => setChecked((items) => items.includes(item) ? items.filter((value) => value !== item) : [...items, item])} />
            )}
            {step === 2 && (
              <fieldset>
                <legend>Where does the request stand?</legend>
                <p>Use the latest response you received outside Civic Help Setu. These descriptions are preparation guidance.</p>
                {Object.entries(stages).map(([key, item]) => (
                  <label key={key} className="rwi-choice">
                    <input type="radio" name={name} required value={key} checked={answers.stage === key} onChange={() => update('stage', key)} />
                    {item.label}
                  </label>
                ))}
                <p role="status">{stages[answers.stage]?.action}</p>
              </fieldset>
            )}
            {final && <Plan answers={answers} checked={checked} today={today} route={route} />}
          </section>
          <Sources route={route} />
        </div>
        <div className="rwi-actions">
          {step > 0 && <button type="button" onClick={() => go(step - 1)}><ArrowLeft size={17} aria-hidden="true" /> Back</button>}
          {!final ? (
            <button type="submit" className="rwi-primary">Continue to {steps[step + 1].toLowerCase()} <ArrowRight size={17} aria-hidden="true" /></button>
          ) : (
            <>
              <button type="button" className="rwi-primary" onClick={printPlan}><Printer size={17} aria-hidden="true" /> Print plan</button>
              <button type="button" onClick={copyPlan}>Copy plan and sources</button>
            </>
          )}
          <button type="button" onClick={() => { setAnswers(blank); setChecked([]); go(0); }}>Start over</button>
        </div>
      </form>
      <p role="status">{message}</p>
    </>
  );
}

export default function RoadWorkInspection({ loader = loadSources, clock = localToday, embedded = false }) {
  const [catalog, setCatalog] = useState({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine);
  const [today, setToday] = useState(() => clock());
  const Heading = embedded ? 'h3' : 'h1';

  useEffect(() => {
    let active = true;
    Promise.resolve().then(loader).then((sources) => {
      if (!Array.isArray(sources)) throw new Error('Invalid road source list');
      if (active) setCatalog({ state: sources.length ? 'ready' : 'empty', sources });
    }).catch(() => {
      if (active) setCatalog({ state: 'error' });
    });
    return () => { active = false; };
  }, [loader, attempt]);

  useEffect(() => {
    function refresh() {
      setOffline(!navigator.onLine);
      setToday(clock());
    }
    const events = ['online', 'offline', 'focus'];
    events.forEach((event) => window.addEventListener(event, refresh));
    const timer = window.setInterval(refresh, 60000);
    return () => {
      events.forEach((event) => window.removeEventListener(event, refresh));
      window.clearInterval(timer);
    };
  }, [clock]);

  return (
    <section className="rwi" aria-label="Road work inspection guide">
      <header>
        <div className="rwi-kicker"><Route size={20} aria-hidden="true" /> Public works · India</div>
        <Heading>Road work quality and defect liability</Heading>
        <p>Find the responsible office, prepare an inspection request and follow up on a repair. This guide cannot file a complaint, determine liability or guarantee an outcome.</p>
        <p className="rwi-notice">Immediate danger? Move to safety and contact local emergency services. This guide cannot dispatch help. Never enter traffic or a work zone to collect evidence.</p>
      </header>
      {offline && <p className="rwi-notice" role="status">Offline. Loaded guidance remains available. Reconnect to open official links and check for changes.</p>}
      <p className="rwi-meta">Selections stay in page memory until you start over, leave or reload. Copying or printing creates a separate copy. Keep names, faces, number plates and private references out of public reports.</p>
      {catalog.state === 'loading' && <p role="status">Loading official road guidance…</p>}
      {catalog.state === 'error' && <p role="alert">Road guidance could not be loaded. Check your connection and retry.</p>}
      {catalog.state === 'empty' && <p role="status">No road guidance is available yet. Confirm the work order with its issuing office.</p>}
      {['empty', 'error'].includes(catalog.state) && (
        <button type="button" onClick={() => { setCatalog({ state: 'loading' }); setAttempt((n) => n + 1); }}>Retry loading</button>
      )}
      {catalog.state === 'ready' && <Wizard sources={catalog.sources} today={today} />}
      <footer>
        <a href={corrections} target="_blank" rel="noopener noreferrer">Report incorrect guide information on GitHub (public)</a>
        <p>Include the area, disputed guidance and official URL only. For road defects, contact the road authority directly.</p>
      </footer>
    </section>
  );
}
