import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, DoorOpen, Phone, ShieldCheck } from 'lucide-react';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  checkDirectory, goals, initial, national, other, references, services, validateChoices,
} from './guide.js';
import ReferralSteps, { Citation } from './ReferralSteps.jsx';
import './hub.css';

const loadDirectory = () => import('./directory.js').then(module => module.default);

function Field({ name, label, options, value, onChange, error, optional = false }) {
  return (
    <div className="osc-field">
      <label htmlFor={'osc-' + name}>{label}</label>
      <select id={'osc-' + name} name={name} value={value} onChange={onChange}
        required={!optional} aria-invalid={!!error} aria-describedby={error ? 'osc-error-' + name : undefined}>
        <option value="">{optional ? 'Other district or unsure' : 'Choose an option'}</option>
        {options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
      </select>
      {error && <span className="osc-error" id={'osc-error-' + name}>{error}</span>}
    </div>
  );
}

function Planner({ directory, today }) {
  const [choices, setChoices] = useState(initial);
  const [errors, setErrors] = useState({});
  const [showSteps, setShowSteps] = useState(false);
  const result = useRef(null);
  const form = useRef(null);
  const state = directory.find(row => row.state === choices.state);

  useEffect(() => {
    if (showSteps) {
      result.current?.focus({ preventScroll: true });
      result.current?.scrollIntoView?.({ block: 'start' });
    }
    else if (Object.keys(errors).length) form.current.elements.namedItem(Object.keys(errors)[0])?.focus();
  }, [showSteps, errors]);

  function change(event) {
    const { name, value } = event.target;
    setChoices({
      ...choices, [name]: value,
      ...(name === 'goal' && { reference: '' }),
      ...(name === 'state' && { district: '' }),
    });
    setErrors({});
    setShowSteps(false);
  }

  function submit(event) {
    event.preventDefault();
    const next = validateChoices(choices, directory);
    setErrors(next);
    setShowSteps(!Object.keys(next).length);
    if (showSteps) result.current?.focus();
  }

  function clear() {
    setChoices(initial);
    setErrors({});
    setShowSteps(false);
    form.current.elements.namedItem('goal').focus();
  }

  function field(name, label, options, optional) {
    return <Field name={name} label={label} options={options} optional={optional}
      value={choices[name]} onChange={change} error={errors[name]} />;
  }

  return (
    <>
      <form ref={form} onSubmit={submit} noValidate autoComplete="off">
        <h2>Find your next step</h2>
        <p>Choose broad options only. You can keep your location private.</p>
        {field('goal', 'What do you want to do?', goals)}
        {choices.goal === 'follow' && <>
          {field('reference', 'What kind of reference do you have?', references)}
          <small>Keep the number with you. This guide never asks for it.</small>
        </>}
        {field('service', 'What support would help?', services)}
        {field('state', 'State or union territory', [...directory.map(row => row.state), other].map(id => ({ id, label: id })))}
        {!!state?.districts.length && field('district', 'District (optional)', state.districts.map(({ name }) => ({ id: name, label: name })), true)}
        {Object.keys(errors).length > 0 && <p role="alert" className="osc-error">Check the highlighted choices.</p>}
        <div className="osc-actions">
          <button className="osc-primary" type="submit">Show guidance <ArrowRight size={18} aria-hidden="true" /></button>
          <button type="button" onClick={clear}>Clear choices</button>
        </div>
      </form>
      {showSteps && <ReferralSteps choices={choices} directory={directory} today={today} headingRef={result} />}
    </>
  );
}

export default function OneStopCentreHub({ load = loadDirectory }) {
  const [directory, setDirectory] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const navigate = useNavigate();
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(load).then(checkDirectory).then(
      rows => { if (active) setDirectory(rows); },
      () => { if (active) setDirectory(false); },
    );
    return () => { active = false; };
  }, [load, attempt]);

  function retry() {
    setDirectory(null);
    setAttempt(count => count + 1);
  }

  return (
    <section className="osc-hub" aria-labelledby="osc-title">
      <div className="osc-top">
        <strong><ShieldCheck aria-hidden="true" size={20} /> Private guidance</strong>
        <button type="button" onClick={() => navigate('/', { replace: true })}>
          <DoorOpen aria-hidden="true" size={18} /> Exit to home
        </button>
      </div>
      <aside className="osc-emergency" aria-label="Emergency help">
        <strong>Immediate danger in India?</strong>
        <a href="tel:112"><Phone aria-hidden="true" size={17} /> Call 112</a>
        <Citation source={national.emergency} today={today} />
      </aside>
      <h1 id="osc-title">One Stop Centre referrals and follow-up</h1>
      <p>One Stop Centres support women affected by violence. Use this guide for yourself or to help someone else. Civic Help Setu cannot contact a centre, check eligibility or look up a case.</p>
      <p className="osc-privacy">Choices stay in page memory until you clear them or leave. Use a safe device if possible. Exiting cannot erase browser history or call logs. Official links open in a new tab.</p>
      <div className="osc-layout">
        <div className="osc-panel">
          {directory === null && <LoadingState title="Loading local guidance" message="Opening the public directory…" />}
          {directory === false && <ErrorState title="Local directory unavailable" message="Use national guidance below or try loading the directory again." onRetry={retry} />}
          {directory?.length === 0 && <EmptyState title="No local records" message="Choose the private option for national guidance." />}
          {directory !== null && <Planner directory={directory || []} today={today} />}
        </div>
        <aside className="osc-info" aria-label="Access and privacy">
          <h2>Support you can ask for</h2>
          <Citation source={national.services} today={today}>
            <p>Centres can help with medical care, counselling, legal aid, police contact or temporary shelter. Confirm local availability before travelling.</p>
          </Citation>
          <h2>Ask for accessible support</h2>
          <p>You can ask for a sign language interpreter, a step-free entrance, help reading a form or a conversation in your language. Ask what is available and whether someone you trust can assist.</p>
          <blockquote>“I’d like to speak in private. Can we agree on a safe way to stay in touch?”</blockquote>
          {(!directory || !directory.length) && <Citation source={national.finder} today={today} />}
        </aside>
      </div>
    </section>
  );
}
