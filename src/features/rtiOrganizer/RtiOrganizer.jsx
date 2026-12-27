import { useOptionalAuth } from '../../context/AuthContext';
import { safeHttpUrl } from '../../utils/safeContent';
import { useState, useContext, useEffect } from 'react';
import { LanguageContext } from '../../context/LanguageContext';
import {
  estimate,
  paths,
  selectRecords,
  restore,
  review,
  timeline,
} from './model';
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
              <>
                {v.title} · {v.url}
              </>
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

function Planner({ records, t, path, userId }) {
  const { tasks, title, scopes, actions } = paths[path];
  const storageKey = 'rti-organizer:v1:' + JSON.stringify([userId, path]);
  const key =
    storageKey +
    ':' +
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
    document.body.classList.add('print-rti-organizer');
    try {
      window.print();
    } finally {
      document.body.classList.remove('print-rti-organizer');
    }
  }
  return (
    <>
      <h3>2. {title}</h3>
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
        For a first appeal, check the senior appellate officer listed by the
        same public authority. Compare each unanswered point with the reply.
        Confirm dates, holidays and any late filing options directly. This tool
        files nothing.
      </aside>
      <h3>3. Prepare your own record</h3>
      <p>
        First three checks required for this guide only. Keep evidence private.
        Never enter case identifiers, party names or private evidence.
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
          {t('rtiOrganizer.' + path + '.task' + i, task)}
        </label>
      ))}
      <h4>My timeline · unverified personal entries</h4>
      <p>
        For a transfer, record both the notice and the new office’s
        acknowledgement. Compare which questions went where. Record any extra
        fee dispatch and payment separately. Add special events first to avoid
        ordinary reminders.
      </p>
      <form onSubmit={add}>
        <label>
          Event date
          <input name="day" type="date" required />
        </label>
        <label>
          Event type
          <select name="action">
            {actions.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <button className="btn">Add event</button>
      </form>
      <p role="status">{estimate(entries, records, path)}</p>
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
      <div className="rti-organizer-controls">
        <p>
          Save only on a private device. The selected path and checklist are
          saved and printed. This browser keeps your dates, checks and actions
          until cleared. Print includes your timeline.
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
  const [path, setPath] = useState('central');

  return (
    <>
      <h3>1. Choose the authority handling your request</h3>
      <p>
        Independent preparation aid. Save before changing paths. This separate
        worksheet uses receipt dates. The case manager below may estimate from
        filing instead.
      </p>
      <label className="rti-organizer-controls">
        Request jurisdiction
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
      <Planner
        userId={userId}
        key={JSON.stringify([userId, path])}
        path={path}
        records={selectRecords(records, path)}
        t={t}
      />
    </>
  );
}
export default function RtiOrganizer({ load = loadSources }) {
  const [offline, change] = useState(globalThis.navigator?.onLine === false);
  useEffect(() => {
    const update = () => change(!navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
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
      id="rti-organizer-guide"
      className="card rti-organizer-guide"
      aria-labelledby="rti-organizer-title"
    >
      <h2 id="rti-organizer-title">
        {t(
          'rtiOrganizer.title',
          'RTI fee, transfer and first appeal deadline organizer',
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
            {records === null ? 'Open RTI organizer' : 'Retry guide'}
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
