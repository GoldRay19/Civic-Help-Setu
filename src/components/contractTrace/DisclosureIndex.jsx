import { useState } from 'react';
import { createPortal } from 'react-dom';
import { choices, flags, readDraft, steps, validateIndex } from './disclosureModel';
import './disclosures.css';

const loadCatalogue = async () => (await import('./disclosures')).catalogue;
const empty = () => steps.map(() => 0);

function Source({ row }) {
  return <>
    <p>{row.agency} · {row.jurisdiction} · Agency contract only · v{row.version}</p>
    <p>{row.issuer} · <a href={row.url} target="_blank" rel="noreferrer">{row.title} (external PDF)</a></p>
    <p>{row.dateType} · {row.date} · Source checked <time>{row.checked}</time></p>
    <p><strong>Source review · {flags(row)}</strong></p>
    <p>Reviewer note · {row.review}</p>
  </>;
}

function Chronology({ row }) {
  return <ol>{[...row.events].sort((a, b) => a.date.localeCompare(b.date)).map(event =>
    <li key={event.kind + event.date}>
      <time>{event.date}</time> · <strong>{steps.find(([key]) => key === event.kind)[1]}</strong>
      <br />{event.text}
      {event.conflict && <p><strong>Conflict to check</strong> · {event.conflict}</p>}
    </li>
  )}</ol>;
}

function Review({ row, revisions }) {
  const [answers, setAnswers] = useState(empty);
  const [restoring, setRestoring] = useState(false);
  const [message, setMessage] = useState('');
  const count = answers.filter(Boolean).length;

  function save() {
    const file = JSON.stringify({ id: row.id, version: row.version, answers });
    const link = document.createElement('a');
    try {
      link.href = URL.createObjectURL(new Blob([file], { type: 'application/json' }));
      link.download = 'contract-checklist.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch { setMessage('Download failed. Try printing instead.'); }
  }

  async function recover(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    setRestoring(true);
    try {
      if (file.size > 2048 || !/\.json$/i.test(file.name)) throw Error();
      setAnswers(readDraft(await file.text(), row));
      setMessage('Local choices restored.');
    } catch { setMessage('Cannot restore. Choose a checklist for this contract and version.'); }
    finally { setRestoring(false); }
  }

  const next = <p>For confirmation, ask {row.agency} for the matching award reference, signed amendments,
    release record and dated certificates. Only the agency can confirm its decisions. Nothing is submitted here.</p>;
  return <article>
    <h3>{row.project}</h3>
    <Source row={row} />
    <h4>Published chronology</h4>
    <Chronology row={row} />
    <details>
      <summary>Source history and amendments ({revisions.length} versions)</summary>
      {revisions.slice(0, -1).map(old => <section key={old.version}>
        <strong>Superseded index version</strong><Source row={old} /><Chronology row={old} />
      </section>)}
      <p>Current index version {row.version} · {row.review} Check the agency for later amendments.</p>
    </details>
    <h4>My evidence checklist · unofficial</h4>
    <p>For this review, identify the award and record a choice for each step. Optional supporting material includes inspection reports and dated correspondence. Keep these privately.</p>
    <p role="status">{count} of {steps.length} steps reviewed</p>
    <progress aria-label="Review progress" max={steps.length} value={count} />
    <div className="disclosure-steps">
      {steps.map(([kind, name, hint], i) => <section key={kind}>
        <h5>{i + 1}. {name}</h5>
        <p id={'check-' + kind}>{hint} {!row.events.some(e => e.kind === kind) && <strong>Reference unavailable in this index.</strong>}</p>
        <label>My check · {name}
          <select disabled={restoring} aria-describedby={'check-' + kind} value={answers[i]} onChange={e => {
            setAnswers(answers.map((a, j) => i === j ? Number(e.target.value) : a));
            setMessage('');
          }}>
            {choices.map((choice, n) => <option key={choice} value={n}>{choice}</option>)}
          </select>
        </label>
      </section>)}
    </div>
    {next}
    <p>Printing with a contract selected includes only this review. Save before switching contracts or leaving. The local file contains your choices and the public record ID and version. Keep it private. Clearing choices leaves downloaded copies untouched.</p>
    <button onClick={save}>Save local checklist</button>
    <button onClick={() => window.print()}>Print review</button>
    <button disabled={restoring} onClick={() => { setAnswers(empty()); setMessage('Choices cleared.'); }}>Clear choices</button>
    <label>Restore saved checklist on this device<input disabled={restoring} type="file" accept=".json" onChange={recover} /></label>
    <p role="status">{restoring ? 'Reading checklist…' : message}</p>
    {createPortal(<div className="contract-review-print">
      <h1>{row.project}</h1><Source row={row} /><p>{row.url}</p><Chronology row={row} />
      <h2>My unofficial checklist</h2>
      {steps.map(([key, name, hint], i) => <p key={key}>{name} · {choices[answers[i]]} — {hint}</p>)}
      {next}
    </div>, document.body)}
  </article>;
}

export default function DisclosureIndex({ online, load = loadCatalogue }) {
  const [state, setState] = useState('idle');
  const [index, setIndex] = useState(null);
  const [id, setId] = useState('');
  async function open() {
    setState('loading');
    try {
      const all = await load();
      const rows = validateIndex(all);
      setIndex({ all, rows });
      setState(rows.length ? 'ready' : 'empty');
    } catch { setState('error'); }
  }
  const row = index?.rows.find(item => item.id === id);
  return <section className="contract-trace disclosure-index" aria-labelledby="disclosure-title" lang="en">
    <h2 id="disclosure-title">Contract performance security and completion records</h2>
    <p>Trace an award through the guarantee, completion and repair period. These historical extracts apply only to the named contract. They do not establish current compliance or rules for other authorities.</p>
    {!online && <p role="status">Offline. Loaded records remain readable. Reconnect to check official sources.</p>}
    <div role="status">
      {state === 'loading' && 'Loading disclosure index…'}
      {state === 'empty' && 'No published records in this index.'}
      {state === 'error' && 'Index unavailable or invalid. Check your connection and retry.'}
    </div>
    {state !== 'ready' && <button disabled={state === 'loading'} onClick={open}>
      {['empty', 'error'].includes(state) ? 'Retry index' : 'Open disclosure index'}
    </button>}
    {state === 'ready' && <label>Contract and agency
      <select autoFocus value={id} onChange={e => setId(e.target.value)}>
        <option value="">Choose a contract</option>
        {index.rows.map(r => <option key={r.id} value={r.id}>{r.jurisdiction} · {r.agency} · {r.project}</option>)}
      </select>
    </label>}
    {row && <Review key={row.id} row={row} revisions={index.all.filter(r => r.id === id)} />}
  </section>;
}
