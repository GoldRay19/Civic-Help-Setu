import { useState } from 'react';
import { sheet, tender, wards } from './assets.js';
import { findings, label, phases, reviewDays, types } from './register.js';

function Trace({ asset }) {
  const xs = asset.points.map(p => p[0]);
  const ys = asset.points.map(p => p[1]);
  const left = Math.min(...xs) - 18;
  const top = Math.min(...ys) - 18;
  const box = [left, top, Math.max(...xs) - left + 18, Math.max(...ys) - top + 18];
  return <figure>
    <svg viewBox={box.join(' ')} role="img" aria-label={asset.name + ' approximate stretch from tender page ' + asset.page}>
      <polyline fill="none" stroke="#086797" strokeWidth="5" strokeLinejoin="round" points={asset.points.map(p => p.join(',')).join(' ')}/>
      {[asset.points[0], asset.points.at(-1)].map(([x, y], i) =>
        <circle key={i} cx={x} cy={y} r="6" fill="#fff" stroke="#124459" strokeWidth="3"/>)}
    </svg>
    <figcaption>Approximate trace on the public plan. Endpoints mark the illustrated stretch only. No surveyed boundaries or flow direction implied.</figcaption>
  </figure>;
}

function EvidenceList({ title, rows }) {
  return <section>
    <h3>{title}</h3>
    {!rows.length ? <p>No evidence recorded</p> : <ul>{rows.map((row, i) => <li key={i}>{label(row)}</li>)}</ul>}
  </section>;
}

function Options({ title, name, items, ...props }) {
  return <label className="dcd-field">{title}
    <select required name={name} {...props}>
      {Object.entries(items).map(([id, text]) => <option value={id} key={id}>{text}</option>)}
    </select>
  </label>;
}

function EntryForm({ asset, year, today, add }) {
  const [type, setType] = useState('observation');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const end = year + '-12-31';
  const finding = ['observation', 'inspection', 'check'].includes(type);
  function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    try {
      add({ ...Object.fromEntries(new FormData(form)), asset: asset.id });
      form.reset();
      setError('');
      setMessage('Added to this private register. No report was sent.');
    } catch (err) {
      setError(err.message);
      setMessage('');
    }
  }
  return <form autoComplete="off" onSubmit={submit} onChange={() => { setError(''); setMessage(''); }}>
    <h3>Add evidence for {year}</h3>
    <p>Use a safe public viewpoint. Stay away from drains, floodwater and work zones. Choose what you saw without identifying anyone. Enter public document codes only, never names, phone numbers or addresses.</p>
    <div className="dr-grid">
      <Options title="Record type" name="type" items={types} value={type} onChange={e => setType(e.target.value)}/>
      <label className="dcd-field">{type === 'plan' ? 'Planned date' : 'Record date'}
        <input type="date" name="date" required min={year + '-01-01'} max={type === 'plan' || end < today ? end : today}/>
      </label>
      {type !== 'observation' && <label className="dcd-field">Public document reference
        <input name="ref" required maxLength={31} placeholder="Code with a digit"/>
      </label>}
      {type === 'order' && <label className="dcd-field">Contractor code (optional)<input name="contractor" maxLength={31}/></label>}
      {finding && type !== 'check' && <Options title="When observed" name="phase" items={phases} defaultValue="unknown"/>}
      {finding && <Options title="Observed condition" name="finding" items={findings} defaultValue="uncertain"/>}
    </div>
    {type === 'check' && <p>This records a post-work inspection document. Use Resident observation for your own view.</p>}
    {error && <p className="dcd-banner dcd-banner--warn" role="alert">{error}</p>}
    <div className="dcd-btn-row">
      <button className="dcd-btn" type="submit">Add record</button>
      <span role="status">{message}</span>
    </div>
  </form>;
}

export default function Segment({ item, year, today, add, remove, showMap }) {
  const { asset, rows, plan, planDate, order, completion, before, after } = item;
  return <section className="dcd-card" aria-labelledby="dr-detail">
    <h2 id="dr-detail">{asset.name} · {asset.id}</h2>
    <p>Ward {wards[asset.ward]} · Catchment {asset.catchment} · {tender.owner}</p>
    <p><a className="dcd-link" href={sheet(asset.page)} target="_blank" rel="noreferrer">BMC catchment plan · page {asset.page} (10 MB PDF)</a></p>
    {showMap && <Trace asset={asset}/>}
    <p className="dcd-banner" role="status">Register status · {item.status}</p>
    {item.conflicting && <p className="dcd-banner dcd-banner--warn">Evidence conflicts. Check the dates, stretch and documents with the ward office.</p>}
    <dl className="dr-grid">
      <div><dt>Pre-monsoon plan</dt><dd>{plan ? label(plan) : planDate ?
        <a className="dcd-link" href={sheet(165)} target="_blank" rel="noreferrer">{planDate} · historical ward target in draft tender, p. 165</a>
        : 'No schedule recorded'}</dd></div>
      <div><dt>Work order</dt><dd>{order ? label(order) : 'No order or contractor confirmed'}</dd></div>
      <div><dt>Completion</dt><dd>{completion ? label(completion) : 'No completion report recorded'}</dd></div>
      <div><dt>Post-work check</dt><dd>{item.check ? label(item.check) : 'No matching check recorded'}</dd></div>
    </dl>
    {item.stale && <p className="dcd-banner dcd-banner--warn">Stale work order · older than {reviewDays} days. Check for revisions. This review reminder is not an official deadline.</p>}
    <div className="dr-grid">
      <EvidenceList title="Before work" rows={before}/>
      <EvidenceList title="After work" rows={after}/>
    </div>
    <EntryForm asset={asset} year={year} today={today} add={add}/>
    <h3>Source and inspection history</h3>
    {rows.length ? <ol>{rows.map((row, i) => <li key={i}>
      {label(row)}{' '}
      <button className="dcd-btn dcd-btn--secondary" aria-label={`Remove entry ${i + 1}, ${types[row.type]} on ${row.date}`}
        type="button" onClick={() => remove(row)}>Remove</button>
    </li>)}</ol> : <p>No resident entries for this stretch and year.</p>}
  </section>;
}
