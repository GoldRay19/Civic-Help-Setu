import { useState } from 'react';
import StandardPageHeader from '../common/StandardPageHeader';
import { chronology, commissioners, contexts, evidence, policy, rights, stages } from './pathways';
import './navigator.css';

function Citation({ item }) {
  return <small>
    <a href={item.url} rel="noreferrer">{item.label}</a> · {item.jurisdiction} · Checked {item.checked}
  </small>;
}

function Choice({ label, values, value, change }) {
  return <label>{label}
    <select value={value} onChange={event => change(Number(event.target.value))}>
      {values.map((text, index) => <option key={text} value={index}>{text}</option>)}
    </select>
  </label>;
}

const adjustments = ['a step-free workspace', 'accessible software', 'a scheduling adjustment', 'communication support', 'accessible documents'];
const formats = ['plain-text email', 'large print', 'screen-reader-friendly documents', 'a captioned meeting', 'a sign language interpreter'];

function Timeline({ stage }) {
  const [date, setDate] = useState('');
  const [record, setRecord] = useState(0);
  const [entries, setEntries] = useState([]);
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  function update(next, status) {
    setEntries(next);
    setMessage(status);
    setConsent(false);
  }

  function add(event) {
    event.preventDefault();
    if (entries.some(row => row.date === date && row.stage === stage && row.record === record)) {
      setMessage('That entry is already listed.');
      return;
    }
    update([...entries, { date, stage, record }], 'Added to your private timeline.');
    setDate('');
  }

  const text = chronology(entries);
  return <section>
    <h2>Private evidence chronology</h2>
    <p id="privacy-note">Use only dates and record types. Leave out diagnoses, names and identifiers.
      Entries stay in memory until you leave or reload this page. No files are uploaded.</p>
    <form onSubmit={add} aria-describedby="privacy-note" autoComplete="off">
      <p>Recording stage · <strong>{stages[stage][0]}</strong></p>
      <label>Event date<input type="date" required max={today} value={date} onChange={e => setDate(e.target.value)} /></label>
      <Choice label="Evidence held privately" values={evidence} value={record} change={setRecord} />
      <button className="btn btn-primary">Add event</button>
    </form>
    <p role="status">{message}</p>
    {entries.length > 0 && <>
      <ol>{text.split('\n').map(line => <li key={line}>{line}
        <button className="btn btn-secondary" aria-label={'Remove ' + line} onClick={() =>
          update(entries.filter(row => chronology([row]) !== line), 'Event removed.')}>Remove</button>
      </li>)}</ol>
      <label><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
        I reviewed the dates and understand the downloaded file remains on this device.</label>
      {consent && <a download="chronology.txt" href={'data:text/plain;charset=utf-8,' + encodeURIComponent(text)}>Download chronology</a>}
      <button className="btn btn-secondary" onClick={() => {
        update([], 'Chronology cleared.');
        setDate('');
        setRecord(0);
      }}>Clear chronology</button>
    </>}
  </section>;
}

export default function Navigator() {
  const [key, setKey] = useState('unknown');
  const [unclear, setUnclear] = useState(false);
  const [stage, setStage] = useState(0);
  const [adjustment, setAdjustment] = useState(0);
  const [format, setFormat] = useState(0);
  const context = contexts[key];
  const review = unclear || !context.contact;
  return <div className="workplace-guide">
    <StandardPageHeader title="Workplace accommodation" subtitle="Plan a request or follow up on a barrier in Indian public employment. Nothing is filed or sent here." />
    <section>
      <h2>General rights in India</h2>
      <p>Section 20 covers reasonable accommodation and a suitable, barrier-free working environment for employees with disabilities in government establishments. Confirm how the law applies to your situation.</p>
      <Citation item={rights} />
    </section>
    <section>
      <h2>Find the relevant office</h2>
      <label>Employer context
        <select value={key} onChange={e => setKey(e.target.value)}>
          {Object.entries(contexts).map(([id, item]) => <option key={id} value={id}>{item.label}</option>)}
        </select>
      </label>
      <label><input type="checkbox" checked={unclear} onChange={e => setUnclear(e.target.checked)} />
        Policy or jurisdiction is unclear, or instructions conflict</label>
      <h3>Employer policy and service rules</h3>
      <p>Section 21 requires an equal opportunity policy. Ask your personnel office for its current policy, service rules, contact person and secure submission method. Local forms and review procedures are unverified here.</p>
      <Citation item={policy} />
      <div aria-live="polite">
        {review ? <>
          <h3>Human review needed</h3>
          <p>{contexts.unknown.guidance}</p>
          <p>Take this question to your personnel office or a qualified adviser before escalating.</p>
          <blockquote>Which employer policy and authority apply to my role? Please clarify any conflicting instructions in writing and identify the relevant rule.</blockquote>
        </> : <>
          <h3>Employer grievance route</h3>
          <p>For alleged non-compliance with section 20, section 23 allows a complaint to the Grievance Redressal Officer. If dissatisfied with the action taken, you may approach the District-Level Committee on disability.</p>
          <Citation item={policy} />
          <h3>Separate commissioner contact</h3>
          <p>{context.guidance}</p>
          <Citation item={context.contact} />
        </>}
      </div>
      <Citation item={commissioners} />
    </section>
    <section>
      <h2>Prepare a message</h2>
      <p>These are optional planning stages. They do not set official procedures or deadlines. Avoid medical details and personal identifiers when adapting a draft.</p>
      <Choice label="Planning stage" values={stages.map(([name]) => name)} value={stage} change={setStage} />
      <Choice label="Adjustment to discuss" values={adjustments} value={adjustment} change={setAdjustment} />
      <Choice label="Communication preference" values={formats} value={format} change={setFormat} />
      <h3>Suggested wording</h3>
      <blockquote aria-live="polite">{stages[stage][1]} {adjustments[adjustment]}{[0, 2].includes(stage) ? '?' : '.'} My preferred communication format is {formats[format]}. Please let me know what information is needed and how to provide it securely.</blockquote>
    </section>
    <Timeline stage={stage} />
  </div>;
}
