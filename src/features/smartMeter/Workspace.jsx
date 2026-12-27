import { useState } from 'react';
import { Link } from 'react-router-dom';
import { areas } from './sources';
import { bill, segment, charges, history, todayIndia } from './engine';
import './workspace.css';

function entry(data, edit, key, label, type = 'decimal') {
  const date = type === 'date';
  return (
    <label key={key}>
      {label}
      <input
        type={date ? 'date' : 'text'}
        autoComplete="off"
        value={data[key]}
        max={date ? todayIndia() : undefined}
        inputMode={type === 'decimal' ? 'decimal' : undefined}
        maxLength={type === 'text' ? 24 : 16}
        onChange={(e) => edit({ [key]: e.target.value })}
      />
    </label>
  );
}
function Meter({ m, index, edit, remove }) {
  return (
    <fieldset>
      <legend>{index ? 'Replacement meter ' + (index + 1) : 'Meter 1'}</legend>
      <div className="sm-grid">
        {entry(m, edit, 'alias', 'Meter alias (e.g. Blue)', 'text')}
        {entry(m, edit, 'from', index ? 'Installation date' : 'Opening reading date', 'date')}
        {entry(m, edit, 'to', 'Closing or removal date', 'date')}
        {entry(m, edit, 'opening', 'Opening display (kWh)')}
        {entry(m, edit, 'closing', 'Closing display (kWh)')}
        {entry(m, edit, 'factor', 'Multiplying factor')}
      </div>
      <label>
        <input
          type="checkbox"
          checked={m.rollover}
          onChange={(e) => edit({ rollover: e.target.checked, capacity: '' })}
        />{' '}
        One confirmed rollover on this meter
      </label>
      {m.rollover && entry(m, edit, 'capacity', 'Reset threshold (e.g. 10000 after 9999)')}
      {index > 0 && <button onClick={remove}>Remove replacement {index + 1}</button>}
    </fieldset>
  );
}

function Period({ b, edit, result }) {
  return (
    <>
      <h2>1. Copy the billing interval</h2>
      <div className="sm-grid">
        {entry(b, edit, 'start', 'Period start', 'date')}
        {entry(b, edit, 'end', 'Period end', 'date')}
        <label>
          Bill basis
          <select value={b.basis} onChange={(e) => edit({ basis: e.target.value })}>
            {['Unknown', 'Actual', 'Estimated', 'Corrected'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {entry(b, edit, 'units', 'Units billed (kWh)')}
      </div>
      <h2>2. Match the meter displays</h2>
      <p>
        Use the same energy register and a short alias across bills. Enter up to three decimal
        places. The multiplying factor scales the change in the display into billed units. Enter 1
        only if confirmed. A lower reading alone cannot distinguish replacement from rollover.
      </p>
      <p>
        For a replacement, use the removal date and final reading on the old meter. Add the new
        meter with its own opening reading on the exchange date. Each meter is calculated
        separately.
      </p>
      {b.meters.map((m, i) => (
        <Meter
          key={i}
          index={i}
          m={m}
          edit={(patch) =>
            edit({ meters: b.meters.map((row, n) => (i === n ? { ...row, ...patch } : row)) })
          }
          remove={() => edit({ meters: b.meters.filter((_, n) => n !== i) })}
        />
      ))}
      <button onClick={() => edit({ meters: [...b.meters, segment()] })}>
        Add meter replacement
      </button>
      <h2>3. Check billed amounts in rupees</h2>
      <p>
        Energy charges cover usage. Fixed charges can apply independently of units. Arrears are
        previous balances. Taxes and duties add to the amount. Include each charge once. Use a minus
        sign for a credit under net adjustments. Enter 0 only for confirmed zero lines and leave
        unknowns blank.
      </p>
      <div className="sm-grid">
        {Object.entries(charges).map(([key, label]) => entry(b, edit, key, label))}
        {entry(b, edit, 'total', 'Printed total')}
        {entry(b, edit, 'disputed', 'Amount you dispute')}
      </div>
      <article>
        <h2>Arithmetic review</h2>
        <p role="status">
          {result.comparison === null
            ? 'Unit comparison pending'
            : 'Billed minus measured · ' + result.comparison + ' kWh'}{' '}
          · {result.warnings.length} checks
        </p>
        <ul>
          {result.lines.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <p>
          Positive differences mean the bill figure is higher than the entered figures. Check
          reading dates, estimation, rounding and adjustments with the licensee. This comparison
          does not recalculate tariffs or establish an overcharge.
        </p>
        <ul>
          {result.warnings.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </article>
    </>
  );
}

export default function Workspace() {
  const [area, choose] = useState('other');
  const [drafts, store] = useState(() =>
    Object.fromEntries(Object.keys(areas).map((key) => [key, { bills: [bill()], active: 0 }])),
  );
  const [review, setReview] = useState('');
  const { bills, active } = drafts[area];
  const h = history(bills, area);
  function update(next) {
    setReview('');
    store({ ...drafts, [area]: { bills, active, ...next } });
  }
  function download() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([h.text], { type: 'text/plain;charset=utf-8' }));
    a.download = 'smart-meter-chronology.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <section className="smart-meter">
      <div className="container">
        <Link to="/learn">← Learn</Link>
        <h1>Smart meter reconciliation</h1>
        <p>
          Compare display readings with electricity bills. This is an arithmetic check, not an
          official meter test or utility finding. Nothing is filed.
        </p>
        <p>
          Drafts stay in this page’s memory and clear on leaving or refreshing. Never enter account
          numbers, meter serial numbers, OTPs, passwords or payment credentials. Use aliases only.
        </p>
        <label>
          Licensee on your bill
          <select
            value={area}
            onChange={(e) => {
              choose(e.target.value);
              setReview('');
            }}
          >
            {Object.entries(areas).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <p>
          Each selection keeps its own history. Use one connection at a time. The download covers
          only the selected licensee.
        </p>
        <label>
          Active billing period
          <select value={active} onChange={(e) => update({ active: Number(e.target.value) })}>
            {bills.map((b, i) => (
              <option key={i} value={i}>
                Period {i + 1} · {b.start || 'Start unknown'} to {b.end || 'End unknown'}
              </option>
            ))}
          </select>
        </label>
        <button onClick={() => update({ bills: [...bills, bill()], active: bills.length })}>
          Add billing period
        </button>
        {bills.length > 1 && (
          <button
            onClick={() => {
              if (window.confirm('Remove this billing period?'))
                update({ bills: bills.filter((_, i) => i !== active), active: 0 });
            }}
          >
            Remove active period
          </button>
        )}
        <button
          onClick={() => {
            if (window.confirm('Clear all periods for this licensee?'))
              update({ bills: [bill()], active: 0 });
          }}
        >
          Clear selected history
        </button>
        <Period
          b={bills[active]}
          edit={(patch) =>
            update({ bills: bills.map((b, i) => (i === active ? { ...b, ...patch } : b)) })
          }
          result={h.records.find((r) => r.i === active)}
        />
        <h2>4. Consumption history</h2>
        <p>
          Compare similar billing lengths and note changed usage or equipment. A spike alone cannot
          establish a faulty meter.
        </p>
        {h.records.map((r) => (
          <article key={r.i}>
            <h3>
              Period {r.i + 1} · {r.b.start || '?'} to {r.b.end || '?'}
            </h3>
            <p>
              {r.b.basis} · Billed {r.billed ?? 'unknown'} kWh · Measured {r.measured ?? 'unknown'}{' '}
              kWh · Difference {r.comparison === null ? 'unavailable' : r.comparison + ' kWh'}
            </p>
            {r.warnings.length > 0 && <p>{r.warnings.join(' ')}</p>}
          </article>
        ))}
        <h2>5. Complaint, testing and review</h2>
        <p>
          Confirm current charges, deadlines and local eligibility before using these external
          channels. Sources have individual review intervals; stale or unverified details are
          labelled for rechecking with the issuer.
        </p>
        {!h.refs.length && (
          <p role="status">
            No verified local channels for this selection. Check the licensee and regulator listed
            on your bill.
          </p>
        )}
        {h.refs.map((s) => (
          <article key={s.url}>
            <h3>
              <a href={s.url} target="_blank" rel="noopener noreferrer">
                {s.title} (external)
              </a>
            </h3>
            <p>{s.tip}</p>
            <small>{s.citation}</small>
          </article>
        ))}
        <h2>6. Prepare your complaint</h2>
        <p>Incomplete records carry warnings in the download. Aliases are withheld.</p>
        <label>
          Chronology and evidence checklist
          <textarea readOnly rows={14} value={h.text} />
        </label>
        <label>
          <input
            type="checkbox"
            checked={review === h.text}
            onChange={(e) => setReview(e.target.checked ? h.text : '')}
          />{' '}
          I reviewed this history and the missing information.
        </label>
        <button disabled={review !== h.text} onClick={download}>
          Download chronology and checklist
        </button>
        <p>
          <Link to="/learn/workspaces/electricity-bill-dispute">
            Check tariff slabs and prepare forum records
          </Link>
        </p>
      </div>
    </section>
  );
}
