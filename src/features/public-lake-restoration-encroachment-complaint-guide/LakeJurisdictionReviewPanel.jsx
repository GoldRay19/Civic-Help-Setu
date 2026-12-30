import { useState } from 'react';
import { MapPinned, ShieldCheck } from 'lucide-react';
import { LAKE_REVIEW_DIMENSIONS, LAKE_AUTHORITY_ROUTES, evaluateLakeReview, getLakeAuthorityRoute } from './lake-jurisdiction-review.js';
import './lake-jurisdiction-review.css';

export default function LakeJurisdictionReviewPanel() {
  const [checked, setChecked] = useState({});
  const [concern, setConcern] = useState(LAKE_AUTHORITY_ROUTES[0].value);
  const review = evaluateLakeReview(checked);
  const route = getLakeAuthorityRoute(concern);
  return <section className="lake-jurisdiction" aria-labelledby="lake-jurisdiction-title">
    <div className="lake-jurisdiction__heading"><div><span>Evidence and jurisdiction control</span><h3 id="lake-jurisdiction-title">Waterbody ownership and complaint routing matrix</h3></div><MapPinned size={22} aria-hidden="true" /></div>
    <p>Use this matrix to organise the public records needed before making a report. It does not establish land ownership, a waterbody boundary or a legal violation.</p>
    <label className="lake-jurisdiction__route-label">Concern type<select value={concern} onChange={(event) => setConcern(event.target.value)}>{LAKE_AUTHORITY_ROUTES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
    <div className="lake-jurisdiction__route"><span>Suggested first authority to confirm</span><strong>{route.office}</strong><p>{route.next}</p></div>
    <div className="lake-jurisdiction__progress" role="progressbar" aria-label="Waterbody evidence review progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow={review.percent}><span style={{ width: review.percent + '%' }} /></div>
    <p className="lake-jurisdiction__count">{review.completed} of {review.total} review checks completed · {review.percent}%</p>
    <div className="lake-jurisdiction__checks">{LAKE_REVIEW_DIMENSIONS.map((item) => <label key={item.id}><input type="checkbox" checked={Boolean(checked[item.id])} onChange={(event) => setChecked((current) => ({ ...current, [item.id]: event.target.checked }))} />{item.label}</label>)}</div>
    <div className="lake-jurisdiction__notice"><ShieldCheck size={17} aria-hidden="true" /><span>{review.complete ? 'All review prompts are marked. Verify every source with the competent authority.' : review.missing.length + ' checks remain. Use official land, survey and waterbody records before drawing conclusions.'}</span></div>
  </section>;
}
