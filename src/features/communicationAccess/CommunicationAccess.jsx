import { useState } from 'react';
import { safeHttpUrl } from '../../utils/safeContent';
import { options, validate, health, draft } from './model';
import './guide.css';
const loadSources = async () => (await import('./sources')).default;
function focus(node) {
  node?.focus();
}
function Request({ office }) {
  const [selected, setSelected] = useState([]);
  const [show, setShow] = useState(false);
  const ready = office.sources.every((s) => health(s) === 'checked');
  return (
    <article>
      <h3>
        {office.name} · {office.area}
      </h3>
      {ready ? (
        <>
          <p>{office.contact}</p>
          {office.availability && <p>{office.availability}</p>}
          <p>
            On-site interpreter, accessible formats and appointment adjustments
            are unconfirmed. No verified advance request period is listed here.
            Ask early and wait for written confirmation before travel.
          </p>
        </>
      ) : (
        <p role="alert">
          Office guidance paused. Confirm current arrangements directly with the
          department.
        </p>
      )}
      <h4>Prepare a written request</h4>
      <p>
        Use the contact for the office hosting your visit. Add the service,
        date, time and preferred reply channel privately when sending. Ask
        whether a form or supporting proof is needed. Keep the appointment
        notice and acknowledgement.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setShow(true);
        }}
      >
        <fieldset>
          <legend>Choose one or more supports</legend>
          {options.map(([label]) => (
            <label key={label}>
              <input
                type="checkbox"
                checked={selected.includes(label)}
                onChange={(e) => {
                  setShow(false);
                  setSelected(
                    e.target.checked
                      ? [...selected, label]
                      : selected.filter((x) => x !== label),
                  );
                }}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <button type="submit">Preview request</button>
      </form>
      {show && !selected.length && (
        <p role="alert">Choose at least one support to preview.</p>
      )}
      <p role="status">{show && draft(selected)}</p>
      <h4>If support is missing</h4>
      <p>
        Ask the office supervisor for an alternative or a new appointment. Keep
        the request, reply and dates privately. For follow-up, ask for the
        status using your acknowledgement through the official channel.
      </p>
      {ready && <p>{office.escalation}</p>}
      <h4>Official references</h4>
      {office.sources.map((s) => (
        <div key={s.url}>
          <p>
            {s.title} · Last verified {s.checked} · {health(s)}
          </p>
          {s.status === 'verified' ? (
            <a
              href={safeHttpUrl(s.url)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {s.url} (opens new tab)
            </a>
          ) : (
            <span>{s.url}</span>
          )}
        </div>
      ))}
    </article>
  );
}
export default function CommunicationAccess({ load = loadSources }) {
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(false);
  const [id, select] = useState('');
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
  const office = rows && rows.find((r) => r.id === id);
  return (
    <section
      lang="en"
      className="communication-access mb-6 rounded-2xl border p-5"
      aria-labelledby="communication-title"
    >
      <h2 id="communication-title" className="text-xl font-bold">
        Sign language interpreters and accessible communication
      </h2>
      <p>
        Prepare a request without entering personal details. Choices stay in
        memory until you switch offices or leave. This guide cannot book
        services, submit requests or check eligibility.
      </p>
      {rows?.length ? (
        <>
          <label>
            Office and jurisdiction
            <select
              ref={focus}
              value={id}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">Choose an office</option>
              {rows.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.area} · {r.name}
                </option>
              ))}
              <option value="other">Other office</option>
            </select>
          </label>
          {office ? (
            <Request key={id} office={office} />
          ) : (
            id && (
              <p role="status">
                No verified office listed. Ask the department on your
                appointment notice for its accessibility contact and written
                request procedure.
              </p>
            )
          )}
        </>
      ) : (
        <>
          <button type="button" disabled={busy} onClick={open}>
            {rows === null ? 'Find communication support' : 'Retry directory'}
          </button>
          <p role="status">
            {busy
              ? 'Loading office references…'
              : rows === false
                ? 'Directory unavailable or invalid. Retry or contact the office directly.'
                : rows
                  ? 'No offices listed. Retry later.'
                  : ''}
          </p>
        </>
      )}
    </section>
  );
}
