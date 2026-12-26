import { useState } from 'react';
import { agencies, categories, rules, checklist, sourceStatus } from './rules';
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
      <p><span className="bp-pill">{rule.category}</span> · {renewal ? 'Renewal' : 'New application'}</p>
      <p>{rule.area}</p>
      <p className="bp-alert" role="note">
        {sourceStatus(rule)} · Last checked {rule.checked}. Confirm current terms with the issuer
        before applying.
      </p>
      <dl>
        {Object.entries({
          'Applicant group': rule.group,
          'Listed fee': rule.fee,
          Validity: rule.validity,
          'New application': rule.channel,
          Renewal: rule.renewal,
          'Issuing agency': rule.sourceAuthority,
          'Notice publication date': rule.published,
          'Effective date': rule.effective,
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
        <p>No earlier notice changes are recorded for this listing.</p>
      )}
      <a href={rule.url} target="_blank" rel="noreferrer">
        Official rules and fee reference · {rule.name}
        <span className="bp-visually-hidden"> (opens official source)</span>
      </a>
      <p className="pass-url">{rule.url}</p>
      {rule.additionalSources?.length ? (
        <ul className="bp-source-links" aria-label={`Additional official sources for ${rule.name}`}>
          {rule.additionalSources.map((source) => (
            <li key={source.url}>
              <a href={source.url} target="_blank" rel="noreferrer">
                {source.label}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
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
      <a className="pass-report" href={report.href} target="_blank" rel="noreferrer">
        Report a broken link or conflicting notice for {rule.name} (public GitHub issue)
      </a>
    </article>
  );
}

export default function Comparison() {
  const [category, setCategory] = useState(categories[0]);
  const [renewal, setRenewal] = useState(false);
  const [changed, setChanged] = useState(false);
  const [agencyId, setAgencyId] = useState('all');
  const visibleRules = rules.filter(
    (rule) => rule.category === category && (agencyId === 'all' || rule.agencyId === agencyId),
  );
  const selectedAgency = agencies.find((agency) => agency.id === agencyId);
  return (
    <section className="pass-rules" aria-labelledby="pass-comparison-title">
      <div className="bp-card">
        <h2 id="pass-comparison-title">Compare agency rules and build a checklist</h2>
        <p>
          Select a pass group, operator and application stage. Similar pass names do not mean the
          same eligibility, routes, fees or renewal process. Changing a selection clears that
          listing’s checklist ticks. These are source-linked examples, not an eligibility decision.
        </p>
        <div className="bp-fields">
          <label className="bp-field">
            Pass group
            <select aria-label="Pass group" value={category} onChange={(e) => setCategory(e.target.value)}>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="bp-field">
            Transport agency / service area
            <select
              aria-label="Transport agency or service area"
              value={agencyId}
              onChange={(e) => setAgencyId(e.target.value)}
            >
              <option value="all">Compare all listed agencies</option>
              {agencies.map((agency) => (
                <option key={agency.id} value={agency.id}>
                  {agency.label} · {agency.area}
                </option>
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
              aria-label="My route, residence or agency boundary has changed or is uncertain"
              checked={changed}
              onChange={(e) => setChanged(e.target.checked)}
            />{' '}
            My route, residence or agency boundary has changed or is uncertain
          </label>
        </p>
        <p className="bp-selection-summary" role="status">
          {category} · {renewal ? 'Renewal' : 'New application'} ·{' '}
          {selectedAgency ? selectedAgency.label + ' · ' : 'All listed agencies · '}
          {changed
            ? 'Coverage uncertain. Recheck with both operators.'
            : 'Check coverage for your stops.'}
        </p>
        <button className="bp-button" type="button" onClick={() => window.print()}>
          Print checklists
        </button>
        <p className="pass-report">
          Use only public source links when reporting errors. Never share identity numbers or
          document images.
        </p>
      </div>
      {visibleRules.length ? (
        <div className="bp-grid" aria-live="polite">
          {visibleRules.map((rule) => (
            <Pass
              key={[rule.agency, category, renewal, changed].join('-')}
              rule={rule}
              renewal={renewal}
              changed={changed}
            />
          ))}
        </div>
      ) : (
        <p className="bp-card" role="status">
          No source-backed {category.toLowerCase()} pass listing is available for this selected
          agency. Check the agency’s official pass page or report a missing or contradictory notice.
        </p>
      )}
    </section>
  );
}
