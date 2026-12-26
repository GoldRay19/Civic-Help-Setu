import { useContext, useState } from 'react';
import { createPortal } from 'react-dom';
import { LanguageContext } from '../../context/LanguageContext';
import { buildCalendar, readDraft, tasks } from './model';
import './calendar.css';

const loadNotices = async () => (await import('./sources')).notices;
const blank = () => tasks.map(() => false);
const fallback = (_, label) => label;
const month = row => row.deadline?.slice(0, 7) || 'Unresolved';

function Timeline({ row, print = false }) {
  return <div lang="en">
    <h3>{row.title}</h3>
    <p>{row.reference} · {row.issuer} · {row.jurisdiction}</p>
    <p>A corrigendum changes an earlier notice. Times below are as printed. No holiday adjustment has been applied.</p>
    <ol className="notice-versions">{row.versions.map(v => <li key={v.version}>
      <h4>Version {v.version} · {v.change}</h4>
      <p>{v.issued ? 'Issued' : 'Effective receipt date'} {v.date} · <strong>{[...v.flags].join(' · ') || 'Verified historical source'}</strong></p>
      {v.previous && <p>Previous deadline · {v.previous}</p>}
      <p>Printed deadline · <strong>{v.deadline || 'Unresolved · publication evidence needed'}</strong></p>
      {v.opening && <p>Technical opening · {v.opening} (separate event)</p>}
      <p>Holiday rule · {row.explanation || 'No holiday change verified in this amendment. Confirm the applicable terms with the issuer.'}</p>
      <a href={v.url} target="_blank" rel="noreferrer">{v.source} (official PDF, new tab)</a>
      {print && <p>{v.url}</p>}
      <p>Source checked {v.checked}</p>
      <p>Reviewer note · {v.note}</p>
    </li>)}</ol>
    <p>Ask {row.issuer} to confirm the current notice, applicable holiday order and exact receiving time before acting. Only the issuer can decide or accept a submission.</p>
  </div>;
}

function Checklist({ row, t }) {
  const [checks, setChecks] = useState(blank);
  const [message, setMessage] = useState('');
  const key = 'notice-calendar/v1/' + row.id + '/' + row.versions.map(v => v.version + '-' + v.checked).join('/');

  function draft(action) {
    try {
      if (action === 'save') {
        sessionStorage.setItem(key, JSON.stringify(checks));
        setMessage('Checks saved in this tab.');
      } else if (action === 'restore') {
        const raw = sessionStorage.getItem(key);
        if (!raw) return setMessage('No saved review for this notice version.');
        setChecks(readDraft(raw));
        setMessage('Review restored.');
      } else {
        sessionStorage.removeItem(key);
        setChecks(blank());
        setMessage('Review cleared.');
      }
    } catch { setMessage('Storage unavailable or invalid review. You can still print.'); }
  }

  function print() {
    document.body.classList.add('printing-notice-review');
    try { window.print(); }
    finally { document.body.classList.remove('printing-notice-review'); }
  }

  return <>
    <Timeline row={row} />
    <fieldset>
      <legend>{t('noticeCalendar.review', 'My evidence checklist · unofficial')}</legend>
      {tasks.map((task, i) => <label key={task}>
        <input type="checkbox" checked={checks[i]} onChange={e => {
          setChecks(checks.map((c, j) => i === j ? e.target.checked : c));
          setMessage('');
        }} />
        {i >= 2 && 'Optional · '}{t('noticeCalendar.task' + i, task)}
      </label>)}
      <p role="status">{checks.slice(0, 2).filter(Boolean).length} of 2 essential checks complete</p>
    </fieldset>
    <p>Save before switching notices or months. Only your checks are saved in this tab. Nothing is submitted.</p>
    <div className="notice-actions">
      <button className="btn" onClick={() => draft('save')}>{t('noticeCalendar.save', 'Save checks')}</button>
      <button className="btn" onClick={() => draft('restore')}>{t('noticeCalendar.restore', 'Restore checks')}</button>
      <button className="btn" onClick={() => draft('clear')}>{t('noticeCalendar.clear', 'Clear checks')}</button>
      <button className="btn" onClick={print}>{t('noticeCalendar.print', 'Print notice review')}</button>
    </div>
    <p role="status">{message}</p>
    {createPortal(<div className="notice-review-print" lang="en">
      <h2>Public notice deadline review</h2>
      <Timeline row={row} print />
      <h3>My checks · unofficial</h3>
      {tasks.map((task, i) => <p key={task}>{checks[i] ? '[x]' : '[ ]'} {i >= 2 && 'Optional · '}{task}</p>)}
    </div>, document.body)}
  </>;
}

export default function NoticeCalendar({ offline, load = loadNotices }) {
  const t = useContext(LanguageContext)?.t || fallback;
  const [rows, setRows] = useState([]);
  const [phase, setPhase] = useState('idle');
  const [filter, setFilter] = useState('');
  const [id, setId] = useState('');
  async function open() {
    setPhase('loading');
    try {
      const result = buildCalendar(await load());
      setRows(result);
      setPhase(result.length ? 'ready' : 'empty');
    } catch { setPhase('error'); }
  }
  const list = rows.filter(row => !filter || month(row) === filter);
  const selected = list.find(row => row.id === id);
  return <section className="card notice-calendar" aria-labelledby="notice-calendar-heading">
    <h2 id="notice-calendar-heading">{t('noticeCalendar.title', 'Public notice deadlines and holiday rules')}</h2>
    <p>Review selected historical notices by printed deadline. This independent calendar uses its own month filter. Dates are not live filing advice.</p>
    {offline && <p role="status">Offline. Loaded notices remain readable. Reconnect to check official PDFs.</p>}
    <div role="status">
      {phase === 'loading' && 'Loading deadlines…'}
      {phase === 'empty' && 'No deadlines in this archive.'}
      {phase === 'error' && 'Calendar unavailable or invalid. Check your connection and retry.'}
      {phase === 'ready' && list.length + ' notices shown'}
    </div>
    {phase === 'ready' ? <>
      <label>{t('noticeCalendar.month', 'Deadline month')}
        <select autoFocus value={filter} onChange={e => { setFilter(e.target.value); setId(''); }}>
          <option value="">All months</option>
          {[...new Set(rows.map(month))].map(m => <option key={m}>{m}</option>)}
        </select>
      </label>
      <ul>{list.map(row => <li key={row.id}>
        <button className="btn" aria-pressed={row.id === id} onClick={() => setId(row.id)}>
          {row.deadline || 'Unresolved'} · {row.title} {row.review && '· Check source'}
        </button>
      </li>)}</ul>
      {selected && <Checklist key={selected.id} row={selected} t={t} />}
    </> : <button className="btn" disabled={phase === 'loading'} onClick={open}>
      {['error', 'empty'].includes(phase) ? t('noticeCalendar.retry', 'Retry deadlines') : t('noticeCalendar.open', 'Open deadline calendar')}
    </button>}
  </section>;
}
