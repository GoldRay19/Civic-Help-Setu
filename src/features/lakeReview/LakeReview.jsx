import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { safeHttpUrl } from '../../utils/safeContent';
import { validate, matches, parameters, missing, csv, day } from './model';
import './lake.css';

const loadArchive = async () => (await import('./records')).archive;
function Source({ item }) {
  const [now] = useState(Date.now);
  return (
    <div className="lake-source">
      {item.url ? (
        <a href={safeHttpUrl(item.url)} target="_blank" rel="noreferrer">
          {item.title} ↗
        </a>
      ) : (
        <strong>{item.title} · Source unavailable</strong>
      )}
      <p>
        Document date {item.date || 'unavailable'} · Publication and effective
        dates unconfirmed · Checked {item.checked}
      </p>
      {now - Date.parse(item.checked) > 90 * 86400000 && (
        <strong>Stale source — check for updates.</strong>
      )}
    </div>
  );
}

function Documents({ lake, kinds, sources }) {
  return kinds.map((kind) => {
    const items = lake.documents
      .filter((d) => d.kind === kind)
      .sort((a, b) => b.version - a.version);
    return items.length ? (
      items.map((d, i) => (
        <article key={kind + d.version}>
          <strong>
            {kind} v{d.version} · {d.date} {i ? '· Superseded' : ''}
          </strong>
          <p>{d.detail}</p>
          <Source item={sources[d.source]} />
        </article>
      ))
    ) : (
      <p key={kind}>{kind} document unavailable in this archive.</p>
    );
  });
}

function Project({ lake, sources, parameter }) {
  const gaps = missing(lake);
  const max = Math.max(1, ...lake.points.map((p) => p.values[parameter] ?? 0));
  return (
    <>
      <h3>
        {lake.name} Lake · {lake.reference}
      </h3>
      <p>
        {lake.jurisdiction} · {lake.basin} basin · {lake.authority} (as
        reported). OA is the tribunal case reference.
      </p>
      <Source item={sources[lake.source]} />
      <h3>Restoration phases</h3>
      <ol>
        {lake.phases.map((p, i) => (
          <li key={i}>
            <strong>
              {p.date} · {p.title}
            </strong>{' '}
            — {p.detail}{' '}
            {sources[p.source].url ? (
              <a href={safeHttpUrl(sources[p.source].url)}>Evidence</a>
            ) : (
              'Source unavailable'
            )}
          </li>
        ))}
      </ol>
      {[...new Set(lake.phases.map((p) => p.source))]
        .filter((id) => id !== lake.source)
        .map((id) => (
          <Source key={id} item={sources[id]} />
        ))}
      <Documents
        lake={lake}
        kinds={['Tender', 'Work order', 'Approved plan', 'Completion']}
        sources={sources}
      />
      <h3>Measured results · {parameters[parameter]}</h3>
      <p>
        Sampling window shown for the campaign. Individual collection days are
        unconfirmed.
      </p>
      <table>
        <caption>
          Bar length compares reported values for the selected parameter only.
        </caption>
        <thead>
          <tr>
            <th scope="col">Point and sampling window</th>
            <th scope="col">{parameters[parameter]}</th>
          </tr>
        </thead>
        <tbody>
          {lake.points.map((p) => (
            <tr key={p.point + p.start}>
              <th scope="row">
                {p.point}
                <br />
                {p.start} to {p.end}
                <br />
                Lab — {p.lab || 'Unconfirmed'}
              </th>
              <td>
                {p.values[parameter] ?? 'Missing'}
                {p.values[parameter] != null && (
                  <span
                    aria-hidden="true"
                    className="lake-bar"
                    style={{ width: (p.values[parameter] / max) * 100 + '%' }}
                  />
                )}
                <Source item={sources[p.source]} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {gaps.length > 0 && (
        <p>
          <strong>Review missing months — {gaps.join(', ')}</strong>. No sample
          indexed in these months of our review window. No official sampling
          schedule inferred.
        </p>
      )}
      <h3>Target standards</h3>
      <Documents lake={lake} kinds={['Target']} sources={sources} />
      <h3>How to read this</h3>
      <p>
        pH describes acidity. Conductivity measures how easily water carries
        electricity. Channel and inlet samples cannot establish lake-wide
        conditions or recreational safety.
      </p>
      <h3>Community consultation history</h3>
      <Documents lake={lake} kinds={['Notice', 'Response']} sources={sources} />
    </>
  );
}

function Observation({ lake, route }) {
  const [category, setCategory] = useState('Visible dumping');
  const [date, setDate] = useState('');
  const [prepared, setPrepared] = useState(false);
  const today = new Date().toLocaleDateString('sv-SE', {
    timeZone: 'Asia/Kolkata',
  });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setPrepared(day(date) && date <= today);
      }}
    >
      <h3>Prepare a private observation</h3>
      <p>
        Use only what you saw. This draft stays on screen and is cleared when
        you change lakes or leave. No information is sent.
      </p>
      <label>
        Observed issue
        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPrepared(false);
          }}
        >
          <option>Visible dumping</option>
          <option>Access issue</option>
        </select>
      </label>
      <label>
        Date observed
        <input
          type="date"
          required
          max={today}
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setPrepared(false);
          }}
        />
      </label>
      <button className="btn">Prepare report</button>
      <div role="status">
        {prepared && (
          <>
            <p>
              Unverified observation · {lake.name} Lake · {date} · {category}.
              Please check the site and confirm the responsible office.
            </p>
            <p>
              Review this wording and submit it yourself through Karnataka’s
              grievance portal. Confirm whether {lake.authority} or the
              municipality now manages the site. The link opens a new tab.
            </p>
            <Source item={route} />
          </>
        )}
      </div>
    </form>
  );
}

function Directory({ data }) {
  const [q, setQ] = useState('');
  const [id, setId] = useState('');
  const [parameter, setParameter] = useState('ph');
  const first = useRef(null);
  useEffect(() => {
    first.current.focus();
  }, []);
  const rows = matches(data.lakes, q);
  const lake = rows.find((r) => r.id === id) || rows[0];
  const report = lake && (
    <Project lake={lake} sources={data.sources} parameter={parameter} />
  );
  function print() {
    document.body.classList.add('printing-lake');
    try {
      window.print();
    } finally {
      document.body.classList.remove('printing-lake');
    }
  }
  return (
    <>
      <label>
        Search lake, authority, basin or case reference
        <input
          type="search"
          ref={first}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </label>
      <p role="status">
        {rows.length
          ? rows.length + ' matching · ' + lake.name
          : 'No matching lakes.'}
      </p>
      <button
        className="btn"
        onClick={() => {
          setQ('');
          setId('');
          setParameter('ph');
        }}
      >
        Reset filters
      </button>
      {lake && (
        <>
          <label>
            Lake
            <select value={lake.id} onChange={(e) => setId(e.target.value)}>
              {rows.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Chart parameter
            <select
              value={parameter}
              onChange={(e) => setParameter(e.target.value)}
            >
              {Object.entries(parameters).map(([key, title]) => (
                <option key={key} value={key}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          {report}
          <a
            download={lake.id + '.csv'}
            href={
              'data:text/csv;charset=utf-8,' +
              encodeURIComponent(csv(lake, data.sources))
            }
          >
            Download all measurements (CSV)
          </a>
          <button className="btn" onClick={print}>
            Print lake summary
          </button>
          {createPortal(
            <div className="lake-print">{report}</div>,
            document.body,
          )}
          <Observation
            key={lake.id}
            lake={lake}
            route={data.sources.grievance}
          />
        </>
      )}
    </>
  );
}

export default function LakeReview({ offline, load = loadArchive }) {
  const [state, setState] = useState({ phase: 'idle' });
  async function open() {
    setState({ phase: 'loading' });
    try {
      const data = validate(await load());
      setState({ phase: data.lakes.length ? 'ready' : 'empty', data });
    } catch {
      setState({ phase: 'error' });
    }
  }
  return (
    <section className="glass-panel lake-review" aria-labelledby="lake-title">
      <h2 id="lake-title">Urban lake rejuvenation records</h2>
      <p>
        Explore historical Bengaluru project records and water measurements.
        Source links lead to external government sites.
      </p>
      <div role="status">
        {offline && 'Offline. Uncached documents may be unavailable. '}
        {
          {
            loading: 'Loading lake records…',
            empty: 'No lake records available.',
            error:
              'Unable to load records. Sources may be invalid or conflicting.',
          }[state.phase]
        }
      </div>
      {state.phase === 'ready' ? (
        <Directory data={state.data} />
      ) : (
        <button
          className="btn"
          disabled={state.phase === 'loading'}
          onClick={open}
        >
          {state.phase === 'idle' ? 'Explore lake projects' : 'Retry'}
        </button>
      )}
    </section>
  );
}
