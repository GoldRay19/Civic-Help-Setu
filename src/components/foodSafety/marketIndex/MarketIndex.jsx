import { useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LanguageContext } from '../../../context/LanguageContext';
import { safeHttpUrl } from '../../../utils/safeContent';
import { indexRecords } from './model';
import './market.css';

const loadRecords = async () => (await import('./records')).records;
const tasks = [
  'Match the location and responsible authority.',
  'Check the source date and look for a newer report.',
  'Keep the public reference and your observation date separately.',
  'Ask the authority for a follow-up result or correction.',
];

function Citation({ record }) {
  return (
    <>
      <p>
        {record.authority} · {record.scope}
      </p>
      <p>{record.summary}</p>
      <a href={safeHttpUrl(record.url)} target="_blank" rel="noreferrer">
        Official source · {record.basis} {record.date} ↗
      </a>
      <p>
        Review v{record.version} · {record.status} at last check ·{' '}
        {record.checked}
      </p>
      <p>Reviewer note — {record.note}</p>
    </>
  );
}

function Checklist({ storageKey, children }) {
  const blank = () => tasks.map(() => false);
  const [checks, setChecks] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey));
      if (
        Array.isArray(saved) &&
        saved.length === tasks.length &&
        saved.every((v) => typeof v === 'boolean')
      )
        return saved;
    } catch {
      /* A private browser may block storage. */
    }
    return blank();
  });
  const [message, setMessage] = useState('');
  function save(next) {
    setChecks(next || blank());
    try {
      if (next) sessionStorage.setItem(storageKey, JSON.stringify(next));
      else sessionStorage.removeItem(storageKey);
      setMessage(next ? 'Saved in this tab.' : 'Checklist cleared.');
    } catch {
      setMessage('Storage unavailable. Keep this review open.');
    }
  }
  function print() {
    document.body.classList.add('printing-market');
    try {
      window.print();
    } finally {
      document.body.classList.remove('printing-market');
    }
  }
  return (
    <>
      <h3>3. Prepare your follow-up</h3>
      <p>
        Personal checklist only. This tab saves ticks for each record. Nothing
        is submitted.
      </p>
      <p role="status">
        {checks.slice(0, 2).filter(Boolean).length} of 2 required steps checked.{' '}
        {message}
      </p>
      {tasks.map((task, i) => (
        <label key={task}>
          <input
            type="checkbox"
            checked={checks[i]}
            onChange={() => save(checks.map((v, j) => (i === j ? !v : v)))}
          />
          {i < 2 ? 'Required for review' : 'Optional'} — {task}
        </label>
      ))}
      <button className="btn" onClick={print}>
        Print market checklist
      </button>
      <button className="btn" onClick={() => save(null)}>
        Clear checklist
      </button>
      {createPortal(
        <div className="market-print">
          {children}
          <h3>My checklist · Unofficial</h3>
          {tasks.map((task, i) => (
            <p key={task}>
              {checks[i] ? 'Checked' : 'Open'} ·{' '}
              {i < 2 ? 'Required for review' : 'Optional'} — {task}
            </p>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}

function Directory({ rows }) {
  const [index, setIndex] = useState(0);
  const first = useRef(null);
  useEffect(() => {
    first.current.focus();
  }, []);
  const record = rows[index];
  const key = ['market-v1', record.id, record.version].join(':');
  const evidence = (
    <>
      <h3>{record.title}</h3>
      <strong>
        {record.flags.length
          ? 'Review needed — ' + record.flags.join(', ')
          : 'Historical source checked'}
      </strong>
      <Citation record={record} />
      <h3>2. Confirm the next step</h3>
      <p>
        Independent summary. Check for newer information before relying on it.
        The authority can confirm findings or accept corrections. External links
        open in a new tab.
      </p>
      <a href={safeHttpUrl(record.link)} target="_blank" rel="noreferrer">
        {record.action} ↗
      </a>
    </>
  );
  return (
    <>
      <label>
        1. Choose a market or licensing guide
        <select
          ref={first}
          value={index}
          onChange={(e) => setIndex(Number(e.target.value))}
        >
          {rows.map((r, i) => (
            <option key={r.id} value={i}>
              {r.title}
            </option>
          ))}
        </select>
      </label>
      <article aria-live="polite">{evidence}</article>
      {record.prior.map((r) => (
        <details key={r.version}>
          <summary>
            Superseded · {r.title} · v{r.version}
          </summary>
          <Citation record={r} />
        </details>
      ))}
      <Checklist key={key} storageKey={key}>
        {evidence}
      </Checklist>
    </>
  );
}

export default function MarketIndex({ load = loadRecords }) {
  const t = useContext(LanguageContext)?.t || ((_, label) => label);
  const [phase, setPhase] = useState('idle');
  const [rows, setRows] = useState([]);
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
    setPhase('loading');
    try {
      const records = indexRecords(await load());
      setRows(records);
      setPhase(records.length ? 'ready' : 'empty');
    } catch {
      setPhase('error');
    }
  }
  return (
    <section className="card market-index" aria-labelledby="market-title">
      <h2 id="market-title">
        {t(
          'marketIndex.title',
          'Public market drinking water and food safety records',
        )}
      </h2>
      <p>
        Explore selected inspection reports, water samples and food licence
        guidance. Historical records cannot confirm present safety.
      </p>
      <div role="status">
        {offline && (
          <p>
            Offline. Official links and uncached reports may be unavailable.
          </p>
        )}
        {phase === 'loading' && 'Loading market records…'}
        {phase === 'empty' && 'No market records available.'}
        {phase === 'error' && 'Unable to load or validate market records.'}
      </div>
      {phase === 'ready' ? (
        <Directory rows={rows} />
      ) : (
        <button className="btn" disabled={phase === 'loading'} onClick={open}>
          {phase === 'idle'
            ? t('marketIndex.open', 'Browse market records')
            : 'Retry'}
        </button>
      )}
    </section>
  );
}
