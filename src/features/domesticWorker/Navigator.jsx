import { useContext, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { LanguageContext } from '../../context/LanguageContext';
import { useOptionalAuth } from '../../context/AuthContext';
import {
  areas,
  records,
  topics,
  indexRecords,
  reasons,
  actions,
  search,
  status,
  citation,
} from './catalog';
import Plan from './Plan';
import './navigator.css';

const url = '/api/domestic-worker-support';
const rows = indexRecords(records);
function Review({ row, entry, auth, reload }) {
  const admin = auth?.user?.role === 'admin' && auth.getSessionToken;
  const [message, say] = useState('');
  async function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const action = form.get('action') || 'report';
    const headers = { 'Content-Type': 'application/json' };
    say('Sending review request…');
    try {
      if (action !== 'report') headers.Authorization = 'Bearer ' + (await auth.getSessionToken());
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          id: row.id,
          revision: entry.revision,
          action,
          reason: form.get('reason'),
        }),
      });
      if (
        !response.ok ||
        !(response.headers.get('content-type') || '').includes('application/json')
      ) {
        say(
          response.status === 429
            ? 'Too many requests. Try later.'
            : 'Review not confirmed. Refresh and try again.',
        );
        return;
      }
      say('Source review recorded. No wage complaint filed.');
      reload();
    } catch {
      say('Network unavailable. Review not confirmed.');
    }
  }
  return (
    <details>
      <summary>Report a source error{admin ? ' or review' : ''}</summary>
      <p>
        Only the resource, issue type and revision go to maintainers. No personal case details.
        Corrections are retained in the review history.
      </p>
      {!entry ? (
        <p>Review service unavailable. Check directly with the authority.</p>
      ) : (
        <>
          {entry.reason && <p>Unverified report · {entry.reason}</p>}
          {entry.state !== 'retired' && (
            <form onSubmit={submit}>
              {admin ? (
                <>
                  <label>
                    Review decision
                    <select name="action">
                      {Object.keys(actions).map((a) => (
                        <option key={a}>{a}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Reason for audit log
                    <input name="reason" required maxLength={240} />
                  </label>
                </>
              ) : (
                <label>
                  Source issue
                  <select name="reason">
                    {reasons.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </label>
              )}
              <button disabled={!admin && ['pending', 'revise'].includes(entry.state)}>
                {admin ? 'Record decision' : 'Request correction'}
              </button>
            </form>
          )}
        </>
      )}
      <span role="status">{message}</span>
    </details>
  );
}
export default function Navigator() {
  const auth = useOptionalAuth();
  return <Workspace key={auth?.user?.id || 'guest'} auth={auth} />;
}

function Workspace({ auth }) {
  const t = useContext(LanguageContext)?.t || ((_, fallback) => fallback);
  const [area, place] = useState('IN');
  const [topic, pick] = useState('');
  const [q, query] = useState('');
  const [plan, open] = useState('');
  const [reviews, set] = useState({});
  const [info, notify] = useState('Checking source reviews…');
  const [tick, refresh] = useState(0);
  const [queue, filterQueue] = useState(false);
  const reload = () => refresh((n) => n + 1);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let active = true;
    async function load() {
      try {
        const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
        if (!res.ok) throw Error();
        const data = await res.json();
        if (!active) return;
        const valid = Object.fromEntries(
          rows
            .filter(
              (r) =>
                Number.isSafeInteger(data?.[r.id]?.revision) &&
                ['approved', 'pending', 'revise', 'rejected', 'retired'].includes(data[r.id].state),
            )
            .map((r) => [r.id, data[r.id]]),
        );
        set(valid);
        notify(
          Object.keys(valid).length === rows.length
            ? 'Review status loaded.'
            : 'Partial review data. Confirm missing details with the authority.',
        );
      } catch {
        if (active) {
          set({});
          notify(
            navigator.onLine
              ? 'Review service unavailable. Saved references only.'
              : 'Offline. Saved references only.',
          );
        }
      } finally {
        clearTimeout(timer);
      }
    }
    load();
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [tick]);
  const results = search(rows, area, topic, q).filter(
    (r) => !queue || ['pending', 'revise'].includes(reviews[r.id]?.state),
  );
  const selected = rows.find((r) => r.id === plan);
  return (
    <section className="section dw-support">
      <div className="container">
        <Link to="/learn">{t('worker.back', 'All learning tools')}</Link>
        <h1>{t('worker.title', 'Domestic worker support and wage grievances')}</h1>
        <p>
          Use a safe device. If contacting an employer feels unsafe, seek confidential legal advice
          first. Choose where you worked. No application is filed here.
        </p>
        <p>
          English guidance is explanatory. Translations are unofficial. Check the original for
          requirements, fees and deadlines. These details are unverified here.
        </p>
        <p>
          A welfare-board registration, e-Shram registration and a minimum-wage notification are
          different things. A link to one does not establish coverage or eligibility for another.
          No wage amount is calculated or presented as current by this navigator.
        </p>
        <p>
          This is general information, not legal advice. Confirm which rule applies to your work
          arrangement with the relevant Labour Department or a legal-aid service.
        </p>
        <div className="dw-filters">
          <label>
            {t('worker.place', 'Place of work')}
            <select value={area} onChange={(e) => place(e.target.value)}>
              <option value="IN">Other or unsure · India</option>
              <option value="DL">Delhi</option>
              <option value="MH">Maharashtra</option>
            </select>
          </label>
          <label>
            {t('worker.topic', 'Support needed')}
            <select value={topic} onChange={(e) => pick(e.target.value)}>
              <option value="">All topics</option>
              {topics.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            {t('common.search', 'Search resources')}
            <input
              type="search"
              maxLength={100}
              value={q}
              onChange={(e) => query(e.target.value)}
            />
          </label>
        </div>
        <p>
          All words must match the title, guidance, authority, place, topic, common phrases or ID.
          National resources are included. Results follow ID order. A match does not decide
          eligibility.
        </p>
        <button
          onClick={() => {
            place('IN');
            pick('');
            query('');
            filterQueue(false);
          }}
        >
          {t('worker.reset', 'Reset filters')}
        </button>
        {auth?.user?.role === 'admin' && (
          <label>
            <input
              type="checkbox"
              checked={queue}
              onChange={(e) => filterQueue(e.target.checked)}
            />
            Review queue for this selection
          </label>
        )}
        <p role="status">
          {results.length} {results.length === 1 ? 'result' : 'results'} · {areas[area]} ·{' '}
          {topic || 'All topics'} · {info}
        </p>
        <button onClick={reload}>Refresh reviews</button>
        {area === 'IN' && (
          <p>
            No state-specific domestic-worker wage notice is indexed here for other States or UTs.
            Check the relevant State/UT Labour Department for the occupation, area, effective dates
            and any later notification. Do not apply a Delhi or Maharashtra notice to another place.
          </p>
        )}
        {!results.length && <p>No matches. Try fewer words or reset filters.</p>}
        {results.map((row) => {
          const entry = reviews[row.id];
          const state = status(row, entry?.state);
          return (
            <article key={row.id}>
              <h2>
                {row.topic} · {areas[row.area]}
              </h2>
              <strong>{row.title}</strong>
              <p>{citation(row, state)}</p>
              {row.wageDetails && (
                <section aria-label="Wage notice scope and dates">
                  <h3>Wage notice scope</h3>
                  <p>
                    Occupation: {row.wageDetails.occupationScope} Notice date:{' '}
                    {row.wageDetails.noticeDate}. Effective from:{' '}
                    {row.wageDetails.effectiveFrom || 'not stated in the indexed source'}. Effective
                    until: {row.wageDetails.effectiveUntil || 'not stated in the indexed source'}.
                  </p>
                  <p>
                    Applicability: {row.wageDetails.applicability.replace('_', ' ')}. This navigator
                    does not publish a wage figure or decide whether this notice applies to an
                    individual work arrangement.
                  </p>
                  {row.wageDetails.documentUrl && (
                    <p>
                      <a href={row.wageDetails.documentUrl} target="_blank" rel="noopener noreferrer">
                        Open the dated wage order (leaves Civic Help Setu)
                      </a>
                    </p>
                  )}
                </section>
              )}
              {entry?.state !== 'retired' && (
                <>
                  <a href={row.url} target="_blank" rel="noopener noreferrer">
                    Official source · {row.title} (leaves Civic Help Setu)
                  </a>
                  <p>Planning tip · {row.tip}</p>
                  <button id={row.id} disabled={Boolean(plan)} onClick={() => open(row.id)}>
                    Prepare plan · {row.id}
                  </button>
                </>
              )}
              <Review row={row} entry={entry} auth={auth} reload={reload} />
            </article>
          );
        })}
        {plan && (
          <Plan
            key={plan}
            row={selected}
            state={status(selected, reviews[plan]?.state)}
            close={() => {
              open('');
              requestAnimationFrame(() =>
                (
                  document.getElementById(plan) || document.querySelector('.dw-filters select')
                )?.focus(),
              );
            }}
          />
        )}
      </div>
    </section>
  );
}
