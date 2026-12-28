import { useState } from 'react';
import { hospitals } from './sources';

const questions = {
  referral: 'Ask which office accepts the referral, who may issue it and whether an appointment is required.',
  waiting: 'Check which department maintains the list, how to confirm registration and how changes are communicated.',
  records: 'Ask the sending team which signed referral slip, transfer summary and reports to bring privately.',
  transfer: 'Ask both teams to confirm the destination, acceptance, transport arrangements and return instructions.',
  help: 'Ask where to raise a service concern and how to keep the acknowledgement.',
};

export default function Preparation({ hospital, rows, onClose }) {
  const [done, setDone] = useState([]);
  const name = hospitals[hospital].name;
  return <section className="hrp-prep" aria-labelledby="prep-title">
    <h2 id="prep-title" tabIndex={-1}>Prepare for {name}</h2>
    <p>Questions to ask the hospital. Only the care team can decide the arrangements. Check marks stay here until you close, switch hospitals or leave.</p>
    <p role="status">{done.length} of {Object.keys(questions).length} questions checked</p>
    <fieldset>
      <legend>Before leaving the referring facility</legend>
      {Object.entries(questions).map(([key, question]) => {
        const sources = rows.filter(r => (!r.source.hospital || r.source.hospital === hospital) &&
          Object.hasOwn(r.source.sections, key));
        return <div key={key}>
          <label><input type="checkbox" checked={done.includes(key)}
            onChange={e => setDone(e.target.checked ? [...done, key] : done.filter(k => k !== key))} /> {question}</label>
          {!sources.some(r => r.source.hospital === hospital) &&
            <small>Facility-specific procedure unavailable. Confirm with the hospital.</small>}
          {sources.map(({ source, id, alerts, checked }) => <small key={id}>
            {!source.hospital && 'Programme standard only. Check applicability · '}
            <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title} ↗</a>
            {' · Checked '}{checked}{alerts.length ? ' · Verify directly · ' + alerts.join(', ') : ''}
          </small>)}
        </div>;
      })}
    </fieldset>
    <p>Keep documents with you. The planner cannot book transport, add you to a list or contact a hospital.</p>
    <button onClick={() => window.print()}>Print questions</button>
    <button className="hrp-secondary" onClick={onClose}>Clear and close</button>
  </section>;
}
