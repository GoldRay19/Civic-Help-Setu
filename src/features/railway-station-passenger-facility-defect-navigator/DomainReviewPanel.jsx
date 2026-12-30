import DomainScenarioLibrary from './DomainScenarioLibrary.jsx';
import { useState } from 'react';
import { AlertTriangle, ClipboardList, Route } from 'lucide-react';
import { DOMAIN_WORKFLOW, assessDomainInput, buildDomainSummary } from './domain-workflow.js';
import './domain-review-panel.css';

const INITIAL = { locality: '', issueType: DOMAIN_WORKFLOW.issueTypes[0].value, observedDate: '', publicReference: '', notes: '' };

export default function DomainReviewPanel() {
  const [input, setInput] = useState(INITIAL);
  const [assessment, setAssessment] = useState(null);
  const [summary, setSummary] = useState('');
  const update = (field, value) => setInput((current) => ({ ...current, [field]: value }));

  function review(event) {
    event.preventDefault();
    const result = assessDomainInput(input);
    setAssessment(result);
    setSummary(buildDomainSummary(input));
  }

  return <section className="domain-review" aria-labelledby="domain-review-title">
    <div className="domain-review__heading"><div><span>06 · Domain-specific routing</span><h2 id="domain-review-title">{DOMAIN_WORKFLOW.heading}</h2></div><Route size={22} aria-hidden="true" /></div>
    <p className="domain-review__intro">Use this structured review to identify the likely first contact. It is a routing aid only; confirm responsibility and current procedure with the official authority.</p>
    <form className="domain-review__form" onSubmit={review}>
      <label>Concern type<select value={input.issueType} onChange={(event) => update('issueType', event.target.value)}>{DOMAIN_WORKFLOW.issueTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
      <label>General locality<input value={input.locality} onChange={(event) => update('locality', event.target.value)} maxLength={160} placeholder="District, facility or broad public location" /></label>
      <label>Observation / notice date<input type="date" value={input.observedDate} onChange={(event) => update('observedDate', event.target.value)} /></label>
      <label>Public reference (optional)<input value={input.publicReference} onChange={(event) => update('publicReference', event.target.value)} maxLength={100} placeholder="Public notice or redacted reference" /></label>
      <label className="domain-review__wide">Factual observation<textarea rows="3" value={input.notes} onChange={(event) => update('notes', event.target.value)} maxLength={900} placeholder="Describe only what you observed or what the public notice states." /></label>
      <button type="submit"><ClipboardList size={16} aria-hidden="true" /> Review routing and prepare note</button>
    </form>
    {assessment && <div className="domain-review__result" aria-live="polite"><strong>{assessment.status}</strong>{assessment.missing.length > 0 && <p>Still needed: {assessment.missing.join(', ')}.</p>}<div className="domain-review__route"><span>Suggested first contact</span><h3>{assessment.route.office}</h3><p>{assessment.route.nextStep}</p></div><details><summary>Review safeguards</summary><ul>{assessment.warnings.map((item) => <li key={item}>{item}</li>)}</ul></details><div className="domain-review__summary"><h3>Preparation note</h3><pre>{summary}</pre><button type="button" className="domain-review__clear" onClick={() => { setSummary(''); setAssessment(null); }}>Clear review</button></div></div>}
    <div className="domain-review__evidence"><h3>Feature-specific evidence prompts</h3><ul>{DOMAIN_WORKFLOW.evidence.map((item) => <li key={item}>{item}</li>)}</ul></div>
    <div className="domain-review__safeguard"><AlertTriangle size={17} aria-hidden="true" /><ul>{DOMAIN_WORKFLOW.safeguards.map((item) => <li key={item}>{item}</li>)}</ul></div>
  <DomainScenarioLibrary />
</section>;
}
