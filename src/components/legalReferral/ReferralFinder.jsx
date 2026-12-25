import { useState } from 'react';
import { findProviders, national, needs, preparation, services, stale } from './directory';
import './referral.css';

function Contact({ entry, onReport }) {
  const outdated = stale(entry);
  return <article className="lsa-record-card">
    <h3>{entry.name}</h3>
    {entry.detail && <p>{entry.detail}</p>}
    {outdated ? <strong>Contact review due. Recheck the official page before use.</strong> :
      entry.phone && <a href={'tel:' + entry.phone}>Call {entry.phone}</a>}
    <p><a href={entry.url} target="_blank" rel="noreferrer">Official source for {entry.name}</a> · Checked {entry.checked}</p>
    <button className="lsa-link-btn" type="button" onClick={() => onReport(entry.id)}>Report outdated contact for {entry.name}</button>
  </article>;
}

function Choice({ label, options, value, change }) {
  return <label>{label}
    <select value={value} onChange={event => change(event.target.value)}>
      {Object.entries(options).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select>
  </label>;
}

function Appointment({ options, need }) {
  const [provider, select] = useState(options[0].id);
  return <fieldset>
    <legend>Prepare for a conversation</legend>
    <Choice label="Office to contact" options={Object.fromEntries(options.map(item => [item.id, item.name]))} value={provider} change={select} />
    <p>Private to this page. Changing your selection clears progress. No booking or referral is sent.</p>
    <div key={provider}>
      {[
        'Ask how staff check conflicts before giving names or discussing events. If there may be a conflict, ask for an independent referral.',
        'Confirm a private contact method, interpreter or accessible meeting format.',
        preparation[need],
        'Ask which eligibility proof or copies are needed and how to provide them securely. Keep originals safe.',
        'Check the meeting date, time and place directly with the office.',
      ].map(prompt => <label key={prompt}><input type="checkbox" autoComplete="off" /> {prompt}</label>)}
      <label>Referral status
        <select defaultValue="None" autoComplete="off"><option>None</option><option>Requested</option><option>Referral received</option></select>
      </label>
      <label>Appointment status
        <select defaultValue="Not arranged" autoComplete="off"><option>Not arranged</option><option>Waiting for a reply</option><option>Provider confirmed directly (my record)</option><option>Cancelled</option></select>
      </label>
    </div>
  </fieldset>;
}

export default function ReferralFinder({ onReport }) {
  const [area, changeArea] = useState('other');
  const [need, changeNeed] = useState('unsure');
  const [type, changeType] = useState('information');
  const matches = findProviders(area, need, type);
  return <section className="legal-referral" aria-label="Community legal aid referrals">
    <aside><strong>Immediate danger in India?</strong> If safe, <a href="tel:112">call 112</a> for emergency help.
      {' '}<a href="https://www.mha.gov.in/scheme/dial-112-emergency-response-support-system-erss" target="_blank" rel="noreferrer">Ministry of Home Affairs • emergency response</a>
    </aside>
    <details>
      <summary>Find legal support and prepare for an appointment</summary>
      <p>Choose a broad topic only. Keep names, case details and documents private, including in contact corrections. A referral does not guarantee representation or an appointment.</p>
      <div className="referral-fields">
        <Choice label="Jurisdiction" options={{ other: 'Other or unsure • India', Delhi: 'Delhi', Kerala: 'Kerala' }} value={area} change={changeArea} />
        <Choice label="Broad need" options={needs} value={need} change={changeNeed} />
        <Choice label="Support wanted" options={services} value={type} change={changeType} />
      </div>
      <p role="status">{matches.length ? 'Local options to ask about • ' + matches.length : 'No verified local match in this selection. Ask NALSA for a local referral.'}</p>
      {need === 'liberty' && <strong>For urgent legal assistance use the national legal aid helpline below.</strong>}
      {type === 'mediation' && <p>If you feel unsafe or pressured, seek independent legal advice before considering joint discussions.</p>}
      {matches.map(entry => <Contact key={entry.id} entry={entry} onReport={onReport} />)}
      <Contact entry={national} onReport={onReport} />
      <p>Eligibility for free legal aid includes several categories, such as women and children. Ask the authority to review your circumstances and any applicable income threshold.
        {' '}<a href="https://nalsa.gov.in/legal-aid/" target="_blank" rel="noreferrer">NALSA • eligibility and assessment under sections 12 and 13</a>
      </p>
      <Appointment key={[area, need, type].join('-')} options={[...matches, national]} need={need} />
    </details>
  </section>;
}
