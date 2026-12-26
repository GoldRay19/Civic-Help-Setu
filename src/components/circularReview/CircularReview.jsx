import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { can } from '../../services/accessControl';
import { safeHttpUrl } from '../../utils/safeContent';
import { catalogue, align, notes, languages, reviewPacket } from './model';
import './review.css';

const loadRecords = async () => (await import('./records')).records;
function Review({ record, lang, storageKey }) {
  const rows = record.clauses.map((row) => ({ ...row, ...align(row, lang) }));
  const options = (row) =>
    notes.filter(
      (note) =>
        note !== notes[1] || (!record.flags.length && !row.flags.length),
    );
  const empty = () => rows.map(() => notes[0]);
  const [choices, setChoices] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey));
      if (
        Array.isArray(saved) &&
        saved.length === rows.length &&
        rows.every((row, i) => options(row).includes(saved[i]))
      )
        return saved;
    } catch {
      /* Session storage may be disabled. */
    }
    return empty();
  });
  const [message, setMessage] = useState('');
  const count = choices.filter((c) => c !== notes[0]).length;
  function save(next) {
    setChoices(next || empty());
    try {
      if (next) sessionStorage.setItem(storageKey, JSON.stringify(next));
      else sessionStorage.removeItem(storageKey);
      setMessage(next ? 'Saved in this tab.' : 'Review cleared.');
    } catch {
      setMessage('Storage unavailable. Keep this review open.');
    }
  }
  function print() {
    document.body.classList.add('printing-circular');
    try {
      window.print();
    } finally {
      document.body.classList.remove('printing-circular');
    }
  }
  function download() {
    try {
      const data = reviewPacket(record, lang, choices);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(data)], { type: 'application/json' }),
      );
      a.download = 'editorial-review.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      setMessage('Editorial draft prepared. Nothing published.');
    } catch {
      setMessage('Cannot prepare review. Check permissions and flags.');
    }
  }
  const evidence = (
    <>
      <h3>
        {record.id} · {record.title} · {languages[lang]} review
      </h3>
      <p>
        {record.authority} · {record.jurisdiction}
      </p>
      <p>
        <a href={safeHttpUrl(record.url)} target="_blank" rel="noreferrer">
          Original English circular (PDF, opens in new tab)
        </a>{' '}
        · Published {record.published}
      </p>
      <p>
        <strong>
          {record.flags.length
            ? 'Review needed — ' + record.flags.join(', ')
            : 'English source checked'}
        </strong>{' '}
        · Last check {record.checked}
      </p>
      <p>
        Registry v{record.version} · {record.reason}
      </p>
      <p>
        Required for review — compare each excerpt with the original and record
        a decision. Optional — keep the PDF and any later correction. Check
        updates directly with CBSE.
      </p>
    </>
  );
  return (
    <>
      {evidence}
      <h3>2. Check meaning and terminology</h3>
      <p>
        The glossary suggests consistent wording. A difference may be valid.
        Check the context and numbers before deciding. All notes are personal
        and unofficial.
      </p>
      <p role="status">
        {count} of {rows.length} reviewed. {message}
      </p>
      {rows.map((row, i) => (
        <article key={row.id}>
          <div className="cr-grid">
            <div>
              <strong>English excerpt · {row.id}</strong>
              <p lang="en">{row.source}</p>
            </div>
            <div>
              <strong>Unofficial {languages[lang]} draft</strong>
              <p lang={lang}>{row.draft || '—'}</p>
            </div>
          </div>
          <p>
            Glossary — {row.term} → <span lang={lang}>{row.expected}</span>
          </p>
          <p>
            <strong>
              {row.flags.join(' · ') ||
                'Suggested wording found. Check meaning manually.'}
            </strong>
          </p>
          <label>
            My note for {row.id}
            <select
              value={choices[i]}
              onChange={(e) =>
                save(choices.map((c, j) => (i === j ? e.target.value : c)))
              }
            >
              {options(row).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </article>
      ))}
      <h3>3. Prepare your summary</h3>
      <p>
        Only note choices are saved in this tab for this version and language.
        Nothing is submitted. Clear your review on shared devices.
      </p>
      <button className="btn" onClick={print}>
        Print review
      </button>
      <button className="btn" onClick={() => save(null)}>
        Clear review
      </button>
      {can('civictranslationmemory.review') && (
        <button
          className="btn"
          disabled={count !== rows.length}
          onClick={download}
        >
          Download editorial draft
        </button>
      )}
      {createPortal(
        <div className="cr-print">
          <h2>Personal translation review · Unofficial</h2>
          {evidence}
          {rows.map((row, i) => (
            <p key={row.id}>
              {row.source} → <span lang={lang}>{row.draft || 'Missing'}</span> ·
              Glossary — <span lang={lang}>{row.expected}</span> ·{' '}
              {row.flags.join(', ')} · My note — {choices[i]}
            </p>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}

function Workspace({ records }) {
  const [index, setIndex] = useState(0);
  const [lang, setLang] = useState('hi');
  const first = useRef(null);
  useEffect(() => {
    first.current.focus();
  }, []);
  const record = records[index];
  const key = ['circular-v1', record.id, record.version, lang].join(':');
  return (
    <>
      <h3>1. Choose a circular and draft language</h3>
      <label>
        Circular and version
        <select
          ref={first}
          value={index}
          onChange={(e) => setIndex(Number(e.target.value))}
        >
          {records.map((r, i) => (
            <option key={r.id + r.version} value={i}>
              {r.id} · v{r.version} {r.flags.join(', ')}
            </option>
          ))}
        </select>
      </label>
      <label>
        Draft language
        <select value={lang} onChange={(e) => setLang(e.target.value)}>
          {Object.entries(languages).map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <Review key={key} storageKey={key} record={record} lang={lang} />
    </>
  );
}

export default function CircularReview({ offline, load = loadRecords }) {
  const [records, setRecords] = useState([]);
  const [phase, setPhase] = useState('idle');
  async function open() {
    setPhase('loading');
    try {
      const rows = catalogue(await load());
      setRecords(rows);
      setPhase(rows.length ? 'ready' : 'empty');
    } catch {
      setPhase('error');
    }
  }
  return (
    <section className="card circular-review" aria-labelledby="cr-title">
      <h2 id="cr-title">Government circular translation review</h2>
      <p>
        Compare archived English circulars with independent Hindi and Marathi
        drafts. These examples cover selected passages only.
      </p>
      <div role="status">
        {offline && (
          <p>
            Offline. Uncached records and official links may be unavailable.
          </p>
        )}
        {phase === 'loading' && 'Loading circulars…'}
        {phase === 'error' && 'Could not load or validate circulars.'}
        {phase === 'empty' && 'No circulars available.'}
      </div>
      {phase === 'ready' ? (
        <Workspace records={records} />
      ) : (
        <button className="btn" disabled={phase === 'loading'} onClick={open}>
          {phase === 'idle' ? 'Review circulars' : 'Retry'}
        </button>
      )}
    </section>
  );
}
