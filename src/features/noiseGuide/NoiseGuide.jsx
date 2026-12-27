import { safeHttpUrl } from '../../utils/safeContent';
import { useState, useEffect, useContext } from 'react';
import { LanguageContext } from '../../context/LanguageContext';
import { actions, compare, restore, review, tasks, timeline } from './model';
import './guide.css';

const loadSources = async () => (await import('./sources')).default;
const blank = () => ({
  date: '',
  clock: '',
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
          {v.flags.every((f) => f === 'incomplete') ? (
            <>
              <p>{v.summary}</p>
              {v.windows.length > 0 && (
                <ul>
                  {v.windows.map((w) => (
                    <li key={w.from + w.label}>
                      {w.label} · {w.from}
                      {w.to !== w.from && ' through ' + w.to} · {w.start}–
                      {w.end} IST
                    </li>
                  ))}
                </ul>
              )}
            </>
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
function Planner({ records, t }) {
  const notice = records.find((r) => r.scope === 'goa');
  const key =
    'noise-guide:v1:' +
    records.map((r) => r.id + '-' + r.latest.version).join(':');
  const [draft, set] = useState(blank),
    [message, say] = useState('');
  const { date, clock, checks, entries } = draft;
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
        entries: timeline([
          ...entries,
          { date: data.get('day'), action: data.get('action') },
        ]),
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
        localStorage.setItem(
          'noise-guide:v1',
          JSON.stringify({ ...draft, key }),
        );
        say('Draft saved on this device.');
      }
      if (action === 'resume') {
        const raw = localStorage.getItem('noise-guide:v1');
        if (!raw) return say('No draft for these source versions.');
        set(restore(raw, key));
        say('Personal draft restored.');
      }
      if (action === 'clear') {
        localStorage.removeItem('noise-guide:v1');
        set(blank());
        say('This draft cleared.');
      }
    } catch {
      say('Storage unavailable or draft invalid. Use print instead.');
    }
  }
  function print() {
    document.body.classList.add('print-noise');
    try {
      window.print();
    } finally {
      document.body.classList.remove('print-noise');
    }
  }
  return (
    <>
      <h3 tabIndex={-1} ref={focusHeading}>
        1. Find the local order and complaint route
      </h3>
      <p>
        Goa only. Follow the official links for updates. This independent guide
        cannot confirm permission, determine a violation or submit complaints.
      </p>
      <Sources records={records} />
      {['goa', 'service', 'complaint'].some(
        (s) => !records.some((r) => r.scope === s),
      ) && (
        <p role="alert">
          Some references are missing. Confirm details with the local authority.
        </p>
      )}
      <h3>2. Compare a time with the state notice</h3>
      <p>
        Use Indian Standard Time (IST). The start is included. 24:00 means
        midnight at the end of the day and is excluded.
      </p>
      <div className="noise-controls">
        <label>
          Event date
          <input
            type="date"
            value={date}
            onChange={(e) => edit({ date: e.target.value })}
          />
        </label>
        <label>
          Local time (IST)
          <input
            type="time"
            value={clock}
            onChange={(e) => edit({ clock: e.target.value })}
          />
        </label>
      </div>
      <p role="status">
        Your entry · {date} {clock} · {compare(notice, date, clock)}
      </p>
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
          {t('noiseGuide.task' + i, task)}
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
      <div className="noise-controls">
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
export default function NoiseGuide({ load = loadSources }) {
  const t = useContext(LanguageContext)?.t || ((_, label) => label);
  const [records, set] = useState(null),
    [pending, busy] = useState(false),
    [offline, mark] = useState(false);
  useEffect(() => {
    const sync = () => mark(!navigator.onLine);
    sync();
    window.addEventListener('offline', sync);
    window.addEventListener('online', sync);
    return () => {
      window.removeEventListener('offline', sync);
      window.removeEventListener('online', sync);
    };
  }, []);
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
    <section className="card noise-guide" aria-labelledby="noise-title">
      <h2 id="noise-title">
        {t('noiseGuide.title', 'Local noise permissions and time windows')}
      </h2>
      {offline && (
        <p role="status">
          Offline. Use loaded references and reconnect to check updates.
        </p>
      )}
      {records?.length ? (
        <Planner records={records} t={t} />
      ) : (
        <>
          <button className="btn" disabled={pending} onClick={open}>
            {records === null ? 'Open Goa notice guide' : 'Retry guide'}
          </button>
          <p role="status">
            {pending
              ? 'Loading notices…'
              : records === false
                ? 'Source list unavailable or invalid. Reconnect and retry.'
                : records
                  ? 'No notices indexed. Check with the local office.'
                  : ''}
          </p>
        </>
      )}
    </section>
  );
}
