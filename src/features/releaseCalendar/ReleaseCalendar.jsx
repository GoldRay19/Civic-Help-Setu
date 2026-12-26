import { useState } from 'react';
import { createPortal } from 'react-dom';
import { draftKey, indexReleases, issuer, jurisdiction, readDraft, tasks } from './model';
import './calendar.css';

const loadSources = async () => (await import('./sources')).releases;
const emptyChecks = () => tasks.map(() => false);
const fallback = (_, label) => label;

function Timeline({ record, print = false }) {
  return <div lang="en">
    <h3>{record.name} · {record.period}</h3>
    <p>{jurisdiction} · {issuer}</p>
    <p><strong>{record.result}</strong> · Expected {record.expected}</p>
    <p>Reporting month identifies the data covered. The expected date comes from the calendar.
      Publication dates come from the bulletins. A missing link here cannot establish a missed release.</p>
    <ol className="release-versions">
      {[...record.schedule, ...record.publications].map((item, i) => <li key={i}>
        <strong>{item.expected
          ? 'Calendar v' + (i + 1) + ' · effective ' + item.effective + ' · expected ' + item.expected
          : 'Publication v' + (i + 1 - record.schedule.length) + ' · ' + item.edition + ' · ' + item.published}</strong>
        <p><a href={item.url} target="_blank" rel="noreferrer">{item.title}
          {item.page && ' · page ' + item.page} (official PDF, new tab)</a></p>
        {print && <p>{item.url}</p>}
        <p>Source checked {item.checked} · {[...item.flags].join(' · ') || 'verified historical source'}</p>
        <p>Reviewer note · {item.note}</p>
      </li>)}
    </ol>
    {!record.publications.length && <p>Publication evidence incomplete. No matching bulletin linked in this snapshot.</p>}
    <p>Provisional figures can change. Check the latest edition with the
      {' '}<a href="https://mospi.gov.in/" target="_blank" rel="noreferrer">ministry (external site)</a>
      {' '}using the series and reporting month. Only the publisher can confirm release status.
      No request is sent here.</p>
    {print && <p>https://mospi.gov.in/</p>}
  </div>;
}

function Review({ record, t }) {
  const [checks, setChecks] = useState(emptyChecks);
  const [message, setMessage] = useState('');
  const key = draftKey(record);

  function draft(action) {
    try {
      if (action === 'save') {
        sessionStorage.setItem(key, JSON.stringify(checks));
        setMessage('Checks saved in this tab.');
      } else if (action === 'restore') {
        const raw = sessionStorage.getItem(key);
        if (!raw) return setMessage('No saved checks for this version.');
        setChecks(readDraft(raw));
        setMessage('Checks restored.');
      } else {
        sessionStorage.removeItem(key);
        setChecks(emptyChecks());
        setMessage('Checks cleared.');
      }
    } catch { setMessage('Storage unavailable or invalid draft. You can still print.'); }
  }

  function print() {
    document.body.classList.add('printing-release');
    try { window.print(); }
    finally { document.body.classList.remove('printing-release'); }
  }

  return <>
    <Timeline record={record} />
    <fieldset>
      <legend>{t('releaseCalendar.review', 'My evidence review · unofficial')}</legend>
      {tasks.map((task, i) => <label key={task}>
        <input type="checkbox" checked={checks[i]} onChange={event => {
          setChecks(checks.map((c, n) => n === i ? event.target.checked : c));
          setMessage('');
        }} />
        {i >= 2 && 'Optional · '}{t('releaseCalendar.task' + i, task)}
      </label>)}
      <p role="status">{checks.slice(0, 2).filter(Boolean).length} of 2 essential checks complete</p>
    </fieldset>
    <p>Save before changing records or filters. Only checkmarks are saved in this tab.</p>
    <div className="release-actions">
      <button className="chs-dqp-btn" onClick={() => draft('save')}>{t('releaseCalendar.save', 'Save checks')}</button>
      <button className="chs-dqp-btn" onClick={() => draft('restore')}>{t('releaseCalendar.restore', 'Restore checks')}</button>
      <button className="chs-dqp-btn" onClick={() => draft('clear')}>{t('releaseCalendar.clear', 'Clear checks')}</button>
      <button className="chs-dqp-btn" onClick={print}>{t('releaseCalendar.print', 'Print release review')}</button>
    </div>
    <p role="status">{message}</p>
    {createPortal(<div className="release-print" lang="en">
      <h2>Dataset publication review</h2>
      <Timeline record={record} print />
      <h3>My evidence checks · unofficial</h3>
      {tasks.map((task, i) => <p key={task}>{checks[i] ? '[x]' : '[ ]'} {i >= 2 && 'Optional · '}{task}</p>)}
    </div>, document.body)}
  </>;
}

export default function ReleaseCalendar({ offline, t = fallback, load = loadSources }) {
  const [records, setRecords] = useState([]);
  const [state, setState] = useState('idle');
  const [filter, setFilter] = useState(false);
  const [selected, setSelected] = useState('');
  async function open() {
    setState('loading');
    try {
      const result = indexReleases(await load());
      setRecords(result);
      setState(result.length ? 'ready' : 'empty');
    } catch { setState('error'); }
  }

  const list = records.filter(r => !filter || r.followUp);
  const record = list.find(r => r.id === selected);
  return <section className="chs-dqp-card chs-dqp-no-print release-calendar" aria-labelledby="release-heading">
    <h2 id="release-heading">{t('releaseCalendar.title', 'Publication calendar and missing releases')}</h2>
    <p>Compare selected national release dates with published editions. This manually reviewed archive is independent of the publisher.</p>
    {offline && <p role="status">Offline. Loaded records remain readable. Reconnect to check official PDFs.</p>}
    <div role="status">
      {state === 'loading' && 'Loading release calendar…'}
      {state === 'empty' && 'No scheduled records in this archive.'}
      {state === 'error' && 'Calendar unavailable or invalid. Check your connection and retry.'}
      {state === 'ready' && (list.length ? list.length + ' matching releases' : 'No records need follow-up.')}
    </div>
    {state === 'ready' ? <>
      <p>{records.filter(r => r.followUp).length} of {records.length} entries need follow-up.
        This includes missing links and sources needing verification.</p>
      <label className="release-filter">
        <input autoFocus type="checkbox" checked={filter} onChange={event => {
          setFilter(event.target.checked);
          setSelected('');
        }} />{t('releaseCalendar.filter', 'Only missing links or records needing review')}
      </label>
      <label>{t('releaseCalendar.choose', 'Expected date · dataset and reporting month')}
        <select disabled={!list.length} value={selected} onChange={event => setSelected(event.target.value)}>
          <option value="">Choose a release</option>
          {list.map(r => <option key={r.id} value={r.id}>{r.expected} · {r.name} · {r.period} · {r.result}</option>)}
        </select>
      </label>
      {record && <Review key={record.id} record={record} t={t} />}
    </> : <button className="chs-dqp-btn" disabled={state === 'loading'} onClick={open}>
      {['empty', 'error'].includes(state) ? t('releaseCalendar.retry', 'Retry calendar') : t('releaseCalendar.open', 'Open publication calendar')}
    </button>}
  </section>;
}
