import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { age, comparable, csv, disclosure, filter, parse } from './model';
import './market.css';
const loadIndex = async () => (await import('./data')).default;
function Citation({ source: s }) {
  return (
    <p>
      <a href={s.url}>{s.title}</a> · {s.authority} · {s.jurisdiction} ·
      Published {s.published || 'date unknown'} · Effective{' '}
      {s.effective || 'date unknown'} · Checked {s.checked}
    </p>
  );
}
function Guide({ sources }) {
  return (
    <section className="card">
      <h2>From auction to payment</h2>
      <p>Small cardamom · Board e-auctions in Kerala and Tamil Nadu</p>
      <ol>
        <li>
          Check the scheduled auctioneer and pooling arrangements. Licensed
          dealers bid electronically. Compare the weighment slip with your lot
          number, bag count and weight on the display.
        </li>
        <li>
          Ask for the grade, test method and sample weight on your crop slip.
          Confirm how the sample refund appears on the sale statement.
        </li>
        <li>
          Compare the sale value with deductions and the payment actually
          credited. Ask the auctioneer to explain each difference.
        </li>
      </ol>
      <Citation source={sources.auction} />
      <p>
        The 2026–29 licence notice describes ₹750 per tonne sold plus 18% GST
        payable by the auctioneer for the common facility. Do not assume this is
        a producer deduction. It describes a 1% commission plus 18% GST on that
        commission for the 2,850 g sample refund.
      </p>
      <p>
        <strong>Confirm applicable terms.</strong> The notice specifies grower
        payment within 10 working days of auction. The archived rules say 21
        days. A separate circular extended 2023–26 licences through 31 December
        2026 under their own conditions. The effective date for applying the
        newer fees to a particular sale is unconfirmed. Check with the Board
        before relying on either timeline.
      </p>
      <Citation source={sources.terms} />
      <Citation source={sources.rules} />
      <Citation source={sources.extension} />
      <fieldset>
        <legend>Keep these records privately</legend>
        {[
          'Weighment slip and grade or sample report',
          'Sale receipt, lot reference and itemised deductions',
          'Payment date, credit confirmation and any follow-up receipt',
        ].map((t) => (
          <label key={t}>
            <input type="checkbox" /> {t}
          </label>
        ))}
      </fieldset>
      <p>
        Checks clear on leaving this page. No documents or account details are
        needed.
      </p>
    </section>
  );
}
function Results({ data }) {
  const [criteria, set] = useState({});
  const rows = filter(data.rows, criteria);
  const profiles = [...new Map(rows.map((r) => [r.market, r])).values()];
  const pairs = rows.flatMap((a, i) =>
    rows
      .slice(i + 1)
      .filter((b) => comparable(a, b))
      .map((b) => [a, b]),
  );
  return (
    <>
      <div className="market-grid">
        {Object.entries({
          district: 'District',
          commodity: 'Commodity',
          grade: 'Grade or type',
          date: 'Market date',
        }).map(([key, label]) => (
          <label key={key}>
            {label}
            <select
              value={criteria[key] || ''}
              onChange={(e) => set({ ...criteria, [key]: e.target.value })}
            >
              <option value="">All</option>
              {[...new Set(data.rows.map((r) => r[key]).filter(Boolean))]
                .sort()
                .map((v) => (
                  <option key={v}>{v}</option>
                ))}
            </select>
          </label>
        ))}
      </div>
      <button onClick={() => set({})}>Reset filters</button>
      <p role="status">
        {rows.length
          ? rows.length + ' dated records'
          : 'No matching records. Reset filters or check the official archive.'}
      </p>
      {rows.length > 0 && (
        <>
          <h2>Compare markets</h2>
          <p>
            Only matching commodity, published type, date, price basis and unit
            are paired. Type labels do not establish a laboratory grade or
            identical quality. The archive gives no quality thresholds here.
          </p>
          {pairs.length === 0 && (
            <p>No equivalent pair. Try large cardamom in Sikkim.</p>
          )}
          {pairs.map(([a, b]) => (
            <figure key={a.id + b.id}>
              <figcaption>
                {a.date} · {a.commodity} · {a.grade} · {a.basis} · {age(a)}
              </figcaption>
              {[a, b].map((r) => (
                <div key={r.id}>
                  {r.name} · ₹{r.price.toFixed(2)}/kg
                  <meter
                    aria-hidden="true"
                    min="0"
                    max={Math.max(1, a.price, b.price)}
                    value={r.price}
                  />
                </div>
              ))}
              <p>
                Absolute difference ₹{Math.abs(a.price - b.price).toFixed(2)}/kg
              </p>
            </figure>
          ))}
          <h2>Daily disclosures</h2>
          <p>
            Reference prices are indicative market reports. Sale averages cover
            the named auctioneer’s sales. Neither establishes an individual
            payout. Missing data may reflect limited reporting or our coverage.
            No misconduct is implied.
          </p>
          <a
            download="produce-markets.csv"
            href={
              'data:text/csv;charset=utf-8,' +
              encodeURIComponent(csv(rows, data.sources))
            }
          >
            Download filtered table (CSV)
          </a>
          <div
            className="market-table"
            role="region"
            aria-label="Scrollable daily disclosures"
            tabIndex={0}
          >
            <table>
              <caption>
                Selected reports · quantities in kilograms, prices in Indian
                rupees per kilogram
              </caption>
              <thead>
                <tr>
                  {[
                    'Market / date',
                    'Commodity / type',
                    'Arrived kg',
                    'Sold kg',
                    '₹/kg',
                    'Basis / source',
                    'Review',
                  ].map((t) => (
                    <th scope="col" key={t}>
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">
                      {r.name} · {r.date}
                    </th>
                    <td>
                      {r.commodity} · {r.grade || 'Type unknown'}
                    </td>
                    <td>{r.arrived ?? 'Unreported'}</td>
                    <td>{r.sold ?? 'Unreported'}</td>
                    <td>{r.price?.toFixed(2) ?? 'Unreported'}</td>
                    <td>
                      {r.status === 'unavailable' ? (
                        'Source unavailable'
                      ) : (
                        <a href={data.sources[r.source].url}>{r.basis}</a>
                      )}
                    </td>
                    <td>
                      {age(r)}
                      <div>{disclosure(r, data.sources[r.source])}</div>
                      {r.history.map((v) => (
                        <div key={v.version}>
                          v{v.version} ·{' '}
                          {v.version !== r.version ? 'superseded' : v.status} ·
                          Indexed {v.updated}
                        </div>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h2>Market profiles</h2>
          {profiles.map((m) => (
            <article key={m.market} className="card">
              <h3>
                {m.name} · {m.district}
              </h3>
              <p>
                {m.commodity} · {m.days}
              </p>
              <p>{m.contact} · Recheck before travel.</p>
              {m.links
                .filter(
                  (id) =>
                    rows.some(
                      (r) =>
                        r.market === m.market &&
                        r.source === id &&
                        r.status === 'unavailable',
                    ) === false,
                )
                .map((id) => (
                  <Citation key={id} source={data.sources[id]} />
                ))}
            </article>
          ))}
        </>
      )}
      <Guide sources={data.sources} />
    </>
  );
}
export default function Explorer({ load = loadIndex }) {
  const [data, set] = useState(null);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(load)
      .then(parse)
      .then((d) => {
        if (active) set(d);
      })
      .catch(() => {
        if (active) set(false);
      });
    return () => {
      active = false;
    };
  }, [attempt, load]);
  return (
    <div className="section produce-market">
      <div className="container">
        <Link to="/learn">Back to Learn</Link>
        <h1>Produce market arrivals and auctions</h1>
        <p>
          Historical cardamom reports · December 2026. No live quotes. Search
          the{' '}
          <a href="https://indianspices.com/marketing/e-auction">
            Spices Board
          </a>{' '}
          archives by date because pages move as reports arrive.
        </p>
        {data === null ? (
          <p role="status">Loading reports…</p>
        ) : data === false ? (
          <div role="alert">
            Reports unavailable. Check the Board or{' '}
            <button
              onClick={() => {
                set(null);
                retry(attempt + 1);
              }}
            >
              Retry
            </button>
          </div>
        ) : (
          <Results data={data} />
        )}
      </div>
    </div>
  );
}
