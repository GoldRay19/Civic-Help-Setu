import { useState } from 'react';
import { Link } from 'react-router-dom';
import { checkSource, national, paymentStatus, states, topics } from './guideData';
import '../cooperativeSocietyElectionNavigator/navigator.css';
import './guide.css';

function Picker({ id, label, options, value, onChange }) {
  return (
    <div className="cse-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={event => onChange(event.target.value)}>
        {Object.entries(options).map(([key, item]) =>
          <option key={key} value={key}>{item.name}</option>)}
      </select>
    </div>
  );
}

function Sources({ items }) {
  return (
    <ul className="cse-checklist">
      {items.map(item => {
        const { url, warning } = checkSource(item);
        return (
          <li key={item.name}>
            {url ? <a href={url}>{item.name}</a> : item.name}
            {' · '}Checked <time dateTime={item.checked}>{item.checked}</time>
            {warning && <strong> · {warning}</strong>}
          </li>
        );
      })}
    </ul>
  );
}

function PaymentCheck() {
  const [due, setDue] = useState('');
  return (
    <div className="cse-banner cse-banner--info">
      <label htmlFor="dairy-due">Scheduled payment date, if known</label>{' '}
      <input id="dairy-due" type="date" value={due} aria-describedby="dairy-timing"
        onChange={event => setDue(event.target.value)} />
      <p id="dairy-timing" role="status">{paymentStatus(due)}</p>
      <small>Uses the calendar date in India. This guide cannot verify a bank transfer.</small>
    </div>
  );
}

function Records({ topic }) {
  const [ready, setReady] = useState([]);
  return (
    <section className="cse-card" aria-labelledby="dairy-records">
      <h2 id="dairy-records">Records to request or gather</h2>
      <p>Tick what you have. For missing items, ask for a copy or a written explanation.</p>
      <ul className="cse-checklist">
        {topic.records.map(record => (
          <li key={record}>
            <label className="cse-checklist-item">
              <input type="checkbox" checked={ready.includes(record)}
                onChange={event => setReady(event.target.checked
                  ? [...ready, record] : ready.filter(item => item !== record))} />
              {record}
            </label>
          </li>
        ))}
      </ul>
      <p role="status">{ready.length} of {topic.records.length} records ready</p>
      <button type="button" className="cse-btn" disabled={!ready.length}
        onClick={() => setReady([])}>Clear checklist</button>
    </section>
  );
}

export default function Guide() {
  const [stateId, setStateId] = useState('general');
  const [topicId, setTopicId] = useState('join');
  const state = states[stateId];
  const topic = topics[topicId];
  const membership = topicId === 'join' || topicId === 'missing';
  return (
    <div className="cse-workspace dairy-guide">
      <Link className="cse-back-link" to="/learn">All learning tools</Link>
      <header className="cse-header">
        <div className="cse-header-main">
          <p className="cse-kicker">Dairy cooperatives · India</p>
          <h1>Membership and milk payment grievances</h1>
          <p className="cse-lead">Choose where your society is registered and what you need to check.
            This guide does not file complaints or collect documents.</p>
        </div>
      </header>
      <div className="cse-filters">
        <Picker id="dairy-state" label="Society state" options={states} value={stateId} onChange={setStateId} />
        <Picker id="dairy-topic" label="What do you need help with?" options={topics} value={topicId} onChange={setTopicId} />
      </div>
      <p className="cse-banner cse-banner--privacy">Changing either selection clears the checklist and date.
        Keep originals and share only relevant copies through official channels. Mask unrelated bank entries,
        full account numbers and identity numbers. Never share a PIN or OTP with a caller.</p>
      <div className="cse-notices-list" key={stateId + topicId}>
        <section className="cse-card">
          <h2 aria-live="polite">{topic.name} · {state.name}</h2>
          <p>{topic.advice}</p>
          {topicId === 'delayed' && <PaymentCheck />}
        </section>
        <div className="cse-glossary-grid">
          <Records topic={topic} />
          <section className="cse-card" aria-labelledby="dairy-follow-up">
            <h2 id="dairy-follow-up">Who to ask and how to escalate</h2>
            <h3>1. Start at the society</h3>
            <p>{topic.request} Keep a dated copy and ask for an acknowledgement.</p>
            <h3>2. Request a cooperative review</h3>
            <p>Send the unresolved issue and the correction you want to the society’s managing committee.</p>
            <p>{membership
              ? 'Ask for the applicable membership bylaw, committee decision and review route. Confirm any filing deadline promptly.'
              : state.union}</p>
            <h3>3. Contact the department</h3>
            <p>{state.department} {topicId === 'quality' && state.quality}</p>
            <p>{state.grievance}</p>
            <p>A public grievance may not replace a formal cooperative dispute or appeal.
              Check the correct forum and time limits directly, even while awaiting a reply.</p>
          </section>
        </div>
        <section className="cse-card">
          <h2>Official sources and scope</h2>
          <p>National guidance describes common practices. Confirm the current bylaws, rate chart
            and payment cycle with your own society. District examples apply locally.</p>
          {state.sources.length > 0 && <><h3>{state.name}</h3><Sources items={state.sources} /></>}
          <h3>India</h3>
          <Sources items={national} />
        </section>
      </div>
    </div>
  );
}
