import { useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LanguageContext } from '../../context/LanguageContext';
import { safeHttpUrl } from '../../utils/safeContent';
import { historyFor, compare } from './model';
import './diff.css';

const loadArchive = async () => (await import('./versions')).versions;
const tasks = [
  'Check the original guideline and the later FAQ.',
  'Match the period you are asking about to the effective dates.',
  'Keep a copy of the relevant amendment.',
  'Ask the scheme office which exclusions apply to that period.',
];

function Source({ row }) {
  return (
    <article>
      <h4>Effective {row.effective}</h4>
      <a href={safeHttpUrl(row.url)} target="_blank" rel="noreferrer">
        {row.title} (official PDF, new tab)
      </a>
      <p>
        {row.authority} · {row.jurisdiction}
      </p>
      <p>
        <strong>
          {row.flags.length
            ? 'Review — ' + row.flags.join(', ')
            : 'Historical source checked'}
        </strong>
      </p>
      <small>
        {row.versionId} · At review — {row.status} · {row.checked}
      </small>
      <p>Reviewer note — {row.note}</p>
    </article>
  );
}

function Review({ before, after, draftKey }) {
  const empty = () => tasks.map(() => false);
  const [checks, setChecks] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(draftKey));
      if (
        Array.isArray(saved) &&
        saved.length === tasks.length &&
        saved.every((c) => typeof c === 'boolean')
      )
        return saved;
    } catch {
      /* Recovery is optional. */
    }
    return empty();
  });
  const [message, setMessage] = useState('');
  function save(next) {
    setChecks(next || empty());
    try {
      if (next) sessionStorage.setItem(draftKey, JSON.stringify(next));
      else sessionStorage.removeItem(draftKey);
      setMessage(next ? 'Saved in this tab.' : 'Review cleared.');
    } catch {
      setMessage(
        'Storage unavailable. Progress lasts only while this comparison stays open.',
      );
    }
  }
  function print() {
    document.body.classList.add('printing-scheme');
    try {
      window.print();
    } finally {
      document.body.classList.remove('printing-scheme');
    }
  }
  const summary = (
    <>
      <h3>
        PM-KISAN · {before.effective} to {after.effective}
      </h3>
      <p>
        Independent summary of selected historical clauses. Effective means when
        a rule began to apply. A missing excerpt does not prove a rule ended.
      </p>
      {before.effective === after.effective ? (
        <p>
          Conflicting sources share an effective date. Confirm the applicable
          version with the issuing authority before comparing.
        </p>
      ) : (
        compare(before, after).map(([title, kind, left, right]) => (
          <article key={title}>
            <h4>
              {title} · <strong>{kind}</strong>
            </h4>
            <div className="scheme-columns">
              <p>
                <b>Earlier</b> · {left}
              </p>
              <p>
                <b>Later</b> · {right}
              </p>
            </div>
          </article>
        ))
      )}
      <h3>Source history</h3>
      <div className="scheme-columns">
        <Source row={before} />
        <Source row={after} />
      </div>
      <p>
        Check the latest instructions on the{' '}
        <a href="https://pmkisan.gov.in/" target="_blank" rel="noreferrer">
          official PM-KISAN portal (new tab)
        </a>
        . Ask your state PM-KISAN nodal officer to confirm the applicable rules.
        Only the authority can decide eligibility.
      </p>
    </>
  );
  return (
    <>
      {summary}
      <h3>2. Prepare your questions</h3>
      <p>
        These are personal review steps. Only ticks are saved in this tab.
        Nothing is submitted.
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
            onChange={() => save(checks.map((c, j) => (i === j ? !c : c)))}
          />
          {i < 2 ? 'Required for review' : 'Optional'} — {task}
        </label>
      ))}
      <button className="btn" onClick={print}>
        Print rule summary
      </button>
      <button className="btn" onClick={() => save(null)}>
        Clear review
      </button>
      {createPortal(
        <div className="scheme-print">
          {summary}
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

function Archive({ rows }) {
  const first = useRef(null);
  useEffect(() => {
    first.current.focus();
  }, []);
  const [index, setIndex] = useState(rows.length - 1);
  const before = rows[index - 1],
    after = rows[index];
  const key = [
    'scheme-v1',
    after.serviceId,
    before.versionId,
    after.versionId,
  ].join(':');
  return (
    <>
      <label>
        1. Select an amendment
        <select
          ref={first}
          value={index}
          onChange={(e) => setIndex(Number(e.target.value))}
        >
          {rows.slice(1).map((r, i) => (
            <option key={r.versionId} value={i + 1}>
              {rows[i].effective} → {r.effective} · {r.versionId}
            </option>
          ))}
        </select>
      </label>
      <Review key={key} before={before} after={after} draftKey={key} />
    </>
  );
}

export default function SchemeRuleDiff({ load = loadArchive }) {
  const t = useContext(LanguageContext)?.t || ((_, label) => label);
  const [phase, setPhase] = useState('idle');
  const [offline, setOffline] = useState(false);
  const [rows, setRows] = useState([]);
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
      const versions = historyFor(await load());
      setRows(versions);
      setPhase(versions.length >= 2 ? 'ready' : 'empty');
    } catch {
      setPhase('error');
    }
  }
  return (
    <section className="card scheme-diff" aria-labelledby="scheme-diff-title">
      <h2 id="scheme-diff-title">
        {t('schemeDiff.title', 'Scheme eligibility rule changes')}
      </h2>
      <p>
        See how the PM-KISAN land area rule changed in 2019. No applicant
        details are needed.
      </p>
      <div role="status">
        {offline && (
          <p>Offline. Official links and uncached rules may be unavailable.</p>
        )}
        {phase === 'loading' && 'Loading rule history…'}
        {phase === 'empty' && 'Too few versions to compare.'}
        {phase === 'error' && 'Could not load or validate rule history.'}
      </div>
      {phase === 'ready' ? (
        <Archive rows={rows} />
      ) : (
        <button className="btn" disabled={phase === 'loading'} onClick={open}>
          {phase === 'idle'
            ? t('schemeDiff.open', 'Compare PM-KISAN rules')
            : 'Retry'}
        </button>
      )}
    </section>
  );
}
