import { useState } from 'react';
import { areas, review, compare } from './model';
import './records.css';
const loadSources = async () => (await import('./sources')).default;
function Comparison() {
  const [approved, setApproved] = useState('');
  const [reported, setReported] = useState('');
  return (
    <fieldset>
      <legend>2. Compare one work item</legend>
      <p>
        Use the same item, phase and unit in the latest approved scope and
        completion record. For example, compare metres of paving with metres of
        paving. This local calculation cannot verify completion or establish
        wrongdoing.
      </p>
      <label>
        Approved quantity
        <input
          inputMode="decimal"
          autoComplete="off"
          maxLength={12}
          value={approved}
          onChange={(e) => setApproved(e.target.value)}
        />
      </label>
      <label>
        Reported completed quantity
        <input
          inputMode="decimal"
          autoComplete="off"
          maxLength={12}
          value={reported}
          onChange={(e) => setReported(e.target.value)}
        />
      </label>
      <p role="status">{compare(approved, reported)}</p>
    </fieldset>
  );
}
function Guide({ area, rows }) {
  const records = rows.filter((r) => r?.area === area);
  if (!records.length)
    return (
      <p role="status">
        No sources for this selection. Confirm the record holder with the
        issuing office.
      </p>
    );
  return (
    <>
      <h3>1. Find the records for {areas[area]}</h3>
      <p>
        Start with the public tender reference, location and financial year.
        Search the award attachments and the issuing division’s public
        disclosures for these records. Some may require a request.
      </p>
      <ol className="list-decimal pl-5">
        <li>
          Work order and approved estimate — match the work item, unit, approved
          quantity and later changes.
        </li>
        <li>
          Measurement book — look for dated entries showing quantities measured
          on site.
        </li>
        <li>
          Completion certificate — check the recorded date and whether it covers
          a phase or the whole work.
        </li>
        <li>
          Payment disclosures — compare interim and final bills with the payment
          register. A billed amount alone cannot confirm payment.
        </li>
      </ol>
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
      <Comparison />
      <h3>3. Request missing records</h3>
      <p>
        For a Right to Information (RTI) request, confirm the record holder
        above. If the office is missing online, ask the issuing division for its
        Public Information Officer and filing instructions. Check current
        requirements there and retain your acknowledgement for tracking.
      </p>
      <p>
        Suggested wording — Please provide copies of the work order, revised
        estimate, relevant measurement book pages, completion certificate and
        payment entries for the specified work and period. Identify the item and
        list only the records you still need.
      </p>
    </>
  );
}
function focus(node) {
  node?.focus();
}
export default function WorksRecords({ load = loadSources }) {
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
      className="works-records mb-6 rounded-2xl border p-5"
      aria-labelledby="works-records-title"
    >
      <h2 id="works-records-title" className="text-xl font-bold">
        Measurement books, completion certificates and public record requests
      </h2>
      <p>
        Choose the authority named on the work order. PWD means Public Works
        Department. Keep references and personal details off this page. This
        guide does not file requests or guarantee disclosure.
      </p>
      {!rows?.length ? (
        <>
          <button type="button" disabled={busy} onClick={open}>
            {rows === null ? 'Find works records' : 'Retry sources'}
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
