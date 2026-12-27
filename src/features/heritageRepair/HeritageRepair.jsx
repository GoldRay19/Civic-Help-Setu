import { useContext, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { LanguageContext } from '../../context/LanguageContext';
import {
  buildIndex,
  scopes,
  events,
  addEvent,
  readDraft,
  tasks,
} from './model';
import './heritage.css';

const loadSources = async () => (await import('./sources')).default;
const key = 'chs:heritage-repair:v1';
const blank = () => ({ checks: tasks.map(() => false), history: [] });
const fallback = (_, label) => label;
function Records({ rows }) {
  return rows.map((row) => (
    <article key={row.id}>
      <h4>{row.title}</h4>
      <p>
        {row.jurisdiction} · {row.authority}
      </p>
      <ol>
        {row.versions.map((v) => (
          <li key={v.version}>
            <strong>
              Version {v.version} · {v.status} ·{' '}
              {v.flags.length
                ? 'Review needed · ' + v.flags.join(' · ')
                : 'Source checked'}
            </strong>
            <p>
              Published {v.published || 'date unknown'} · Effective{' '}
              {v.effective || 'date unknown'} · Last checked {v.checked}
            </p>
            <p>Source summary · {v.summary}</p>
            <p>
              Reviewer note ({v.reviewer}) · {v.note}
            </p>
            {v.status === 'unavailable' ? (
              <p>Source unavailable. Ask the issuer for a replacement copy.</p>
            ) : (
              <a href={v.url}>
                Open official record · {row.title} v{v.version}
              </a>
            )}
          </li>
        ))}
      </ol>
    </article>
  ));
}
function History({ rows, remove }) {
  return (
    <>
      <h3>My chronology · unverified</h3>
      {!rows.length ? (
        <p>No events recorded.</p>
      ) : (
        <ol>
          {rows.map(({ date, event }, i) => (
            <li key={date + event}>
              {date} · {event}{' '}
              {remove && (
                <button className="btn" onClick={() => remove(i)}>
                  Remove event {i + 1}
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
function Worksheet({ rows, t }) {
  const [draft, set] = useState(blank);
  const [message, say] = useState('');
  const [printing, print] = useState(false);
  const { checks, history } = draft;
  function storage(action) {
    try {
      if (action === 'save') {
        localStorage.setItem(key, JSON.stringify({ ...draft, version: 1 }));
        say('Checklist and dates saved on this device.');
      }
      if (action === 'resume') {
        const raw = localStorage.getItem(key);
        if (!raw) return say('No saved draft found.');
        set(readDraft(raw));
        say('Draft restored. Recheck the current sources.');
      }
      if (action === 'clear') {
        localStorage.removeItem(key);
        set(blank());
        say('Draft and device copy cleared.');
      }
    } catch {
      say(
        'Device storage unavailable or draft invalid. Continue here or print.',
      );
    }
  }
  function add(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    try {
      set({
        ...draft,
        history: addEvent(history, data.get('date'), data.get('event')),
      });
      say('Personal event recorded.');
      e.currentTarget.reset();
    } catch {
      say(
        'Use a valid date through today and a unique event. Limit 40 entries.',
      );
    }
  }
  const done = checks.slice(0, 3).filter(Boolean).length;
  return (
    <>
      <h3>2. Prepare for the authority</h3>
      <p>
        These first three checks are for your own preparation. Official
        attachments depend on the proposal. Check the relevant annexure before
        filing.
      </p>
      <p role="status">{done} of 3 preparation checks complete</p>
      <progress aria-label="Preparation checks" max={3} value={done} />
      {tasks.map((task, i) => (
        <label key={task}>
          <input
            type="checkbox"
            checked={checks[i]}
            onChange={() =>
              set({
                ...draft,
                checks: checks.map((v, j) => (i === j ? !v : v)),
              })
            }
          />{' '}
          {t('heritage.check' + i, task)}
        </label>
      ))}
      <h3>3. Follow up</h3>
      <p>
        For consultation, verify that a fresh invitation is open and use its
        stated channel. For a repair concern in the council area, use the NDMC
        complaint service. For a listing error, ask the issuing office for a
        correction and keep the reply.
      </p>
      <form onSubmit={add}>
        <label>
          Event date
          <input name="date" type="date" required />
        </label>
        <label>
          My event
          <select name="event">
            {events.map((e) => (
              <option key={e}>{e}</option>
            ))}
          </select>
        </label>
        <button className="btn">Add event</button>
      </form>
      <History
        rows={history}
        remove={(i) => {
          set({ ...draft, history: history.filter((_, j) => j !== i) });
          say('Event removed. Save again to update any device copy.');
        }}
      />
      <p>
        Save only on a private device. Checklist choices and event dates stay in
        this browser until cleared. No document uploads. Printing includes all
        listed sources.
      </p>
      {['save', 'resume', 'clear'].map((action, i) => (
        <button key={action} className="btn" onClick={() => storage(action)}>
          {
            [
              'Save on device',
              'Resume draft',
              'Clear worksheet and saved copy',
            ][i]
          }
        </button>
      ))}
      <button
        className="btn"
        onClick={() => {
          flushSync(() => print(true));
          document.body.classList.add('printing-heritage');
          try {
            window.print();
          } finally {
            document.body.classList.remove('printing-heritage');
            print(false);
          }
        }}
      >
        Print preparation summary
      </button>
      <p role="status">{message}</p>
      {printing && (
        <PrintSheet>
          <h1>Heritage repair preparation · independent guidance</h1>
          <p>
            Personal checklist only. Verify the latest notice before acting.
            Keep this copy private.
          </p>
          <ul>
            {tasks.map((task, i) => (
              <li key={task}>
                {checks[i] ? '[x]' : '[ ]'} {task}
              </li>
            ))}
          </ul>
          <History rows={history} />
          <h3>Source history</h3>
          <Records rows={rows} />
        </PrintSheet>
      )}
    </>
  );
}
function PrintSheet({ children }) {
  return createPortal(
    <div className="heritage-print">{children}</div>,
    document.body,
  );
}
export default function HeritageRepair({ offline, load = loadSources }) {
  const t = useContext(LanguageContext)?.t || fallback;
  const [phase, set] = useState('idle'),
    [rows, save] = useState([]),
    [scope, filter] = useState('');
  async function open() {
    set('loading');
    try {
      const data = buildIndex(await load());
      save(data);
      set(data.length ? 'ready' : 'empty');
    } catch {
      set('error');
    }
  }
  const list = rows.filter((r) => !scope || r.scope === scope);
  return (
    <section className="card heritage-repair" aria-labelledby="heritage-title">
      <h2 id="heritage-title">
        {t('heritage.title', 'Heritage repair permissions and public notices')}
      </h2>
      <p>
        New Delhi Municipal Council area and separate national monument
        guidance. This independent tool cannot grant permission, file a
        complaint or confirm a live case.
      </p>
      {offline && (
        <p role="status">
          Offline. Loaded summaries remain readable. Reconnect to verify
          official documents.
        </p>
      )}
      {phase !== 'ready' ? (
        <>
          <button disabled={phase === 'loading'} className="btn" onClick={open}>
            {phase === 'idle'
              ? t('heritage.open', 'Explore heritage records')
              : 'Retry heritage records'}
          </button>
          <p role="status">
            {
              {
                loading: 'Loading sources…',
                empty:
                  'No heritage records available. Check with the local body.',
                error: 'Sources unavailable or invalid. Reconnect and retry.',
              }[phase]
            }
          </p>
        </>
      ) : (
        <>
          <h3>1. Check who handles the work</h3>
          <p>
            Check the notified list first. A precinct is a protected area that
            can include several buildings. Ask your local body whether the
            planned work needs committee review. Treat national monument
            restrictions as a separate check. Links open external sites.
          </p>
          <label>
            {t('heritage.scope', 'Authority scope')}
            <select
              autoFocus
              value={scope}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">All authorities</option>
              {Object.entries(scopes).map(([id, s]) => (
                <option key={id} value={id}>
                  {s.jurisdiction}
                </option>
              ))}
            </select>
          </label>
          <p role="status">
            {list.length
              ? list.length + ' records shown'
              : 'No results. Choose all authorities.'}
          </p>
          <Records rows={list} />
          <Worksheet rows={rows} t={t} />
        </>
      )}
    </section>
  );
}
