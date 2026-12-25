import { useState } from 'react';
import { categories, places, prepare, relations } from './rules';
import './preparation.css';

const inputs = [
  ['type', 'Event type', { birth: 'Birth', death: 'Death' }],
  ['event', 'Where the event occurred', places],
  ['registration', 'Original registration area', places],
  ['residence', 'Current residence area', places],
  ['relation', 'Applicant relationship', relations],
  ['category', 'Field to correct', categories],
];

export default function Preparation() {
  const [answers, setAnswers] = useState({});
  const result = prepare(answers);
  return <section className="civil-prep" aria-label="Jurisdiction and evidence check">
    <h2>Which registrar should I contact?</h2>
    <p>For existing records only. This independent preparation guide does not change the packet below or any official register. No names or documents needed.</p>
    <div className="civil-inputs">{inputs.map(([key, label, choices]) =>
      <label key={key}>{label}
        <select value={answers[key] || ''} onChange={e => setAnswers({ ...answers, [key]: e.target.value })}>
          <option value="">Choose</option>
          {Object.entries(choices).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
        </select>
      </label>)}</div>
    <p role="status">{!result ? 'Choose all six fields to prepare your list.' :
      result.reasons.length ? 'Official confirmation needed' : 'Suggested first contact • registrar decides'}</p>
    {result && <div key={JSON.stringify(answers)}>
      <dl className="civil-summary">{inputs.map(([key, label, choices]) =>
        <div key={key}><dt>{label}</dt><dd>{choices[answers[key]]}</dd></div>)}</dl>
      <p>{result.candidate} Current residence is shown for context only.</p>
      {result.reasons.map(reason => <p key={reason}>{reason}</p>)}
      <p>Section 15 concerns errors in a register held by the registrar, subject to state rules. Confirm who holds the entry.</p>
      <a href="https://www.indiacode.nic.in/bitstream/123456789/1682/1/A1969-18_english.pdf#page=9">India Code · Registration of Births and Deaths Act, 1969 §15 · Checked 2026-12-24</a>
      {answers.registration === 'ndmc' && <p><a href="https://www.ndmc.gov.in/departments/public_health_BD_reg.aspx">NDMC registration offices · Checked 2026-12-24</a></p>}
      {['chennai','tamil'].includes(answers.registration) && <p><a href="https://gccapp.chennaicorporation.gov.in/birth_death_tn/AboutUs/FAQ.pdf#page=2">Tamil Nadu registrar FAQ · question 9 · Checked 2026-12-24</a></p>}
      {result.rules.map(row => <article key={row.topic}>
        <p>{row.text}</p><a href={row.url}>{row.source}</a> · Rules effective {row.effective} · Checked {row.checked}
      </article>)}
      <h3>Preparation questions · not mandatory evidence</h3>
      {result.prompts.map(text => <label key={text}><input type="checkbox" /> {text}</label>)}
      <button type="button" className="btn btn-secondary" onClick={() => {
        document.body.classList.add('printing-prep');
        try { window.print(); } finally { document.body.classList.remove('printing-prep'); }
      }}>Print preparation summary</button>
    </div>}
  </section>;
}
