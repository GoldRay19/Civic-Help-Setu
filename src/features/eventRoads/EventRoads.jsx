import { useState, useContext } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { LanguageContext } from '../../context/LanguageContext';
import {
  append,
  authorities,
  buildIndex,
  emergencySource,
  events,
  filterEvents,
  restore,
  tasks,
} from './model';
import './roads.css';

const loadOrders = async () => (await import('./sources')).default;
const empty = () => ({ checks: tasks.map(() => false), history: [] });
const fallback = (_, label) => label;

function RoadMap({ notice: v }) {
  const description =
    v.from +
    ' to ' +
    v.to +
    ' closed. ' +
    v.direction +
    ' via ' +
    v.via.join(', ') +
    '.';
  return (
    <figure>
      <figcaption>
        <strong>{v.road} · schematic map</strong> · One direction only. No scale
        or live navigation.
      </figcaption>
      <svg viewBox="0 0 320 168" role="img" aria-label={description}>
        <path
          d="M30 44 H290"
          stroke="#9d3028"
          strokeWidth="6"
          strokeDasharray="12 5"
        />
        <path d="M30 128 H290" stroke="#125c62" strokeWidth="6" fill="none" />
        <path d="M151 35l18 18m0-18l-18 18" stroke="#9d3028" strokeWidth="6" />
        <text x="160" y="20" textAnchor="middle" fill="#85261c">
          Closed section
        </text>
        <text x="160" y="98" textAnchor="middle" fill="#10484f">
          Diversion →
        </text>
        {['A', 'B', ...v.via.map((_, i) => i + 1)].map((label, i) => (
          <g
            key={i}
            transform={
              'translate(' +
              (i === 0
                ? 30
                : i === 1
                  ? 290
                  : 30 + (260 * (i - 2)) / Math.max(1, v.via.length - 1)) +
              ' ' +
              (i < 2 ? 44 : 128) +
              ')'
            }
          >
            <circle r="15" fill={i === 1 ? '#9d3028' : '#125c62'} />
            <text textAnchor="middle" y="5" fill="white" fontSize="15">
              {label}
            </text>
          </g>
        ))}
      </svg>
      <p>
        <strong>A</strong> {v.from} · <strong>B</strong> {v.to}
      </p>
      <p>
        {v.direction} ·{' '}
        {v.via.map((stop, i) => i + 1 + '. ' + stop).join(' → ')}
      </p>
    </figure>
  );
}
function Record({ row }) {
  return (
    <>
      <h3>{row.title}</h3>
      <p>
        {row.authority.name} · {row.authority.jurisdiction}
      </p>
      {[...row.versions].reverse().map((v) => (
        <article key={v.version}>
          <h4>
            Version {v.version} · {v.flags.join(' · ') || 'Source checked'}
          </h4>
          <p>
            Published {v.published || 'date unknown'} · Effective{' '}
            {v.effective || 'unknown'} to {v.lastDay || 'unknown'} · Start{' '}
            {v.start || 'unknown'} IST
          </p>
          <p>{v.endCondition}</p>
          {v.showMap ? (
            <>
              <RoadMap notice={v} />
              <p>{v.restriction}</p>
              <p>
                <strong>Emergency access in this notice</strong> · {v.emergency}
              </p>
            </>
          ) : (
            <p>
              Route withheld. Check the latest authority instructions before
              travelling.
            </p>
          )}
          <p>
            {v.status === 'unavailable' ? (
              'Document unavailable. Contact the issuer.'
            ) : (
              <a href={v.url}>
                Goa Department of Information and Publicity · original notice v
                {v.version}
              </a>
            )}
          </p>
          <p>
            Source status · {v.status} · Last checked {v.checked}
          </p>
          <p>
            Reviewer note ({v.reviewer}) · {v.note}
          </p>
        </article>
      ))}
    </>
  );
}
function Timeline({ history, remove }) {
  return (
    <>
      <h3>My follow-up · unverified</h3>
      {history.length ? (
        <ol>
          {history.map(({ date, event }, i) => (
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
      ) : (
        <p>No personal events recorded.</p>
      )}
    </>
  );
}
function Help() {
  const [now] = useState(Date.now);
  return (
    <aside>
      Check updates with{' '}
      <a href={emergencySource.url}>
        Goa Police · Police Control Room 112 for emergencies
      </a>
      . This independent archive cannot dispatch help or confirm access. Source
      checked {emergencySource.checked} · Publication and effective dates
      unknown.{' '}
      {now - Date.parse(emergencySource.checked) >= 90 * 86400000
        ? 'Directory check stale. Verify the source.'
        : ''}
    </aside>
  );
}
function Worksheet({ row, t }) {
  const key = 'chs:event-roads:' + row.id;
  const [draft, set] = useState(empty),
    [message, say] = useState(''),
    [printing, print] = useState(false);
  const { checks, history } = draft;
  function store(action) {
    try {
      if (action === 'save') {
        localStorage.setItem(
          key,
          JSON.stringify({
            ...draft,
            schema: 1,
            id: row.id,
            version: row.latest.version,
          }),
        );
        say('Saved on this device.');
      } else if (action === 'resume') {
        const raw = localStorage.getItem(key);
        if (!raw) return say('No saved draft for this event.');
        set(restore(raw, row));
        say('Draft restored. Check for newer notices.');
      } else {
        localStorage.removeItem(key);
        set(empty());
        say('Event worksheet and saved copy cleared.');
      }
    } catch {
      say(
        'Storage unavailable or draft incompatible. Check the version or print instead.',
      );
    }
  }
  function add(e) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    try {
      set({
        ...draft,
        history: append(history, fields.get('date'), fields.get('event')),
      });
      e.currentTarget.reset();
      say('Personal event added.');
    } catch {
      say('Use a unique event and a date through today. Limit 30 entries.');
    }
  }
  function printNow() {
    flushSync(() => print(true));
    document.body.classList.add('printing-road-notice');
    try {
      window.print();
    } finally {
      document.body.classList.remove('printing-road-notice');
      print(false);
    }
  }
  const done = checks.slice(0, 3).filter(Boolean).length;
  return (
    <>
      <Record row={row} />
      <h3>2. Verify the notice</h3>
      <p>
        First three checks required for this worksheet only. No official filing
        or evidence upload.
      </p>
      <progress value={done} max={3} aria-label="Verification progress" />{' '}
      <span role="status">{done} of 3 checks complete</span>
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
          {t('eventRoads.task' + i, task)}
        </label>
      ))}
      <h3>3. Record your follow-up</h3>
      <form onSubmit={add}>
        <label>
          Contact or review date
          <input type="date" required name="date" />
        </label>
        <label>
          Personal event
          <select name="event">
            {events.map((e) => (
              <option key={e}>{e}</option>
            ))}
          </select>
        </label>
        <button className="btn">Add event</button>
      </form>
      <Timeline
        history={history}
        remove={(i) => {
          set({ ...draft, history: history.filter((_, j) => j !== i) });
          say('Removed. Save again to update your device copy.');
        }}
      />
      <p>
        Save before changing notices. Saving keeps checks and dated events in
        this browser until cleared. Use a private device.
      </p>
      <button className="btn" onClick={() => store('save')}>
        Save on device
      </button>
      <button className="btn" onClick={() => store('resume')}>
        Resume draft
      </button>
      <button className="btn" onClick={() => store('clear')}>
        Clear event and saved copy
      </button>
      <button className="btn" onClick={printNow}>
        Print event summary
      </button>
      <p role="status">{message}</p>
      {printing &&
        createPortal(
          <div className="road-print">
            <h1>Road notice archive · no live traffic information</h1>
            <Help />
            <Record row={row} />
            {tasks.map((task, i) => (
              <p key={task}>
                {checks[i] ? '[x]' : '[ ]'} {task}
              </p>
            ))}
            <Timeline history={history} />
          </div>,
          document.body,
        )}
    </>
  );
}
export default function EventRoads({ offline, load = loadOrders }) {
  const t = useContext(LanguageContext)?.t || fallback;
  const [rows, set] = useState(null),
    [pending, busy] = useState(false),
    [scope, choose] = useState(''),
    [date, filter] = useState(''),
    [id, select] = useState('');
  async function open() {
    busy(true);
    try {
      set(buildIndex(await load()));
    } catch {
      set(false);
    } finally {
      busy(false);
    }
  }
  const list = filterEvents(rows || [], scope, date);
  const row = list.find((r) => r.id === id) ?? list[0];
  return (
    <section className="card event-roads" aria-labelledby="road-title">
      <h2 id="road-title">
        {t('eventRoads.title', 'Event road closures and emergency access')}
      </h2>
      <p>
        Selected historical Goa notices. A diversion is an alternate road
        described by the authority. No current restrictions or emergency
        shortcuts are inferred.
      </p>
      <Help />
      {offline && (
        <p role="status">
          Offline. Loaded summaries remain readable. Reconnect for official
          updates.
        </p>
      )}
      {!rows?.length ? (
        <>
          <button className="btn" disabled={pending} onClick={open}>
            {rows === null
              ? t('eventRoads.open', 'Open road notice map')
              : 'Retry road notices'}
          </button>
          <p role="status">
            {pending
              ? 'Loading notices…'
              : rows === false
                ? 'Notice index unavailable or invalid. Reconnect and retry.'
                : rows
                  ? 'No road notices indexed. Check with Goa Police.'
                  : ''}
          </p>
        </>
      ) : (
        <>
          <h3>1. Find an event</h3>
          <label>
            Issuing jurisdiction
            <select
              autoFocus
              value={scope}
              onChange={(e) => {
                choose(e.target.value);
                select('');
              }}
            >
              <option value="">All jurisdictions</option>
              {Object.entries(authorities).map(([key, a]) => (
                <option value={key} key={key}>
                  {a.jurisdiction}
                </option>
              ))}
            </select>
          </label>
          <label>
            Event day (IST)
            <input
              type="date"
              value={date}
              onChange={(e) => {
                filter(e.target.value);
                select('');
              }}
            />
          </label>
          <button
            className="btn"
            onClick={() => {
              choose('');
              filter('');
              select('');
            }}
          >
            Reset filters
          </button>
          <p role="status">
            {list.length
              ? list.length + ' matching notices'
              : 'No matching notices. Reset filters or check official updates.'}
          </p>
          {list.map((r) => (
            <button
              className="btn"
              key={r.id}
              aria-pressed={row.id === r.id}
              onClick={() => select(r.id)}
            >
              {r.title}
            </button>
          ))}
          {row && <Worksheet key={row.id} row={row} t={t} />}
        </>
      )}
    </section>
  );
}
