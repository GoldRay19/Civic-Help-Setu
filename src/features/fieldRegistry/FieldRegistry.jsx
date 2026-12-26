import { useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LanguageContext } from '../../context/LanguageContext';
import { safeHttpUrl } from '../../utils/safeContent';
import { concepts, registry } from './model';
import './registry.css';

const loadForms = async () => (await import('./sources')).forms;
const tasks = [
  'Match the issuing office and form version.',
  'Check the field label and evidence instructions on the original form.',
  'Keep a copy of any relevant amendment.',
  'Ask the issuing office about unclear or conflicting wording.',
];

function Citation({ row, term }) {
  const pair = row.fields[term];
  return (
    <>
      <p>
        {row.authority} · {row.jurisdiction}
      </p>
      <p>
        <strong>{pair?.[0] || 'Field unavailable'}</strong>
      </p>
      <p>{pair?.[1]}</p>
      <a href={safeHttpUrl(row.url)}>Official {row.title} (PDF)</a>
      <p>
        <a href={safeHttpUrl(row.amendment)}>
          {row.basis} {row.date} (PDF)
        </a>
      </p>
      <small>
        Registry v{row.version} · At review — {row.status} · Checked{' '}
        {row.checked}
      </small>
      <p>Reviewer note — {row.note}</p>
    </>
  );
}

function Checklist({ draftKey, children }) {
  const [message, setMessage] = useState('');
  const [checks, setChecks] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(draftKey));
      if (
        Array.isArray(saved) &&
        saved.length === tasks.length &&
        saved.every((v) => typeof v === 'boolean')
      )
        return saved;
    } catch {
      /* Storage is optional. */
    }
    return tasks.map(() => false);
  });
  function change(next, clear = false) {
    setChecks(next);
    try {
      if (clear) sessionStorage.removeItem(draftKey);
      else sessionStorage.setItem(draftKey, JSON.stringify(next));
      setMessage(clear ? 'Review cleared.' : 'Saved in this tab.');
    } catch {
      setMessage(
        'Storage unavailable. Progress lasts until you leave this review.',
      );
    }
  }
  function print() {
    document.body.classList.add('printing-fields');
    try {
      window.print();
    } finally {
      document.body.classList.remove('printing-fields');
    }
  }
  const count = checks.slice(0, 2).filter(Boolean).length;
  return (
    <>
      <h3>3. Review your evidence</h3>
      <p>
        Personal checklist only. These steps are for your review. Only the
        issuing office can confirm requirements. Nothing is submitted.
      </p>
      <p role="status">
        {count} of 2 required steps checked. {message}
      </p>
      {tasks.map((task, i) => (
        <label key={task}>
          <input
            type="checkbox"
            checked={checks[i]}
            onChange={() => change(checks.map((v, j) => (i === j ? !v : v)))}
          />
          {i < 2 ? 'Required' : 'Optional'} — {task}
        </label>
      ))}
      <button type="button" className="btn" onClick={print}>
        Print comparison
      </button>
      <button
        type="button"
        className="btn"
        onClick={() =>
          change(
            tasks.map(() => false),
            true,
          )
        }
      >
        Clear this review
      </button>
      {createPortal(
        <div className="field-print">
          {children}
          <h2>Personal checklist · No official decision</h2>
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

function Comparison({ rows }) {
  const first = useRef(null);
  useEffect(() => {
    first.current.focus();
  }, []);
  const [term, setTerm] = useState('name');
  const [scope, setScope] = useState('');
  const selected = rows.filter((row) => !scope || row.key === scope);
  const draftKey =
    'fields:v1:' +
    term +
    ':' +
    selected.map((row) => row.key + '@' + row.version).join(',');
  const summary = (
    <>
      <h3>2. Compare {concepts[term]} · Independent explanations</h3>
      <p>
        Check the latest form with its issuing office before relying on any
        wording. Never carry evidence rules across forms.
      </p>
      <div className="field-grid">
        {selected.map((row) => (
          <article key={row.key}>
            <h4>{row.title}</h4>
            <strong>
              {row.warnings.length
                ? 'Review needed — ' + row.warnings.join(', ')
                : 'Source checked'}
            </strong>
            <Citation row={row} term={term} />
            {row.prior.map((old) => (
              <details key={old.version}>
                <summary>Superseded · v{old.version}</summary>
                <Citation row={old} term={term} />
              </details>
            ))}
          </article>
        ))}
      </div>
    </>
  );
  return (
    <>
      <h3>1. Choose a field and form</h3>
      <p>
        Only checklist ticks are saved in this tab per comparison. Do not enter
        personal details.
      </p>
      <label>
        Field
        <select
          ref={first}
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        >
          {Object.entries(concepts).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Issuing office
        <select value={scope} onChange={(e) => setScope(e.target.value)}>
          <option value="">Compare all forms</option>
          {rows.map((row) => (
            <option key={row.key} value={row.key}>
              {row.authority} · {row.title}
            </option>
          ))}
        </select>
      </label>
      <p role="status">
        {concepts[term]} · {selected.length} forms shown
      </p>
      {summary}
      <Checklist key={draftKey} draftKey={draftKey}>
        {summary}
      </Checklist>
    </>
  );
}

export default function FieldRegistry({ load = loadForms }) {
  const t = useContext(LanguageContext)?.t || ((_, label) => label);
  const [phase, setPhase] = useState('idle');
  const [rows, setRows] = useState([]);
  const [offline, setOffline] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false,
  );
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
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
      const records = registry(await load());
      setRows(records);
      setPhase(records.length ? 'ready' : 'empty');
    } catch {
      setPhase('error');
    }
  }
  return (
    <section className="card field-registry" aria-labelledby="field-title">
      <h2 id="field-title">
        {t('fieldRegistry.title', 'Official form field dictionary')}
      </h2>
      <p>
        Compare the wording used by different departments. Sources are reviewed
        snapshots. Check the original for changes.
      </p>
      <div role="status">
        {offline && (
          <p>Offline. Official links and uncached forms may be unavailable.</p>
        )}
        {phase === 'loading' && 'Loading forms…'}
        {phase === 'empty' && 'No forms listed.'}
        {phase === 'error' && 'Cannot load or validate the registry.'}
      </div>
      {phase !== 'ready' ? (
        <button
          type="button"
          className="btn"
          disabled={phase === 'loading'}
          onClick={open}
        >
          {phase === 'idle'
            ? t('fieldRegistry.open', 'Compare form fields')
            : 'Retry'}
        </button>
      ) : (
        <Comparison rows={rows} />
      )}
    </section>
  );
}
