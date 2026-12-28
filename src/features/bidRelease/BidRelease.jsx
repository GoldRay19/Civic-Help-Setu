import { useState } from 'react';
import { areas, review, timing, stages, instruments } from './model';
import './guide.css';
const loadSources = async () => (await import('./sources')).default;
function Guide({ area, rows }) {
  const records = rows.filter((r) => r?.area === area);
  if (!records.length)
    return (
      <p role="status">
        No sources for this selection. Confirm the release terms with the
        issuing office.
      </p>
    );
  return (
    <>
      <h3>1. Check the latest tender for {areas[area]}</h3>
      <p>
        Find the tender ID, lot and issuing division. Read the bid security
        clause and all corrigenda (published changes). Check the release event,
        final validity date, counting method, exceptions and representation
        channel. If terms conflict, ask the issuer for written clarification
        before relying on any example below.
      </p>
      {records.map((r, i) => {
        const problem = review(r);
        if (problem.startsWith('Invalid'))
          return (
            <p key={i} role="alert">
              {problem}. Confirm with the issuing office.
            </p>
          );
        return (
          <article key={i}>
            <h4>
              {r.title} · {r.authority}
            </h4>
            <p>
              {areas[area]} · Last checked {r.checked}
            </p>
            {problem ? (
              <p role="alert">
                {problem}. Recheck directly with the authority before relying on
                this reference.
              </p>
            ) : (
              <p>{r.step}</p>
            )}
            {r.status === 'verified' ? (
              <a href={r.url} target="_blank" rel="noopener noreferrer">
                {r.url} (opens new tab)
              </a>
            ) : (
              <span>{r.url}</span>
            )}
          </article>
        );
      })}
      <Planner />
      <h3>3. Follow up with the issuer</h3>
      <p>
        Use the form or channel specified in the tender. Address the named
        Tender Inviting Authority, the office that invited bids. Quote the lot,
        clause, event date and payment or guarantee reference privately. Ask for
        the release decision, outstanding requirements and transfer reference or
        guarantee discharge. Keep the acknowledgement and use the stated
        escalation route if unresolved.
      </p>
      <p>
        If the portal shows a release but no credit arrived, ask the payment
        provider to trace the transfer. Use portal support for technical
        failures. For a withholding notice, check its grounds and response
        instructions promptly.
      </p>
    </>
  );
}
function focus(node) {
  node?.focus();
}
export default function BidRelease({ load = loadSources }) {
  const [rows, setRows] = useState(null);
  const [area, select] = useState('');
  const [busy, setBusy] = useState(false);
  async function open() {
    setBusy(true);
    try {
      const data = await load();
      if (!Array.isArray(data)) throw Error();
      setRows(data);
    } catch {
      setRows(false);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      lang="en"
      className="bid-release mb-6 rounded-2xl border p-5"
      aria-labelledby="bid-release-title"
    >
      <h2 id="bid-release-title" className="text-xl font-bold">
        Bid security and earnest money deposit (EMD) release
      </h2>
      <p>
        Bid security backs a bid. A deposit may need repayment, while a
        guarantee may need formal release. Check the actual tender and
        applicable rules first. This guide cannot file a request or confirm
        entitlement. Keep identifiers and bank details off this page.
      </p>
      {!rows?.length ? (
        <>
          <button type="button" disabled={busy} onClick={open}>
            {rows === null ? 'Prepare a release enquiry' : 'Retry sources'}
          </button>
          <p role="status">
            {busy
              ? 'Loading sources…'
              : rows === false
                ? 'Sources unavailable. Check your connection and retry.'
                : rows
                  ? 'No sources listed. Retry later.'
                  : ''}
          </p>
        </>
      ) : (
        <>
          <label>
            Issuing authority and area
            <select
              ref={focus}
              value={area}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">Choose a jurisdiction</option>
              {Object.entries(areas).map(([key, title]) => (
                <option key={key} value={key}>
                  {title}
                </option>
              ))}
              <option value="other">Other or unknown office</option>
            </select>
          </label>
          {area && <Guide key={area} area={area} rows={rows} />}
        </>
      )}
    </section>
  );
}
function Planner() {
  const [stage, setStage] = useState('');
  const [instrument, setInstrument] = useState('');
  return (
    <>
      <h3>2. Prepare evidence for this tender</h3>
      <label>
        Bid outcome
        <select value={stage} onChange={(e) => setStage(e.target.value)}>
          <option value="">Choose an outcome</option>
          {Object.entries(stages).map(([id, [name]]) => (
            <option value={id} key={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Security type
        <select
          value={instrument}
          onChange={(e) => setInstrument(e.target.value)}
        >
          <option value="">Choose the security</option>
          {Object.entries(instruments).map(([id, [name]]) => (
            <option value={id} key={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {stage && instrument ? (
        <Checklist
          key={stage + instrument}
          stage={stage}
          instrument={instrument}
        />
      ) : (
        <p role="status">Select both options for a checklist.</p>
      )}
    </>
  );
}
function Checklist({ stage, instrument }) {
  const [date, setDate] = useState('');
  const [done, setDone] = useState([]);
  const items = [
    'Tender clause, lot, amendments and bid acknowledgement',
    stages[stage][1],
    instruments[instrument][1],
    'Any additional documents specified in the release clause',
  ];
  return (
    <fieldset>
      <legend>Suggested preparation only · retain privately</legend>
      {items.map((item, i) => (
        <label key={item}>
          <input
            type="checkbox"
            checked={done.includes(i)}
            onChange={(e) =>
              setDone(
                e.target.checked ? [...done, i] : done.filter((n) => n !== i),
              )
            }
          />
          {item}
        </label>
      ))}
      <p role="status">
        {done.length} of {items.length} reviewed locally
      </p>
      {instrument !== 'declaration' && stage !== 'disputed' && (
        <>
          <label>
            Release date confirmed from tender or issuer (optional)
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <p aria-live="polite">{timing(date)}</p>
        </>
      )}
    </fieldset>
  );
}
