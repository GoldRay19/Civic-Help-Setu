import DomainScenarioLibrary from './DomainScenarioLibrary.jsx';
import { useState } from 'react';
import { ArrowRight, ClipboardCheck, ShieldAlert } from 'lucide-react';
import { DECISION_WORKFLOW, assessWorkflowCase, buildWorkflowNote } from './feature-decision-workflow.js';
import './feature-decision-workbench.css';
import FeatureCaseReviewMatrix from './FeatureCaseReviewMatrix.jsx';
const EMPTY = { locality: '', issueType: DECISION_WORKFLOW.issueTypes[0].value, observedDate: '', notes: '' };
export default function FeatureDecisionWorkbench() {
  const [input, setInput] = useState(EMPTY);
  const [review, setReview] = useState(null);
  const [note, setNote] = useState('');
  const [checked, setChecked] = useState({});
  const completed = DECISION_WORKFLOW.evidence.filter((item) => checked[item]).length;
  const update = (field, value) => setInput((current) => ({ ...current, [field]: value }));
  function prepare(event) { event.preventDefault(); setReview(assessWorkflowCase(input)); setNote(buildWorkflowNote(input)); }
  return <section className="decision-workbench civic-learn__panel" aria-labelledby="decision-workbench-title">
    <div className="decision-workbench__heading"><div><span>06 · Feature decision support</span><h2 id="decision-workbench-title">{DECISION_WORKFLOW.heading}</h2></div><ClipboardCheck size={22} aria-hidden="true" /></div>
    <p className="civic-learn__muted">Use the prompts to identify a likely first contact and organise a factual question. Confirm responsibility and current procedure with the official authority.</p>
    <form className="decision-workbench__form" onSubmit={prepare}>
      <label>Concern category<select value={input.issueType} onChange={(event) => update('issueType', event.target.value)}>{DECISION_WORKFLOW.issueTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
      <label>General locality / context<input value={input.locality} onChange={(event) => update('locality', event.target.value)} maxLength={160} placeholder="District, facility or public service area" /></label>
      <label>Date observed / relevant date<input type="date" value={input.observedDate} onChange={(event) => update('observedDate', event.target.value)} /></label>
      <label className="decision-workbench__wide">Factual description<textarea value={input.notes} onChange={(event) => update('notes', event.target.value)} rows={3} maxLength={1000} placeholder="Describe the issue without personal identifiers or assumptions." /></label>
      <button type="submit">Review route and prepare note <ArrowRight size={16} aria-hidden="true" /></button>
    </form>
    {review && <div className="decision-workbench__result" aria-live="polite"><strong>{review.ready ? 'Ready for personal review' : 'More information needed'}</strong>{review.missing.length > 0 && <p>Before proceeding, add: {review.missing.join(', ')}.</p>}<div className="decision-workbench__route"><span>Suggested first contact</span><h3>{review.route.office}</h3><p>{review.route.nextStep}</p></div><h3>Questions to confirm</h3><ul>{review.questions.map((item) => <li key={item}>{item}</li>)}</ul><div className="decision-workbench__note"><h3>Preparation note</h3><pre>{note}</pre><button type="button" className="civic-learn__secondary" onClick={() => { setReview(null); setNote(''); }}>Clear note</button></div></div>}
    <div className="decision-workbench__evidence"><div><h3>Evidence readiness checklist</h3><span>{completed}/{DECISION_WORKFLOW.evidence.length} reviewed</span></div>{DECISION_WORKFLOW.evidence.map((item) => <label key={item}><input type="checkbox" checked={Boolean(checked[item])} onChange={(event) => setChecked((current) => ({ ...current, [item]: event.target.checked }))} />{item}</label>)}</div>
    <FeatureCaseReviewMatrix />
    <div className="decision-workbench__safety"><ShieldAlert size={18} aria-hidden="true" /><ul>{DECISION_WORKFLOW.safety.map((item) => <li key={item}>{item}</li>)}</ul></div>
  <DomainScenarioLibrary />
</section>;
}
