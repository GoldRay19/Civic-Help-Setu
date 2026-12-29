import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { can } from '../../services/accessControl';
import { safeHttpUrl } from '../../utils/safeContent';
import {
  catalogue,
  align,
  compareVersions,
  notes,
  languages,
  reviewPacket,
  JURISDICTION_GUIDANCE,
  PROCESS_STAGES,
  DOCUMENT_PREP_ITEMS,
  STATUS_EXPLANATIONS,
} from './model';
import './review.css';

const loadRecords = async () => (await import('./records')).records;

function GuidedCheck({ record }) {
  const [level, setLevel] = useState(record.jurisdictionLevel || '');
  const [stage, setStage] = useState('');
  const [prepared, setPrepared] = useState({});
  const levelInfo = level ? JURISDICTION_GUIDANCE[level] : null;
  const stageInfo = stage ? PROCESS_STAGES[stage] : null;
  const mismatch =
    Boolean(level) &&
    level !== 'unsure' &&
    record.jurisdictionLevel &&
    level !== record.jurisdictionLevel;
  const preparedCount = DOCUMENT_PREP_ITEMS.filter((item) => prepared[item.id]).length;

  return (
    <fieldset className="cr-fieldset">
      <legend>Guided authority, stage and document check</legend>
      <p className="cr-note">
        Selections below stay in memory only and reset when you leave or reload.
        Do not share Aadhaar, PAN, case numbers, addresses, or private notice scans.
      </p>
      <label>
        Which authority issued your notice?
        <select
          value={level}
          onChange={(e) => {
            setLevel(e.target.value);
            setStage('');
          }}
        >
          <option value="">Choose a jurisdiction level</option>
          <option value="central">Central government</option>
          <option value="state">State or union territory</option>
          <option value="district">District or subdivision</option>
          <option value="local">Local body (municipal or panchayat)</option>
          <option value="unsure">Unsure which authority issued it</option>
        </select>
      </label>
      <div role="status" aria-live="polite">
        {levelInfo && (
          <div className="cr-guidance">
            <p>
              <strong>Authority check ({levelInfo.label}):</strong>{' '}
              {levelInfo.authorityGuide}
            </p>
            <p>
              <strong>Official source:</strong> {levelInfo.sourceGuide}
            </p>
            <p>
              <strong>Language &amp; legal meaning:</strong>{' '}
              {levelInfo.legalLanguageNote}
            </p>
            <p>
              <strong>Safe escalation:</strong> {levelInfo.escalation}
            </p>
          </div>
        )}
        {mismatch && (
          <p className="cr-warning">
            <strong>Jurisdiction mismatch:</strong> This archived notice is{' '}
            {record.jurisdictionLevel} ({record.geography}). It does not establish
            rules or wording for a {level} notice. Verify the matching authority
            portal before relying on any translation.
          </p>
        )}
      </div>

      {level && (
        <>
          <label>
            What stage are you at?
            <select value={stage} onChange={(e) => setStage(e.target.value)}>
              <option value="">Choose a review stage</option>
              {Object.entries(PROCESS_STAGES).map(([key, info]) => (
                <option key={key} value={key}>
                  {info.label}
                </option>
              ))}
            </select>
          </label>
          <div role="status" aria-live="polite">
            {stageInfo && <p className="cr-guidance">{stageInfo.guidance}</p>}
          </div>
        </>
      )}

      <fieldset className="cr-checklist">
        <legend>
          Document preparation checklist ({preparedCount} of{' '}
          {DOCUMENT_PREP_ITEMS.length} prepared)
        </legend>
        {DOCUMENT_PREP_ITEMS.map((item) => (
          <label key={item.id} className="cr-check-item">
            <input
              type="checkbox"
              checked={Boolean(prepared[item.id])}
              onChange={(e) =>
                setPrepared((prev) => ({ ...prev, [item.id]: e.target.checked }))
              }
            />
            <span>{item.label}</span>
          </label>
        ))}
      </fieldset>
    </fieldset>
  );
}

function Review({ record, records, lang, storageKey, offline }) {
  const rows = record.clauses.map((row) => ({ ...row, ...align(row, lang) }));
  const diffs = compareVersions(records, record.id);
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
  const sourceHref = safeHttpUrl(record.url);
  const linkAvailable = Boolean(sourceHref) && !offline && record.status !== 'unavailable';
  const freshness = record.freshness || { level: 'Unknown', days: null, stale: true };
  const levelLabel =
    JURISDICTION_GUIDANCE[record.jurisdictionLevel]?.label ||
    record.jurisdictionLevel ||
    'Unknown level';
  const activeStatuses = record.flags.length ? record.flags : [record.status];

  const evidence = (
    <>
      <h3>
        {record.id} · {record.title} · {languages[lang]} review
      </h3>
      <p>
        <strong>Authority:</strong> {record.authority} ·{' '}
        <strong>Jurisdiction:</strong> {levelLabel} ·{' '}
        <strong>Geography:</strong> {record.geography || record.jurisdiction}
      </p>
      <p>
        <strong>Official source:</strong>{' '}
        {linkAvailable ? (
          <a href={sourceHref} target="_blank" rel="noopener noreferrer">
            Original English circular (PDF, opens in new tab)
          </a>
        ) : (
          <span>
            {record.status === 'unavailable'
              ? 'Official link currently unavailable'
              : 'Offline — official link unavailable right now'}
          </span>
        )}{' '}
        · Published {record.published}
      </p>
      <p className="cr-url">{record.url}</p>
      <p>
        <strong>Freshness:</strong> {freshness.level}
        {freshness.days !== null ? ` (${freshness.days} days since check)` : ''} ·{' '}
        <strong>Last verified:</strong> {record.checked}
      </p>
      <p>
        <strong>Rule version:</strong> {record.ruleVersion || 'Not recorded'} ·{' '}
        <strong>Registry snapshot:</strong> v{record.version} · {record.reason}
      </p>
      <div role="status" aria-live="polite">
        <p>
          <strong>
            {record.flags.length
              ? 'Review needed — ' + record.flags.join(', ')
              : 'English source checked'}
          </strong>
        </p>
        <ul className="cr-status-list">
          {activeStatuses.map((statusKey) => (
            <li key={statusKey}>
              <strong>{statusKey}:</strong>{' '}
              {STATUS_EXPLANATIONS[statusKey] ||
                'Verify this notice directly with the issuing authority.'}
            </li>
          ))}
        </ul>
      </div>
      {diffs.length > 0 && (
        <div className="cr-guidance">
          <strong>Revision history changes</strong>
          <ul>
            {diffs.map((diff) => (
              <li key={`${diff.from}-${diff.to}`}>
                v{diff.from} → v{diff.to}: {diff.changes.join(', ')}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p>
        Required for review — compare each excerpt with the original and record
        a decision. Optional — keep the PDF and any later correction. Check
        updates directly with the issuing authority.
      </p>
    </>
  );
  return (
    <>
      <GuidedCheck key={record.id + ':' + record.version} record={record} />
      {evidence}
      <h3>2. Check meaning and terminology</h3>
      <p>
        The glossary suggests consistent wording. A difference may be valid.
        Check the context and numbers before deciding. All notes are personal
        and unofficial.
      </p>
      <p role="status" aria-live="polite">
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
      <details className="cr-status-guide">
        <summary>What each verification status means</summary>
        <ul>
          {Object.entries(STATUS_EXPLANATIONS).map(([key, explanation]) => (
            <li key={key}>
              <strong>{key}:</strong> {explanation}
            </li>
          ))}
        </ul>
      </details>
      <h3>3. Prepare your summary</h3>
      <p>
        Only predefined note choices are saved in this tab for this version and
        language. Nothing is submitted or sent to a server. Clear your review on
        shared devices.
      </p>
      <p className="cr-note">
        Found a wording error or broken official link? Report the public notice
        ID, clause key, language, version, and official URL through the
        project&apos;s Incorrect Information issue template — omit personal data.
      </p>
      <button type="button" className="btn" onClick={print}>
        Print review
      </button>
      <button type="button" className="btn" onClick={() => save(null)}>
        Clear review
      </button>
      {can('civictranslationmemory.review') && (
        <button
          type="button"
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

function Workspace({ records, offline }) {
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
            <option key={r.id + ':' + r.version} value={i}>
              {r.id} · v{r.version} ({r.jurisdictionLevel}){' '}
              {r.flags.join(', ')}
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
      <Review
        key={key}
        storageKey={key}
        record={record}
        records={records}
        lang={lang}
        offline={offline}
      />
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
      <p className="cr-note">
        <strong>Information and navigation aid only.</strong> Civic Help Setu
        does not deliver or approve government services, make legal
        determinations, dispatch emergencies, or guarantee outcomes.
      </p>
      <div role="status" aria-live="polite">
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
        <Workspace records={records} offline={offline} />
      ) : (
        <button
          type="button"
          className="btn"
          disabled={phase === 'loading'}
          onClick={open}
        >
          {phase === 'idle' ? 'Review circulars' : 'Retry'}
        </button>
      )}
    </section>
  );
}
