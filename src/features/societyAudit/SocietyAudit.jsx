import { useState } from 'react';
import {
  jurisdictions,
  types,
  examples,
  review,
  statuses,
  guidance,
} from './model';
import './society.css';
const fetchSources = async () => (await import('./sources')).default;
const questions = [
  'Registration certificate · match the registered name, number, district and society type privately',
  'Audit · compare the signed report or published filing status and year',
  'Annual general meeting (AGM) · compare the notice, minutes and accounts for that year',
];
function focusOnOpen(node) {
  node?.focus();
}
function Select({ label, values, value, onChange, inputRef }) {
  return (
    <label>
      {label}
      <select
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {Object.entries(values).map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
function Worksheet({ state, type, year, rows }) {
  const [answers, set] = useState(questions.map(() => statuses[0]));
  const [audit, mark] = useState('unknown');
  const records = review(rows, state);
  const route = records.at(-1);
  return (
    <>
      <h3>
        {state} · {types[type]} · {year}–{Number(year) + 1}
      </h3>
      <h4>Government references</h4>
      {!rows.length && (
        <p role="alert">
          No source records loaded. Retry before relying on a route.
        </p>
      )}
      {records.map((r) => (
        <article key={r.id}>
          {r.title && (
            <>
              <strong>{r.title}</strong>
              <p>
                {r.authority} · {r.state} · Last checked {r.checked}
              </p>
              {r.status === 'unavailable' ? (
                <span>{r.url}</span>
              ) : (
                <a href={r.url} target="_blank" rel="noopener noreferrer">
                  {r.url} (opens new tab)
                </a>
              )}
            </>
          )}
          {r.problem ? (
            <p role="alert">
              {r.problem} · Confirm with the Registrar before relying on this
              reference.
            </p>
          ) : (
            <p>{r.summary}</p>
          )}
        </article>
      ))}
      <h4>My record check · unverified observations</h4>
      <p>
        Check originals privately. Record only whether you found matching
        documents. These selections stay on this page and reset when you change
        scope.
      </p>
      {questions.map((q, i) => (
        <Select
          key={q}
          label={q}
          values={Object.fromEntries(statuses.map((s) => [s, s]))}
          value={answers[i]}
          onChange={(v) => set(answers.map((a, j) => (j === i ? v : a)))}
        />
      ))}
      <Select
        label="What does the dated audit source say?"
        values={{
          unknown: 'No society-specific status confirmed',
          complete: 'Completed for the selected year',
          pending: 'Pending for the selected year',
          different: 'Conflicting or unclear wording',
        }}
        value={audit}
        onChange={mark}
      />
      <p role="status">
        {audit === 'complete' && answers[1] !== statuses[1]
          ? 'Recheck the source. You selected completed without a matching audit record.'
          : audit === 'pending'
            ? 'Ask whether a newer report is available. Pending does not establish wrongdoing.'
            : audit === 'different'
              ? 'Ask the audit office which version applies.'
              : 'Use only a society-specific source for this financial year.'}
      </p>
      <p role="status">
        {answers.filter((a) => a !== statuses[0]).length} of 3 checked.{' '}
        {guidance(answers)}
      </p>
      <h4>Prepare a request for clarification</h4>
      <p>Suggested preparation only. {examples[type]}</p>
      <ol>
        <li>
          Keep membership proof, registration extract, relevant audit pages,
          meeting notice and minutes, and previous correspondence where
          available. Redact personal and financial identifiers.
        </li>
        <li>
          Ask the society for the missing record or an explanation in writing.
          Describe what you saw and the year. Avoid allegations or naming
          individuals.
        </li>
        <li>
          {route.problem ? (
            'The complaint contact needs verification. Check the current state Registrar directory.'
          ) : (
            <>
              If unresolved, ask the{' '}
              <a href={route.url}>{state} Registrar’s office</a> to confirm the
              correct branch, required form and supporting documents.
            </>
          )}{' '}
          Keep a dated acknowledgement and follow up through the confirmed
          office.
        </li>
      </ol>
      <button
        className="chs-coop-btn"
        type="button"
        onClick={() => {
          set(questions.map(() => statuses[0]));
          mark('unknown');
        }}
      >
        Clear record check
      </button>
    </>
  );
}
export default function SocietyAudit({ load = fetchSources }) {
  const [rows, store] = useState(null),
    [busy, wait] = useState(false);
  const [state, locate] = useState(''),
    [type, choose] = useState('housing');
  const [today] = useState(() => new Date(Date.now() + 330 * 60000));
  const latest = today.getUTCFullYear() - (today.getUTCMonth() < 3 ? 1 : 0);
  const [year, period] = useState(String(latest - 1));
  async function open() {
    wait(true);
    try {
      const data = await load();
      if (!Array.isArray(data)) throw Error();
      store(data);
    } catch {
      store(false);
    } finally {
      wait(false);
    }
  }
  return (
    <section
      className="chs-coop-card society-audit"
      aria-labelledby="society-heading"
    >
      <h2 id="society-heading">
        State cooperative audit status and member complaints
      </h2>
      <p>
        Compare records by registered jurisdiction, society type and financial
        year. This independent guide does not fetch live audit results, decide
        eligibility or submit complaints.
      </p>
      {!rows?.length && (
        <>
          <button
            type="button"
            className="chs-coop-btn"
            disabled={busy}
            onClick={open}
          >
            {rows === null ? 'Open record check' : 'Retry sources'}
          </button>
          <p role="status">
            {busy
              ? 'Loading references…'
              : rows === false
                ? 'Sources unavailable. Check your connection and retry.'
                : rows
                  ? 'No references available. Retry or check your Registrar’s website.'
                  : ''}
          </p>
        </>
      )}
      {rows?.length > 0 && (
        <>
          <Select
            label="Registered jurisdiction"
            inputRef={focusOnOpen}
            values={{
              '': 'Choose a jurisdiction',
              ...Object.fromEntries(
                Object.keys(jurisdictions).map((s) => [s, s]),
              ),
              other: 'Other state, multi-state or unknown',
            }}
            value={state}
            onChange={locate}
          />
          {state === 'other' ? (
            <p role="status">
              No verified route for this registration here. Check the authority
              on the registration certificate. Do not apply another state’s
              rules.
            </p>
          ) : (
            state && (
              <>
                <Select
                  label="Society type"
                  values={types}
                  value={type}
                  onChange={choose}
                />
                <Select
                  label="Financial year"
                  values={Object.fromEntries(
                    Array.from({ length: 10 }, (_, i) => [
                      latest - i,
                      latest - i + '–' + (latest - i + 1),
                    ]),
                  )}
                  value={year}
                  onChange={period}
                />
                <Worksheet
                  key={[state, type, year].join(':')}
                  {...{ state, type, year, rows }}
                />
              </>
            )
          )}
        </>
      )}
    </section>
  );
}
