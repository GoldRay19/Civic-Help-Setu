import { useState } from 'react';
import { compare, fields, histories, notices } from './notices';
import './food.css';

function Notice({ versions, input }) {
  const [item] = versions;
  const { result, checks } = compare(input, item);
  const archived = !['published', 'amended'].includes(item.status);
  return <article>
    <h3>{item.label.brand} {item.label.product} · {item.size}</h3>
    <p>{item.region} · {item.reason}</p>
    {versions.map((version, index) => <p key={version.date}>
      <a href={version.url} target="_blank" rel="noreferrer">{version.authority} · {version.id}</a>
      {' · '}{index ? 'Earlier version' : version.status} · Published {version.date} · Checked {version.checked}
      {version.change && <span> · {version.change}</span>}
    </p>)}
    <strong role="status">{result}</strong>
    <dl>{fields.map((key, i) => <div key={key}><dt>{key}</dt><dd>{item.label[key] || '—'} · {checks[i]}</dd></div>)}</dl>
    {!archived && <>
      <p><b>Agency advice for this notice</b> · {item.advice}</p>
      <label><input type="checkbox" disabled={!fields.some(key => input[key]?.trim())} /> I checked the pack size, codes, dates and region against the original notice. This is my own review.</label>
    </>}
  </article>;
}

export default function FoodRecall({ rows = notices }) {
  const [input, setInput] = useState({});
  const [revision, reset] = useState(0);
  const [archive, setArchive] = useState(false);
  const groups = histories(rows).filter(([row]) => archive !== ['published', 'amended'].includes(row.status));
  return <details className="food-check recall-no-print">
    <summary>Food recall • Compare your package label</summary>
    <p>For India, search the <a href="https://foscos.fssai.gov.in/food-recall" target="_blank" rel="noreferrer">FSSAI recall register</a> or review
      {' '}<a href="https://foscos.fssai.gov.in/consumergrievance/faqs" target="_blank" rel="noreferrer">Food Safety Connect complaint options</a>.</p>
    <p>This limited UK snapshot does not establish recall status in India. Check the original for updates. A match cannot confirm contamination and missing results cannot establish safety.</p>
    <fieldset><legend>Your observations • private and unverified</legend>
      <p>Enter label details only. Omit personal, purchase and health information. Use YYYY-MM-DD or YYYY-MM for dates, including expiry or use-by. Keep best-before separate.</p>
      <div className="food-grid">{fields.map(key => <label key={key}>{key}
        <input autoComplete="off" spellCheck={false} maxLength={80} value={input[key] || ''}
          onChange={event => { reset(n => n + 1); setInput({ ...input, [key]: event.target.value }); }} />
      </label>)}</div>
      <button type="button" className="btn btn-secondary" onClick={() => { reset(n => n + 1); setInput({}); }}>Clear label</button>
    </fieldset>
    <h2>Regulator notices</h2>
    <p>Names allow one changed character for five or more characters. Codes ignore case and spaces only. Compare all fields, even when one agrees.</p>
    <label><input type="checkbox" checked={archive} onChange={e => setArchive(e.target.checked)} /> Show withdrawn or inactive notices only</label>
    {!groups.length && <p role="status">No notices in this section of the snapshot.</p>}
    <div className="food-grid" key={revision}>{groups.map(group => <Notice key={group[0].id} versions={group} input={input} />)}</div>
  </details>;
}
