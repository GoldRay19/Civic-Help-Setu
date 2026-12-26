import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { authority, buildIndex, difference, fields, jurisdiction, money, readChecks, tasks, value } from './model';
import './estimates.css';

const loadRecords = async () => (await import('./statements')).statements;
const blank = () => tasks.map(() => false);
function change(n) {
  if (n === null) return 'Comparison withheld';
  if (!n) return 'No change';
  return (n > 0 ? 'Increase of ' : 'Decrease of ') + money(Math.abs(n));
}

function Year({ year, print }) {
  return <article>
    <h4>FY {year.label}</h4>
    <dl>
      {Object.entries(fields).map(([field, label]) => <div key={field}>
        <dt>{label}{field === 'spent' && ' to ' + year.spent.asOf}</dt>
        <dd>{money(value(year[field], field))}</dd>
      </div>)}
      <div><dt>Revision minus budget</dt><dd>{change(difference(year.budget, year.revised, 'revised'))}</dd></div>
    </dl>
    <h5>Evidence chronology</h5>
    {year.history.map(row => <section key={row.column + row.version}>
      <a href={row.url} target="_blank" rel="noreferrer">
        {fields[row.column]} · {row.asOf} · v{row.version} (official PDF)
      </a>
      {print && <p>{row.url}</p>}
      <p>Cost centre {row.centre} · Checked {row.checked}</p>
      <strong>{[...row.flags].join(' · ') || 'Verified historical extract'}</strong>
      {row.flags.has('superseded') && <p>Earlier estimate {money(row.estimate)} · Expenditure {money(row.spent)}</p>}
      <p>Reviewer note · {row.review}</p>
    </section>)}
  </article>;
}

function Report({ group, years, print = false }) {
  const [first, last] = years;
  return <>
    <h3>{group.name}</h3>
    <p>{authority} · {jurisdiction}</p>
    <p>Project works disclosures · Burial and cremations · General ledger {group.gl}.
      Figures cover this project only. Source amounts in thousands are shown in rupees.</p>
    <p>The budget estimate is the initial plan. The revised estimate updates it.
      Expenditure records spending through the date shown. Spending alone cannot confirm completion.</p>
    <div className="ward-year-grid">
      {years.map(year => <Year key={year.start} year={year} print={print} />)}
    </div>
    {last && <>
      <h4>Change from FY {first.label} to FY {last.label}</h4>
      <dl>{Object.entries(fields).map(([key, label]) => <div key={key}>
        <dt>{label}</dt><dd>{change(difference(first[key], last[key], key))}</dd>
      </div>)}</dl>
    </>}
    <p>A dash in a source means unavailable here. Only explicit zeroes appear as zero.
      Differences require verified matching cost centres, available figures and matching expenditure cut-offs.
      Conflicting or stale statements need review.</p>
    {years.some(y => y.history.some(r => r.flags.has('conflicting'))) &&
      <p role="note">The accounting references need confirmation. Check the cost centres with the department before comparing amounts.</p>}
    <p>For confirmation, ask the municipal Mechanical and Electrical Department for the original
      and revised statements using the ledger code and financial year. Civic Help Setu sends no requests.</p>
  </>;
}

function Review({ group, years }) {
  const [checks, setChecks] = useState(blank);
  const [message, setMessage] = useState('');
  const storageKey = 'ward-estimates/v1/' + group.gl + '/' +
    years.flatMap(y => y.history.map(r => [r.asOf, r.column, r.version, r.checked].join(':'))).join('/');

  function draft(action) {
    try {
      if (action === 'save') {
        sessionStorage.setItem(storageKey, JSON.stringify(checks));
        setMessage('Review saved in this tab.');
      } else if (action === 'restore') {
        const saved = sessionStorage.getItem(storageKey);
        if (!saved) return setMessage('No saved review for these statements.');
        setChecks(readChecks(saved));
        setMessage('Review restored.');
      } else {
        sessionStorage.removeItem(storageKey);
        setChecks(blank());
        setMessage('Review cleared.');
      }
    } catch { setMessage('Storage blocked or review invalid. You can still print.'); }
  }

  function print() {
    document.body.classList.add('print-ward-estimates');
    try { window.print(); }
    finally { document.body.classList.remove('print-ward-estimates'); }
  }

  return <>
    <Report group={group} years={years} />
    <fieldset>
      <legend>My evidence review · unofficial</legend>
      {tasks.map((task, i) => <label key={task}>
        <input type="checkbox" checked={checks[i]} onChange={e => {
          setChecks(checks.map((item, j) => j === i ? e.target.checked : item));
          setMessage('');
        }} />
        {i >= 2 && 'Optional · '}{task}
      </label>)}
      <p role="status">{checks.slice(0, 2).filter(Boolean).length} of 2 essential checks complete</p>
    </fieldset>
    <p>Save before changing projects or years. Only checkmarks are saved in this tab.</p>
    <div className="ward-review-actions">
      <button onClick={() => draft('save')}>Save checks</button>
      <button onClick={() => draft('restore')}>Restore checks</button>
      <button onClick={() => draft('clear')}>Clear checks</button>
      <button onClick={print}>Print comparison</button>
    </div>
    <p role="status">{message}</p>
    {createPortal(<div className="ward-estimates-print">
      <h2>Ward project comparison</h2>
      <Report group={group} years={years} print />
      <h3>My evidence review · unofficial</h3>
      {tasks.map((task, i) => <p key={task}>{checks[i] ? '[x]' : '[ ]'} {i >= 2 && 'Optional · '}{task}</p>)}
    </div>, document.body)}
  </>;
}

function Comparison({ group }) {
  const [from, setFrom] = useState(Math.max(0, group.years.length - 2));
  const [to, setTo] = useState(group.years.length - 1);
  const years = [...new Set([group.years[from], group.years[to]])];
  return <>
    {group.years.length > 1 && <div className="ward-year-grid">
      <label>Earlier financial year
        <select value={from} onChange={e => {
          const n = Number(e.target.value);
          setFrom(n);
          if (n >= to) setTo(n + 1);
        }}>
          {group.years.slice(0, -1).map((y, i) => <option value={i} key={y.start}>{y.label}</option>)}
        </select>
      </label>
      <label>Later financial year
        <select value={to} onChange={e => setTo(Number(e.target.value))}>
          {group.years.map((y, i) => i > from && <option value={i} key={y.start}>{y.label}</option>)}
        </select>
      </label>
    </div>}
    <Review key={from + '/' + to} group={group} years={years} />
  </>;
}

export default function WardEstimates({ load = loadRecords }) {
  const [state, setState] = useState('idle');
  const [groups, setGroups] = useState([]);
  const [gl, setGl] = useState('');
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  async function open() {
    setState('loading');
    try {
      const list = buildIndex(await load());
      setGroups(list);
      setState(list.length ? 'ready' : 'empty');
    } catch { setState('error'); }
  }

  const group = groups.find(g => g.gl === gl);
  return <section className="civic-card ward-estimates" lang="en" aria-labelledby="ward-estimate-title">
    <h2 id="ward-estimate-title">Ward allocations and revised estimates</h2>
    <p>Compare historical Mumbai project allocations and spending across financial years. These figures cover selected projects, not entire ward budgets.</p>
    {offline && <p role="status">Offline. Loaded figures remain readable. Reconnect to open official documents.</p>}
    <div role="status">
      {state === 'loading' && 'Loading statements…'}
      {state === 'empty' && 'No statements in this archive.'}
      {state === 'error' && 'Statements unavailable or invalid. Check your connection and retry.'}
    </div>
    {state === 'ready' ? <label>Ward and project
      <select autoFocus value={gl} onChange={e => setGl(e.target.value)}>
        <option value="">Choose a project</option>
        {groups.map(g => <option key={g.gl} value={g.gl}>{g.name}</option>)}
      </select>
    </label> : <button disabled={state === 'loading'} onClick={open}>
      {['empty', 'error'].includes(state) ? 'Retry statements' : 'Compare budget years'}
    </button>}
    {group && <Comparison key={gl} group={group} />}
  </section>;
}
