import { useState } from 'react';
import { CheckCircle2, ListChecks } from 'lucide-react';
import { CASE_REVIEW_ITEMS, evaluateCaseReview, suggestedCaseChecks } from './case-review-matrix.js';
import './case-review-matrix.css';
export default function FeatureCaseReviewMatrix() {
  const [checked, setChecked] = useState({});
  const review = evaluateCaseReview(checked);
  const nextChecks = suggestedCaseChecks(checked);
  return <section className="case-review-matrix" aria-labelledby="case-review-title">
    <div className="case-review-matrix__heading"><div><span>Evidence quality control</span><h3 id="case-review-title">Feature-specific readiness matrix</h3></div><ListChecks size={21} aria-hidden="true" /></div>
    <div className="case-review-matrix__progress" role="progressbar" aria-label="Case review completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow={review.percent}><span style={{ width: review.percent + '%' }} /></div>
    <p className="case-review-matrix__count">{review.completed} of {review.total} checks completed · {review.percent}%</p>
    <div className="case-review-matrix__items">{CASE_REVIEW_ITEMS.map((item) => <label key={item.id}><input type="checkbox" checked={Boolean(checked[item.id])} onChange={(event) => setChecked((current) => ({ ...current, [item.id]: event.target.checked }))} /><span><strong>{item.label}</strong><small>{item.detail}</small></span></label>)}</div>
    <div className="case-review-matrix__next" aria-live="polite">{review.complete ? <p><CheckCircle2 size={17} aria-hidden="true" /> All prompts are marked. Independently verify the source and current process before relying on it.</p> : <><strong>Suggested next checks</strong><ul>{nextChecks.map((item) => <li key={item.id}>{item.label}</li>)}</ul></>}</div>
  </section>;
}
