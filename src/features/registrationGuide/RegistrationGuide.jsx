import { useOptionalAuth } from '../../context/AuthContext';
import { safeHttpUrl } from '../../utils/safeContent';
import { useState, useContext } from 'react';
import { LanguageContext } from '../../context/LanguageContext';
import { paths, selectRecords, restore, review, timeline } from './model';
import './guide.css';

const loadSources = async () => (await import('./sources')).default;

const blank = (tasks) => ({
  checks: tasks.map(() => false),
  entries: [],
});
function Sources({ records }) {
  return records.map((r) => (
    <article key={r.id}>
      <h4>{r.jurisdiction}</h4>
      {[...r.history].reverse().map((v) => (
        <div key={v.version}>
          <strong>
            {v.status === 'unavailable' ? (
              v.title
            ) : (
              <a href={safeHttpUrl(v.url)}>{v.title}</a>
            )}{' '}
            · v{v.version}
          </strong>
          <p>
            {v.authority} · Published {v.published || 'unknown'} · First
            effective date {v.effective || 'unknown'} · Checked {v.checked}
          </p>
          <p>
            Source check · {v.status}{' '}
            {v.flags.length > 0 && (
              <strong> · Review needed — {v.flags.join(', ')}</strong>
            )}
          </p>
          {v.flags.every((f) => f === 'dates incomplete') ? (
            <p>{v.summary}</p>
          ) : (
            <p>Summary withheld. Verify with the issuing authority.</p>
          )}
          <p>
            {v.reviewer} · {v.note}
          </p>
        </div>
      ))}
    </article>
  ));
}

function Planner({ records, t, path, userId, kind }) {
  const { tasks, title, scopes, actions } = paths[path];
  const storageKey = 'registration:v1:' + JSON.stringify([userId, path, kind]);
  const key =
    'registration:v1:' +
    records.map((r) => r.id + '-' + r.latest.version).join(':');
  const [draft, set] = useState(() => blank(tasks)),
    [message, say] = useState('');
  const { checks, entries } = draft;
  const done = checks.slice(0, 3).filter(Boolean).length;
  function edit(patch) {
    set({ ...draft, ...patch });
    say('Unsaved local changes.');
  }
  function add(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    try {
      edit({
        entries: timeline(
          [...entries, { date: data.get('day'), action: data.get('action') }],
          actions,
        ),
      });
      e.currentTarget.reset();
      say('Personal event added. Save to keep changes.');
    } catch {
      say('Check the date and avoid duplicate events. Maximum 30 entries.');
    }
  }
  function store(action) {
    try {
      if (action === 'save') {
        localStorage.setItem(storageKey, JSON.stringify({ ...draft, key }));
        say('Draft saved on this device.');
      }
      if (action === 'resume') {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return say('No draft for these source versions.');
        set(restore(raw, key, paths[path]));
        say('Personal draft restored.');
      }
      if (action === 'clear') {
        localStorage.removeItem(storageKey);
        set(blank(tasks));
        say('This draft cleared.');
      }
    } catch {
      say('Storage unavailable or draft invalid. Use print instead.');
    }
  }
  function print() {
    document.body.classList.add('print-registration');
    try {
      window.print();
    } finally {
      document.body.classList.remove('print-registration');
    }
  }
  return (
    <>
      <h3>
        2. {title} · {kind}
      </h3>
      <p>
        Official references · follow the links to verify updates. Unknown dates
        mean the source timing needs confirmation.
      </p>
      <Sources records={records} />
      {records.length !== scopes.length && (
        <p role="alert">
          Reference missing. Confirm details directly with the authority.
        </p>
      )}
      <aside>
        <strong>Evidence to discuss · {kind}</strong>{' '}
        {kind === 'birth'
          ? 'Ask whether a birth report from the hospital or evidence of a home birth is appropriate.'
          : 'Ask which death report or local evidence is accepted. Do not record cause of death here.'}{' '}
        If instructions conflict, ask the registrar for the current written rule
        before relying on a fee or document list.
      </aside>
      <h3>3. Prepare your own record</h3>
      <p>
        First three checks required for this guide only. Keep evidence private.
        Do not send personal documents here.
      </p>
      <progress max="3" value={done} aria-label="Review progress" />{' '}
      <span role="status">{done} of 3 checks complete</span>
      {tasks.map((task, i) => (
        <label key={task}>
          <input
            type="checkbox"
            checked={checks[i]}
            onChange={() =>
              edit({ checks: checks.map((v, j) => (i === j ? !v : v)) })
            }
          />
          <span className="paper">{checks[i] ? '[x] ' : '[ ] '}</span>
          {t('registrationGuide.' + path + '.task' + i, task)}
        </label>
      ))}
      <h4>My timeline · unverified personal entries</h4>
      <form onSubmit={add}>
        <label>
          Follow-up date
          <input name="day" type="date" required />
        </label>
        <label>
          Follow-up action
          <select name="action">
            {actions.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <button className="btn">Add event</button>
      </form>
      <ol>
        {entries.map(({ date, action }, i) => (
          <li key={date + action}>
            {date} · {action}{' '}
            <button
              className="btn"
              onClick={() =>
                edit({ entries: entries.filter((_, j) => i !== j) })
              }
            >
              Remove event {i + 1}
            </button>
          </li>
        ))}
      </ol>
      <div className="registration-controls">
        <p>
          Save only on a private device. This browser keeps your dates, checks
          and actions until cleared. Print includes your timeline.
        </p>
        <button className="btn" onClick={() => store('save')}>
          Save on device
        </button>
        <button className="btn" onClick={() => store('resume')}>
          Resume draft
        </button>
        <button className="btn" onClick={() => store('clear')}>
          Clear draft
        </button>
        <button className="btn" onClick={print}>
          Print guide
        </button>
        <p role="status">{message}</p>
      </div>
    </>
  );
}
function focusHeading(node) {
  node?.focus();
}

function Directory({ records, t, userId }) {
  const [path, setPath] = useState('search');
  const [kind, setKind] = useState('birth');
  return (
    <>
      <h3>1. Choose the event and registration question</h3>
      <p>
        Start with a register search if you only lost a certificate. Use the
        Kerala options only for Kerala records. Other states need local
        confirmation. This private worksheet does not file a request or check
        official status. Save before switching.
      </p>
      <label className="registration-controls">
        Jurisdiction and question
        <select
          ref={focusHeading}
          value={path}
          onChange={(e) => setPath(e.target.value)}
        >
          {Object.entries(paths).map(([id, item]) => (
            <option key={id} value={id}>
              {item.title}
            </option>
          ))}
        </select>
      </label>
      <label className="registration-controls">
        Event for this worksheet
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="birth">Birth</option>
          <option value="death">Death</option>
        </select>
      </label>
      <Planner
        kind={kind}
        userId={userId}
        key={JSON.stringify([userId, path, kind])}
        path={path}
        records={selectRecords(records, path)}
        t={t}
      />
    </>
  );
}
export default function RegistrationGuide({
  load = loadSources,
  offline = false,
}) {
  const auth = useOptionalAuth();
  const userId = auth?.user?.id || auth?.user?.uid || null;
  const t = useContext(LanguageContext)?.t || ((_, label) => label);
  const [records, set] = useState(null),
    [pending, busy] = useState(false);
  async function open() {
    busy(true);
    try {
      set(review(await load()));
    } catch {
      set(false);
    } finally {
      busy(false);
    }
  }
  return (
    <section
      lang="en"
      id="registration-guide"
      className="card registration-guide"
      aria-labelledby="registration-title"
    >
      <h2 id="registration-title">
        {t(
          'registrationGuide.title',
          'Birth and death registration · delayed entry and correction',
        )}
      </h2>
      {offline && (
        <p role="status">
          Offline. Use loaded references and reconnect to check updates.
        </p>
      )}
      {records?.length ? (
        <Directory userId={userId} records={records} t={t} />
      ) : (
        <>
          <button className="btn" disabled={pending} onClick={open}>
            {records === null ? 'Open registration guide' : 'Retry guide'}
          </button>
          <p role="status">
            {pending
              ? 'Loading references…'
              : records === false
                ? 'Source list unavailable or invalid. Reconnect and retry.'
                : records
                  ? 'No references indexed. Check with the local office.'
                  : ''}
          </p>
        </>
      )}
    </section>
  );
}
