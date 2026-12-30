import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { safeHttpUrl } from '../../utils/safeContent';
import { parse, coverage, csv, filterStations, formatMeasurementTimestamp, readingFreshness } from './model';
import './stations.css';

const loadData = async () => (await import('./data')).default;
function Source({ item }) {
  const [now] = useState(Date.now);
  const stale = now - Date.parse(item.checked) > 90 * 86400000;
  const issue = new URLSearchParams({
    title: 'Broken air station link — ' + item.title,
    body:
      'Public source: ' +
      (item.url || item.title) +
      '\nDescribe the link problem only. Omit personal details.',
  });
  return (
    <li>
      {item.url ? (
        <a href={safeHttpUrl(item.url)}>{item.title} (PDF)</a>
      ) : (
        <strong>{item.title} · Source unavailable</strong>
      )}
      <p>
        {item.authority} · Delhi · Publication{' '}
        {item.published ?? 'date unavailable'} · Effective date unavailable ·
        Last checked {item.checked}
      </p>
      {stale && <strong>Stale source — review needed. </strong>}
      {item.warning && <strong>{item.warning} </strong>}
      <a
        href={
          'https://github.com/GoldRay19/Civic-Help-Setu/issues/new?' + issue
        }
      >
        Report broken link on GitHub (public)
      </a>
    </li>
  );
}
function Readings({ data, station, series }) {
  const { rows, count, percent } = coverage(data.years, series);
  const max = Math.max(1, ...rows.map((r) => r.value ?? 0));
  const source = data.sources[series.source];
  const title = series.pollutant + ' · ' + series.unit + ' · ' + series.period;
  return (
    <>
      <h3>{title}</h3>
      <p>
        Each point is a festival-day average in micrograms per cubic metre.
        Exact sampling hours are unconfirmed.
      </p>
      <p className="station-provenance" role="note">
        This archive contains historical annual observations. The cited report does not provide an
        exact measurement timestamp for each value, so the explorer cannot assign a clock time or
        claim a current reading. The declared display zone for any future timestamped source is
        {` ${series.timeZone}.`}
      </p>
      <p>
        <strong>{percent}% of selected periods reported</strong> · {count}{' '}
        numeric values across {rows.length} expected Diwali days. Zero counts as
        a reading. Missing periods do not. This measures published coverage
        only, not hourly uptime.
      </p>
      {source.warning && <p>{source.warning}</p>}
      <table>
        <caption>
          Accessible data table of historical Diwali-day averages. The inline bar length compares
          values within this selected station and pollutant. The printed value is the measurement.
          Missing means the source did not report a value. This is not a current air-quality chart.
        </caption>
        <thead>
          <tr>
            <th scope="col">Year</th>
            <th scope="col">{series.unit}</th>
            <th scope="col">Measurement timestamp</th>
            <th scope="col">Source</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ year, value }) => (
            <tr key={year}>
              <th scope="row">{year}</th>
              <td>
                {value ?? 'Missing'}
                {value !== null && (
                  <span
                    aria-hidden="true"
                    className="station-bar"
                    style={{ width: (value / max) * 100 + '%' }}
                  />
                )}
              </td>
              <td>
                {(() => {
                  const reading = series.readings.find((item) => item.year === year);
                  const freshness = readingFreshness(reading?.measuredAt);
                  return reading?.measuredAt
                    ? `${formatMeasurementTimestamp(reading.measuredAt, series.timeZone)} · ${freshness}`
                    : `Not reported by source · display time zone ${series.timeZone}`;
                })()}
              </td>
              <td>
                {source.url ? (
                  <a
                    href={safeHttpUrl(source.url)}
                    aria-label={'DPCC report for ' + year}
                  >
                    Report
                  </a>
                ) : (
                  'Unavailable'
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <a
        download={station.id + '-' + series.pollutant + '.csv'}
        href={
          'data:text/csv;charset=utf-8,' +
          encodeURIComponent(csv(data, station, series))
        }
      >
        Download selected table (CSV)
      </a>
    </>
  );
}

function PollutantAndHealthContext({ sources }) {
  const advisorySource = sources.cpcbhealth;
  const calculationSource = sources.cpcbaqi;
  const pollutantSource = sources.cpcbparticles;
  const advisories = [
    ['Good', '0–50', 'CPCB describes minimal expected health impact.'],
    ['Satisfactory', '51–100', 'Some sensitive people may experience minor breathing discomfort.'],
    ['Moderate', '101–200', 'People with lung or heart conditions, children and older adults may experience breathing discomfort.'],
    ['Poor', '201–300', 'Prolonged exposure may cause breathing discomfort.'],
    ['Very Poor', '301–400', 'Prolonged exposure may increase respiratory illness.'],
    ['Severe', '401 and above', 'CPCB describes respiratory effects even among healthy people.'],
  ];
  return (
    <section aria-labelledby="station-health-context">
      <h2 id="station-health-context">Pollutants and official health context</h2>
      <p>
        PM10 and PM2.5 are airborne particle size fractions, with aerodynamic diameters up to 10 µm
        and 2.5 µm. Their concentrations are reported here in µg/m³. PM10 and PM2.5 are separate
        measurements and should not be treated as interchangeable.
      </p>
      <p>
        Source: <a href={safeHttpUrl(pollutantSource.url)}>{pollutantSource.title}</a> · CPCB ·
        {' '}last checked {pollutantSource.checked}.
      </p>
      <p>
        CPCB’s general AQI health messages are context only. They do not diagnose an individual,
        describe these historical station values, or replace current official health advice.
      </p>
      <table>
        <caption>General health messages published with the National AQI categories</caption>
        <thead><tr><th scope="col">AQI category</th><th scope="col">Range</th><th scope="col">CPCB health context</th></tr></thead>
        <tbody>{advisories.map(([category, range, message]) => <tr key={category}><th scope="row">{category}</th><td>{range}</td><td>{message}</td></tr>)}</tbody>
      </table>
      <p>
        Health source: <a href={safeHttpUrl(advisorySource.url)}>{advisorySource.title}</a> · CPCB ·
        {' '}last checked {advisorySource.checked}. AQI requires its prescribed averaging periods and
        sufficient pollutant data. This historical PM10/PM2.5 table does not calculate an AQI.
      </p>
      <p>
        <a href={safeHttpUrl(calculationSource.url)}>{calculationSource.title}</a> · CPCB · last
        checked {calculationSource.checked}.
      </p>
    </section>
  );
}

function Directory({ data }) {
  const initial = { authority: '', area: '', pollutant: 'PM10' };
  const [filters, setFilters] = useState(initial);
  const [id, setId] = useState('');
  const matches = filterStations(data.stations, filters);
  const station = matches.find((s) => s.id === id) || matches[0];
  function picker(key, label, values) {
    return (
      <label>
        {label}
        <select
          value={filters[key]}
          onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}
        >
          {key !== 'pollutant' && <option value="">All</option>}
          {[...new Set(values)].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <>
      <div className="station-filters">
        {picker(
          'authority',
          'Authority',
          data.stations.map((s) => s.authority),
        )}
        {picker(
          'area',
          'Area',
          data.stations.map((s) => s.area),
        )}
        {picker('pollutant', 'Pollutant', ['PM10', 'PM2.5'])}
        <label>
          Station
          <select
            disabled={!station}
            value={station?.id ?? ''}
            onChange={(e) => setId(e.target.value)}
          >
            {matches.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button
        className="btn"
        onClick={() => {
          setFilters(initial);
          setId('');
        }}
      >
        Reset filters
      </button>
      <p role="status">
        {station
          ? matches.length +
            ' matching · ' +
            station.name +
            ' · ' +
            filters.pollutant
          : 'No matching stations.'}
      </p>
      {station && (
        <article className="card">
          <h2>{station.name}</h2>
          <p>
            {station.area} · {station.authority} · {station.type}
          </p>
          <p>Operation — {station.status}</p>
          <p>Location provenance — {station.locationNote}</p>
          <Readings
            data={data}
            station={station}
            series={station.series.find(
              (s) => s.pollutant === filters.pollutant,
            )}
          />
          <h3>Station history</h3>
          {station.history.length ? (
            station.history.map((event) => (
              <div key={event.kind + event.date}>
                <strong>
                  {event.kind} · {event.date}
                </strong>{' '}
                {event.note}
                <ul>
                  <Source item={data.sources[event.source]} />
                </ul>
              </div>
            ))
          ) : (
            <p>
              No station-specific calibration, maintenance, relocation or
              instrument change confirmed in this archive.
            </p>
          )}
        </article>
      )}
      <h2>Calibration and maintenance notices</h2>
      <p>
        Calibration checks an instrument against a reference. The Delhi tender
        requests maintenance and periodic recalibration for equipment under that
        contract. It does not confirm work at a listed site.
      </p>
      <ul>
        <Source item={data.sources.tender} />
      </ul>
      <h2>Dataset and station sources</h2>
      <p>
        Version {data.version} · Ingested {data.ingested}. Report a broken link
        without including personal information.
      </p>
      <ul>
        <Source item={data.sources.inventory} />
        <Source item={data.sources.assessment} />
      </ul>
      <PollutantAndHealthContext sources={data.sources} />
    </>
  );
}

export default function Explorer({ load = loadData }) {
  const [state, setState] = useState({ phase: 'loading' });
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    async function start() {
      setState({ phase: 'loading' });
      try {
        const data = parse(await load());
        if (active)
          setState({ phase: data.stations.length ? 'ready' : 'empty', data });
      } catch {
        if (active) setState({ phase: 'error' });
      }
    }
    start();
    return () => {
      active = false;
    };
  }, [load, attempt]);
  return (
    <section className="section air-stations" aria-labelledby="stations-title">
      <div className="container">
        <Link to="/learn">All learning tools</Link>
        <h1 id="stations-title">Air monitoring station data explorer</h1>
        <p>
          Delhi · Historical Diwali observations. PM10 and PM2.5 refer to
          different particle sizes. Traffic and residential sites can reflect
          different surroundings. Check station type, instrument changes and
          averaging periods before comparing. These readings cannot assess
          personal health.
        </p>
        {state.phase === 'ready' ? (
          <Directory data={state.data} />
        ) : (
          <>
            <p role="status">
              {
                {
                  loading: 'Loading stations…',
                  empty: 'No stations published.',
                  error:
                    'Source unavailable or conflicting data. Check the connection and retry.',
                }[state.phase]
              }
            </p>
            {state.phase !== 'loading' && (
              <button className="btn" onClick={() => retry(attempt + 1)}>
                Retry
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}
