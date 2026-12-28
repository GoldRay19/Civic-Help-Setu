import { useState } from 'react';
import { safeHttpUrl } from '../../utils/safeContent';
import { validate, health } from './model';
import './guide.css';
const loadSources = async () => (await import('./sources')).default;
function Card({ row: r }) {
  const ready = r.references.every((ref) => health(ref) === 'checked');
  return (
    <article>
      <h3>
        {r.state} · {r.name}
      </h3>
      <p>{r.department}</p>
      {ready ? (
        <>
          <dl>
            <dt>Published service period</dt>
            <dd>{r.timeline}</dd>
            <dt>Responsible officer</dt>
            <dd>{r.officer}</dd>
            <dt>First appeal</dt>
            <dd>{r.first}</dd>
            <dt>Further review</dt>
            <dd>{r.next}</dd>
          </dl>
          <h4>Prepare documents</h4>
          <p>{r.documents}</p>
          <h4>Possible remedy</h4>
          <p>{r.remedy}</p>
        </>
      ) : (
        <p role="alert">
          Guidance paused. Confirm the latest notification with the department.
        </p>
      )}
      <h4>Official references · {r.state}</h4>
      {r.references.map((ref) => (
        <div key={ref.url}>
          <p>
            {ref.title} · Last checked {ref.checked} · {health(ref)}
          </p>
          {ref.status === 'verified' ? (
            <a
              href={safeHttpUrl(ref.url)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {ref.url} (opens new tab)
            </a>
          ) : (
            <span>{ref.url}</span>
          )}
        </div>
      ))}
    </article>
  );
}
function focus(node) {
  node?.focus();
}
function Compare({ rows }) {
  const [group, setGroup] = useState('Income');
  const [state, setState] = useState('');
  const matches = rows.filter(
    (r) => r.group === group && (!state || r.state === state),
  );
  return (
    <>
      <label>
        Certificate category
        <select
          ref={focus}
          value={group}
          onChange={(e) => setGroup(e.target.value)}
        >
          <option>Income</option>
          <option>Residence</option>
        </select>
      </label>
      <label>
        State coverage
        <select value={state} onChange={(e) => setState(e.target.value)}>
          <option value="">Compare both states</option>
          <option>Maharashtra</option>
          <option>Odisha</option>
          <option value="other">Other state</option>
        </select>
      </label>
      <p role="status">
        {matches.length
          ? matches.length + ' service records for ' + group
          : 'No matching notification indexed. Ask the state department for its current schedule.'}
      </p>
      {matches.length > 0 && (
        <>
          <p>
            Match the exact certificate and department on your receipt. Similar
            names can cover different services. Confirm the district and local
            revenue office that accepted your application.
          </p>
          <div className="guarantee-grid">
            {matches.map((r) => (
              <Card row={r} key={r.state} />
            ))}
          </div>
          <h3>What if the period passes?</h3>
          <p>
            Deemed approval means a rule expressly treats silence as approval.
            This guide has no verified automatic grant for these entries. For
            example, if a certificate is still pending, check the official
            status and appeal options before treating it as issued.
          </p>
          <p>
            Keep the dated receipt, submitted document list, requests for
            missing evidence, refusal and any appeal orders privately. Confirm
            the start date, holidays, filing period and prescribed form with the
            named office promptly. A service period is separate from an appeal
            deadline.
          </p>
        </>
      )}
    </>
  );
}
export default function ServiceGuarantee({ load = loadSources }) {
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(false);
  async function open() {
    setBusy(true);
    try {
      setRows(validate(await load()));
    } catch {
      setRows(false);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      lang="en"
      className="service-guarantee mb-6 rounded-2xl border p-5"
      aria-labelledby="guarantee-title"
    >
      <h2 id="guarantee-title" className="text-xl font-bold">
        State service guarantees, timelines and appeals
      </h2>
      <p>
        Compare notified certificates in Maharashtra and Odisha. Keep
        application numbers on official portals. This guide cannot file appeals,
        verify eligibility or confirm approval.
      </p>
      {rows?.length ? (
        <Compare rows={rows} />
      ) : (
        <>
          <button type="button" disabled={busy} onClick={open}>
            {rows === null ? 'Compare service guarantees' : 'Retry sources'}
          </button>
          <p role="status">
            {busy
              ? 'Loading service schedules…'
              : rows === false
                ? 'Sources unavailable or invalid. Retry or check with the department.'
                : rows
                  ? 'No schedules listed. Retry later.'
                  : ''}
          </p>
        </>
      )}
    </section>
  );
}
