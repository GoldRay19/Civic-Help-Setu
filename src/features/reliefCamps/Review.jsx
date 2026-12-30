import { useState } from 'react';
import {
  camps,
  actions,
  supplies,
  bands,
  levels,
  endpoint,
  parse,
  zones,
  categories,
  districts,
  stages,
  services,
  transitions,
  incidentStep,
  owners,
} from './model';
function Options({ items }) {
  return Object.entries(items).map(([key, value]) => (
    <option key={key} value={key}>
      {value[0]}
    </option>
  ));
}
export default function Review({ getToken }) {
  const [reports, set] = useState([]),
    [site, select] = useState(Object.keys(camps)[0]),
    [index, update] = useState(null),
    [message, say] = useState(''),
    [busy, lock] = useState(false);
  async function submit(body) {
    lock(true);
    try {
      const token = await getToken();
      if (!token) throw Error();
      const response = await fetch(endpoint, {
        method: 'PATCH',
        credentials: 'omit',
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw Error();
      const data = await response.json();
      if (body.action === 'list') {
        const res = await fetch(endpoint, {
          cache: 'no-store',
          credentials: 'omit',
        });
        if (!res.ok) throw Error();
        update(parse((await res.json()).updates));
        set(data.items);
        say(
          'Latest versions loaded. Pending reports shown: ' + data.items.length,
        );
      } else if (data.ok) {
        if (body.action === 'reviewed' || body.action === 'advance')
          set((items) => items.filter((item) => item.id !== body.id));
        else update(null);
        say('Action recorded. Reload before publishing again.');
      } else throw Error();
    } catch {
      update(null);
      set([]);
      say('Action unconfirmed. Check access and reload before retrying.');
    } finally {
      lock(false);
    }
  }
  function publish(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    submit({
      site,
      action: form.get('action'),
      band: form.get('band'),
      stock: Object.fromEntries(
        Object.keys(supplies).map((k) => [k, form.get(k)]),
      ),
      confirmed: form.has('confirmed'),
      previous: index[site]?.version ?? 0,
    });
  }
  return (
    <details>
      <summary>District relief camp coordination</summary>
      <p role="status">{message}</p>
      <fieldset disabled={busy}>
        <legend>District verification</legend>
        <button type="button" onClick={() => submit({ action: 'list' })}>
          Load latest checks and private reports
        </button>
        {reports.map((r) => (
          <article key={r.id}>
            {camps[r.site].name} · {categories[r.category][0]} ·{' '}
            {zones[r.zone][0]} · {new Date(r.created).toISOString()}
            <p>
              Report {r.id} · {r.service && services[r.service][0]} ·{' '}
              {stages[r.history?.at(-1).stage || 'submitted'][0]}. Relay to{' '}
              <a href={districts[r.district].contact}>
                {districts[r.district].authority[0]}
              </a>{' '}
              and independently confirm conditions.
            </p>
            {r.duplicateOf && (
              <p>
                Linked to original report {r.duplicateOf}. Review the original
                for publication.
              </p>
            )}
            {r.service && !r.duplicateOf && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget);
                  submit({
                    action: 'advance',
                    id: r.id,
                    confirmed: data.has('confirmed'),
                    previous: r.history.length,
                    stage: data.get('stage'),
                  });
                }}
              >
                <p>
                  Responsible team ·{' '}
                  {owners[r.history.at(-1).owner || r.service][0]}
                </p>
                <label>
                  Public update
                  <select name="stage">
                    {transitions[r.history.at(-1).stage]
                      .filter((stage) =>
                        incidentStep(r, stage, r.history.at(-1).at),
                      )
                      .map((key) => (
                        <option key={key} value={key}>
                          {stages[key][0]}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  <input type="checkbox" name="confirmed" required /> I
                  confirmed this event with the district. Referrals and
                  escalations must be sent separately.
                </label>
                <button>Publish incident update</button>
              </form>
            )}
            {!(r.history?.length > 1) && (
              <button
                type="button"
                onClick={() => submit({ action: 'reviewed', id: r.id })}
              >
                Mark reviewed without publishing
              </button>
            )}
          </article>
        ))}
        {index && (
          <>
            <label>
              Relief camp
              <select value={site} onChange={(e) => select(e.target.value)}>
                {Object.entries(camps).map(([id, c]) => (
                  <option key={id} value={id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <form key={site + ':' + index[site]?.version} onSubmit={publish}>
              <p>
                Current version {index[site]?.version ?? 0}. Each check replaces
                the full snapshot. Withdrawals clear every value.
              </p>
              <label>
                Action
                <select name="action">
                  <Options items={actions} />
                </select>
              </label>
              <label>
                Intake band
                <select name="band">
                  <Options items={bands} />
                </select>
              </label>
              {Object.entries(supplies).map(([k, v]) => (
                <label key={k}>
                  {v[0]}
                  <select name={k}>
                    <Options items={levels} />
                  </select>
                </label>
              ))}
              <label>
                <input type="checkbox" name="confirmed" required /> I am
                authorised and have confirmed this action with the district
                control room now.
              </label>
              <button>Record district check</button>
            </form>
          </>
        )}
      </fieldset>
    </details>
  );
}
