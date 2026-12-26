import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { available, compare, fy, parse, selectYear } from './model';
import './guide.css';

const loadArchive = async () => (await import('./archive')).default;
const money = (n) =>
  '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
const checks = [
  'Compare the previous assessment and revised notice for the same year, area and units.',
  'Check ward boundaries, residential and commercial portions, occupancy and classification.',
  'Separate base tax from arrears, rebates, penalties and payments already credited.',
  'Keep the notice, delivery evidence and a written list of disputed entries.',
  'Confirm the filing office and deadline. Retain a copy and the dated acknowledgement reference.',
  'Keep payment receipts and reconcile them with the municipal account.',
];

function Reference({ item }) {
  return (
    <div className="annual-source">
      {item.url ? (
        <a href={item.url} target="_blank" rel="noreferrer">
          {item.title} ↗
        </a>
      ) : (
        <strong>Source unavailable · {item.title}</strong>
      )}
      <p>
        Published {item.published || 'date unconfirmed'} ·{' '}
        {item.until
          ? 'Budget year ' + item.effective + ' to ' + item.until
          : 'Effective ' + (item.effective || 'date unconfirmed')}{' '}
        · Checked {item.checked}
      </p>
      {item.stale && (
        <strong>Stale source. Confirm changes with the office.</strong>
      )}
    </div>
  );
}

function Rules({ record }) {
  const { schedule, rebate, due } = record;
  return (
    <>
      <h4>
        Schedule v{record.version} · {fy(record.year)}
      </h4>
      {schedule && <Reference item={schedule} />}
      {available(schedule) ? (
        <p>
          Annual base tax illustration — {schedule.rates[0]}% on the first ₹10
          lakh, {schedule.rates[1]}% on the next ₹10 lakh and{' '}
          {schedule.rates[2]}% on the balance. Only the portion inside each band
          uses that rate.
        </p>
      ) : (
        <p>No verified rate calculation available for this selection.</p>
      )}
      {[
        [rebate, 'Rebate'],
        [due, 'Payment due date'],
      ].map(([item, label]) => (
        <div key={label}>
          <p>
            {label} —{' '}
            {available(item)
              ? item.detail
              : 'unconfirmed. Check the latest municipal circular.'}
          </p>
          {item && <Reference item={item} />}
        </div>
      ))}
    </>
  );
}

function Comparison({ record }) {
  const [old, setOld] = useState('');
  const [next, setNext] = useState('');
  const [use, setUse] = useState('unknown');
  const [changed, setChanged] = useState(true);
  const [ticks, setTicks] = useState(() => checks.map(() => false));
  const result = compare(record, old, next, use, changed);
  const basis =
    record.body === 'ndmc' ? 'annual rateable value' : 'notice amount';
  function print() {
    document.body.classList.add('printing-annual');
    try {
      window.print();
    } finally {
      document.body.classList.remove('printing-annual');
    }
  }
  const official = (
    <>
      <h3>
        {record.name} · FY {fy(record.year)}
      </h3>
      <p>
        {record.scope} · {record.unit}
      </p>
      <Rules record={record} />
      <h3>Which notice did you receive?</h3>
      {record.channels.map((item) => (
        <article key={item.title}>
          <Reference item={item} />
          <p>
            {available(item)
              ? item.detail
              : 'Ask the issuing office to confirm this procedure before acting.'}
          </p>
        </article>
      ))}
      <p>
        Confirm amendments and the exact last date with the issuing authority.
        Payment and objection deadlines can differ.
      </p>
    </>
  );
  const output = (
    <>
      {(changed || use !== 'single') && (
        <p>
          Human review needed. Confirm the ward and use breakdown before
          applying rates.
        </p>
      )}
      {result ? (
        <p>
          Sample {basis} — {money(Number(old))} → {money(Number(next))}. Change{' '}
          {money(result.difference)}.
        </p>
      ) : (
        <p>
          Enter two whole-rupee examples from 0 to 999999999 without commas.
        </p>
      )}
      {result?.previous !== undefined && (
        <p>
          Illustrative base tax · Previous {money(result.previous)} · Revised{' '}
          {money(result.revised)} · Change{' '}
          {money(result.revised - result.previous)}. Excludes other charges,
          credits and rebates.
        </p>
      )}
    </>
  );
  return (
    <>
      {official}
      {record.prior.map((r) => (
        <details key={r.version}>
          <summary>Superseded version {r.version}</summary>
          <Rules record={r} />
        </details>
      ))}
      <h3>Compare two samples for the selected year</h3>
      <p>
        For illustration only. No official demand or filing. Use fictional
        amounts only. This section sends and saves nothing. Switching
        municipality or year clears its inputs.
      </p>
      <label>
        Property use
        <select value={use} onChange={(e) => setUse(e.target.value)}>
          <option value="unknown">Unconfirmed</option>
          <option value="single">Single use</option>
          <option value="mixed">Mixed use</option>
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          checked={changed}
          onChange={(e) => setChanged(e.target.checked)}
        />{' '}
        Ward changed or boundary unconfirmed
      </label>
      <div className="ptax-grid">
        {[
          [old, setOld, 'Prior'],
          [next, setNext, 'Revised'],
        ].map(([value, set, label]) => (
          <label key={label}>
            {label} sample {basis} (₹)
            <input
              type="text"
              autoComplete="off"
              inputMode="numeric"
              value={value}
              onChange={(e) => set(e.target.value)}
            />
          </label>
        ))}
      </div>
      <div role="status">{output}</div>
      <h3>Objection preparation checklist</h3>
      {checks.map((label, i) => (
        <label key={label}>
          <input
            type="checkbox"
            checked={ticks[i]}
            onChange={() => setTicks(ticks.map((x, j) => (i === j ? !x : x)))}
          />{' '}
          {label}
        </label>
      ))}
      <button type="button" className="ptax-btn" onClick={print}>
        Print year comparison
      </button>
      {createPortal(
        <div className="annual-print">
          <h2>Personal preparation · Illustrative figures only</h2>
          {official}
          <p>
            Use — {use} · Ward changed or uncertain — {changed ? 'Yes' : 'No'}
          </p>
          {output}
          <h3>My checklist</h3>
          {checks.map((label, i) => (
            <p key={label}>
              {ticks[i] ? 'Checked' : 'Open'} · {label}
            </p>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}

function Lookup({ rows }) {
  const [body, setBody] = useState(rows[0].body);
  const [year, setYear] = useState(rows[0].year);
  const first = useRef(null);
  useEffect(() => {
    first.current.focus();
  }, []);
  const record = selectYear(rows, body, year);
  return (
    <>
      <div className="ptax-grid">
        <label>
          Municipal body
          <select
            ref={first}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          >
            {[...new Map(rows.map((r) => [r.body, r.name]))].map(
              ([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ),
            )}
          </select>
        </label>
        <label>
          Financial year
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {[...new Set(rows.map((r) => r.year))].map((y) => (
              <option key={y} value={y}>
                {fy(y)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {record ? (
        <Comparison key={body + year} record={record} />
      ) : (
        <p role="status">No records for this municipality and year.</p>
      )}
    </>
  );
}

export default function YearGuide({ load = loadArchive }) {
  const [state, setState] = useState({ phase: 'idle' });
  async function open() {
    setState({ phase: 'loading' });
    try {
      const rows = parse(await load());
      setState({ phase: rows.length ? 'ready' : 'empty', rows });
    } catch {
      setState({ phase: 'error' });
    }
  }
  return (
    <section
      className="ptax-card ptax-card--official annual-guide ptax-no-print"
      aria-labelledby="annual-title"
    >
      <h2 id="annual-title">Reassessment by municipality and financial year</h2>
      <p>
        Compare a revised notice with an earlier assessment and prepare a
        written objection. Official links open in a new tab.
      </p>
      <div role="status">
        {
          {
            loading: 'Loading sources…',
            error: 'Could not load records or resolve conflicting versions.',
            empty: 'No municipal schedules indexed.',
          }[state.phase]
        }
      </div>
      {state.phase === 'ready' ? (
        <Lookup rows={state.rows} />
      ) : (
        <button
          type="button"
          className="ptax-btn"
          disabled={state.phase === 'loading'}
          onClick={open}
        >
          {state.phase === 'idle'
            ? 'Compare assessment years and notices'
            : 'Retry'}
        </button>
      )}
    </section>
  );
}
