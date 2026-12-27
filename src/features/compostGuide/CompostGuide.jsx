import { useOptionalAuth } from '../../context/AuthContext';
import { safeHttpUrl } from '../../utils/safeContent';
import { useState, useContext, useEffect } from 'react';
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
      <h4>
        {r.level} · {r.jurisdiction}
      </h4>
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
            <>
              {(v.inputCategory || v.operatingStatus || v.sampled) && (
                <dl className="compost-facts">
                  {v.inputCategory && (
                    <div>
                      <dt>Documented input</dt>
                      <dd>{v.inputCategory}</dd>
                    </div>
                  )}
                  {v.operatingStatus && (
                    <div>
                      <dt>Historical operating status</dt>
                      <dd>{v.operatingStatus}</dd>
                    </div>
                  )}
                  {v.sampled && (
                    <>
                      <div>
                        <dt>Sample scope</dt>
                        <dd>
                          {r.scope === 'chTest'
                            ? 'Plant-specific sample (300 TPD Dadumajra wet waste plant)'
                            : 'Municipality-level sample only (link to Vageesa Nagar unverified)'}
                        </dd>
                      </div>
                      <div>
                        <dt>Sample reading</dt>
                        <dd>
                          <strong>
                            Sample collected {v.sampled} · pH {v.ph}
                          </strong>{' '}
                          · pH describes acidity or alkalinity. One reading
                          cannot establish safety or certify other batches.
                        </dd>
                      </div>
                    </>
                  )}
                </dl>
              )}
              <p>{v.summary}</p>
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

function Planner({ records, t, path, userId }) {
  const { tasks, title, scopes, actions } = paths[path];
  const storageKey = 'compost:v1:' + JSON.stringify([userId, path]);
  const key =
    'compost:v1:' + records.map((r) => r.id + '-' + r.latest.version).join(':');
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
    document.body.classList.add('print-compost');
    try {
      window.print();
    } finally {
      document.body.classList.remove('print-compost');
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
        <strong>Suspected contamination?</strong> Record what you observed
        privately. For rejected inputs or a product concern, ask the municipal
        operator for its current procedure and batch report. For pollution, use
        the external authority link above. This guide sends nothing.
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
          {t('compostGuide.' + path + '.task' + i, task)}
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
        <button className="btn" type="submit">
          Add event
        </button>
      </form>
      <ol>
        {entries.map(({ date, action }, i) => (
          <li key={date + action}>
            {date} · {action}{' '}
            <button
              className="btn"
              type="button"
              onClick={() =>
                edit({ entries: entries.filter((_, j) => i !== j) })
              }
            >
              Remove event {i + 1}
            </button>
          </li>
        ))}
      </ol>
      <div className="compost-controls">
        <p>
          Save only on a private device. This browser keeps your dates, checks
          and actions until cleared. Print includes your timeline.
        </p>
        <button className="btn" type="button" onClick={() => store('save')}>
          Save on device
        </button>
        <button className="btn" type="button" onClick={() => store('resume')}>
          Resume draft
        </button>
        <button className="btn" type="button" onClick={() => store('clear')}>
          Clear draft
        </button>
        <button className="btn" type="button" onClick={print}>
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
  const [path, setPath] = useState('dadumajra');
  return (
    <>
      <h3>1. Choose a facility</h3>
      <p>
        Records describe past processing. Current opening status, public
        drop-off and item-by-item acceptance are unconfirmed. Save before
        switching facilities.
      </p>
      <label className="compost-controls">
        Composting facility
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
export default function CompostGuide({ load = loadSources }) {
  const auth = useOptionalAuth();
  const userId = auth?.user?.id || auth?.user?.uid || null;
  const t = useContext(LanguageContext)?.t || ((_, label) => label);
  const [records, set] = useState(null),
    [pending, busy] = useState(false);
  const [offline, mark] = useState(false);
  useEffect(() => {
    const sync = () => mark(!navigator.onLine);
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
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
    <section
      lang="en"
      className="card compost-guide"
      aria-labelledby="compost-title"
    >
      <h2 id="compost-title">
        {t(
          'compostGuide.title',
          'Composting facilities · inputs and output quality',
        )}
      </h2>
      <p>
        Independent civic guide · not a government authority. This tool does
        not confirm live status, accept documents or submit complaints.
      </p>
      {offline && (
        <p role="status">
          Offline. Use loaded references and reconnect to check updates.
        </p>
      )}
      {records?.length ? (
        <Directory userId={userId} records={records} t={t} />
      ) : (
        <>
          <button
            className="btn"
            type="button"
            disabled={pending}
            onClick={open}
          >
            {records === null ? 'Open compost guide' : 'Retry guide'}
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
