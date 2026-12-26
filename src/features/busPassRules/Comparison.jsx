import { useState } from 'react';
import { categories, rules, checklist, sourceStatus } from './rules';
import './comparison.css';

function Pass({ rule, renewal, changed }) {
  const [done, setDone] = useState([]);
  const tasks = checklist(rule, renewal, changed);
  const report = new URL('https://github.com/GoldRay19/Civic-Help-Setu/issues/new');
  report.searchParams.set('title', 'Bus pass source review · ' + rule.agency + ' · ' + rule.name);
  report.searchParams.set(
    'body',
    rule.url +
      '\nBroken link or contradictory public notice (public URLs only, no personal details): ',
  );
  return (
    <article className="bp-card">
      <h2>{rule.name}</h2>
      <strong>{rule.agency}</strong>
      <p>{rule.area}</p>
      <p className="bp-alert">{sourceStatus(rule)} · Confirm current terms before applying.</p>
      <dl>
        {Object.entries({
          'Applicant group': rule.group,
          'Listed fee': rule.fee,
          Validity: rule.validity,
          'New application': rule.channel,
          Renewal: rule.renewal,
          'Effective date': rule.effective,
          'Last source check': rule.checked,
        }).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value || 'Unavailable · verify with issuer'}</dd>
          </div>
        ))}
      </dl>
      {rule.caution && <p>{rule.caution}</p>}
      <h3>Notice history</h3>
      {rule.changes.length ? (
        rule.changes.map((c) => (
          <p key={c.date}>
            {c.date} · {c.note}
          </p>
        ))
      ) : (
        <p>No dated changes verified.</p>
      )}
      <a href={rule.url}>Official rules and fee reference · {rule.name}</a>
      <p className="pass-url">{rule.url}</p>
      <h3>{renewal ? 'Renewal' : 'New application'} checklist</h3>
      <p role="status">
        {done.length} of {tasks.length} checked · {rule.name}
      </p>
      <ul>
        {tasks.map((task) => (
          <li key={task}>
            <label>
              <input
                type="checkbox"
                checked={done.includes(task)}
                onChange={() =>
                  setDone((prev) =>
                    prev.includes(task) ? prev.filter((t) => t !== task) : [...prev, task],
                  )
                }
              />
              {task}
            </label>
          </li>
        ))}
      </ul>
      <a className="pass-report" href={report.href}>
        Report a broken link or conflicting notice for {rule.name} (public GitHub issue)
      </a>
    </article>
  );
}

export default function Comparison() {
  const [category, setCategory] = useState(categories[0]);
  const [renewal, setRenewal] = useState(false);
  const [changed, setChanged] = useState(false);
  return (
    <section className="pass-rules" aria-label="Compare agency rules">
      <div className="bp-card">
        <h2>Compare Delhi and Chennai passes</h2>
        <p>
          Similar names can cover different routes and groups. These are manually checked examples.
          Review dates expire after 90 days. Changing criteria clears checklist ticks.
        </p>
        <div className="bp-fields">
          <label className="bp-field">
            Compare category
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="bp-field">
            Application type
            <select
              value={renewal ? 'renew' : 'new'}
              onChange={(e) => setRenewal(e.target.value === 'renew')}
            >
              <option value="new">New application</option>
              <option value="renew">Renewal</option>
            </select>
          </label>
        </div>
        <p>
          <label>
            <input
              type="checkbox"
              checked={changed}
              onChange={(e) => setChanged(e.target.checked)}
            />{' '}
            My route, residence or agency boundary has changed or is uncertain
          </label>
        </p>
        <p role="status">
          {category} · {renewal ? 'Renewal' : 'New application'} ·{' '}
          {changed
            ? 'Coverage uncertain. Recheck with both operators.'
            : 'Check coverage for your stops.'}
        </p>
        <button className="bp-button" onClick={() => window.print()}>
          Print checklists
        </button>
        <p className="pass-report">
          Use only public source links when reporting errors. Never share identity numbers or
          document images.
        </p>
      </div>
      <div className="bp-grid">
        {rules
          .filter((r) => r.category === category)
          .map((rule) => (
            <Pass
              key={[rule.agency, category, renewal, changed].join('-')}
              rule={rule}
              renewal={renewal}
              changed={changed}
            />
          ))}
      </div>
    </section>
  );
}
