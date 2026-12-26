import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { areas, districts, matches, parse, stale } from './model';
import './notices.css';

const loadIndex = async () => (await import('./records')).default;
const checks = [
  [
    'Find the original dated order on the issuing office’s website.',
    'जारी करने वाले कार्यालय की वेबसाइट पर तारीख वाला मूल आदेश खोजें।',
  ],
  [
    'Match district, school code, classes and shifts. Names may repeat.',
    'जिला, स्कूल कोड, कक्षा और पाली मिलाएँ। नाम एक जैसे हो सकते हैं।',
  ],
  [
    'Check the effective dates and whether it says close or reopen.',
    'लागू तारीख और बंद करने या फिर खोलने का निर्देश देखें।',
  ],
  [
    'Look for corrections or cancellations and confirm with the school before forwarding the official link.',
    'बदलाव या रद्द होने की सूचना देखें और आधिकारिक लिंक भेजने से पहले स्कूल से पुष्टि करें।',
  ],
];
function Checklist({ lang }) {
  const [format, setFormat] = useState('Screenshot');
  const [done, setDone] = useState([]);
  return (
    <section className="card school-check">
      <h2>Check a forwarded notice</h2>
      <label>
        Message format
        <select
          value={format}
          onChange={(e) => {
            setFormat(e.target.value);
            setDone([]);
          }}
        >
          {['Screenshot', 'Social post', 'Forwarded link'].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <p role="status">
        {done.length}/4 ·{' '}
        {!done.includes(0)
          ? format + ' unverified — original source missing or unchecked.'
          : 'Personal checklist only. Confirm with the issuing office.'}
      </p>
      {checks.map((c, i) => (
        <label key={i} lang={lang ? 'hi' : 'en'}>
          <input
            type="checkbox"
            checked={done.includes(i)}
            onChange={(e) =>
              setDone(
                e.target.checked ? [...done, i] : done.filter((x) => x !== i),
              )
            }
          />{' '}
          {c[lang]}
        </label>
      ))}
      <button className="btn" onClick={() => window.print()}>
        Print school checklist
      </button>
    </section>
  );
}
function Timeline({ record, lang }) {
  return (
    <article className="card">
      <h3>
        {record.kind} · {areas[record.area]}
      </h3>
      <p>
        {record.authority} · {record.id} {record.schoolId}
      </p>
      <ol>
        {record.history.map((v) => (
          <li key={v.version}>
            <strong>
              Version {v.version} · {v.status}
              {v.version !== record.version ? ' · earlier version' : ''}
            </strong>
            {stale(v) && (
              <p>Stale or inconsistent review date — verify again.</p>
            )}
            {v.secondary && (
              <p>Secondary report only · original order unavailable</p>
            )}
            <p lang={lang ? 'hi' : 'en'}>{v.summary[lang]}</p>
            <p>
              Published {v.published || 'date unknown'} ·{' '}
              {v.time || 'time unspecified'} · Effective{' '}
              {v.effective || 'date unknown'}
            </p>
            {v.status !== 'unavailable' && (
              <a href={v.url}>
                Read source for {v.id} v{v.version}
              </a>
            )}{' '}
            · Last checked {v.checked}
          </li>
        ))}
      </ol>
    </article>
  );
}
function Archive({ load, lang }) {
  const [records, setRecords] = useState(null);
  const [attempt, retry] = useState(0);
  const [filters, set] = useState({});
  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(load)
      .then(parse)
      .then((data) => {
        if (active) setRecords(data);
      })
      .catch(() => {
        if (active) setRecords(false);
      });
    return () => {
      active = false;
    };
  }, [load, attempt]);
  if (records === null) return <p role="status">Loading notices…</p>;
  if (!records)
    return (
      <div role="alert">
        Notice index unavailable. Use the official links above.{' '}
        <button
          onClick={() => {
            setRecords(null);
            retry(attempt + 1);
          }}
        >
          Retry
        </button>
      </div>
    );
  const field = (k) => ({
    value: filters[k] || '',
    onChange: (e) => set({ ...filters, [k]: e.target.value }),
  });
  const invalid = filters.from && filters.to && filters.from > filters.to;
  const results = records.filter((r) => matches(r, filters));
  return (
    <section>
      <h2>Source archive</h2>
      <p>
        Selected districts only. Wider regional sources are included. Date
        ranges include both days and show the full history of matching notices.
        Undated sources appear without date filters.
      </p>
      <div className="notice-grid">
        <label>
          District
          <select {...field('district')}>
            <option value="">All districts</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {areas[d]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Authority
          <select {...field('authority')}>
            <option value="">All authorities</option>
            {[
              ...new Set(
                records.flatMap((r) => r.history.map((v) => v.authority)),
              ),
            ].map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <label>
          Published from
          <input type="date" {...field('from')} />
        </label>
        <label>
          Published through
          <input type="date" {...field('to')} />
        </label>
      </div>
      <button className="btn" onClick={() => set({})}>
        Reset filters
      </button>
      <p role="status">
        {invalid
          ? 'Start date must come first.'
          : results.length
            ? results.length +
              ' records · historical examples and guidance only'
            : 'No matching notices. This gives no information about school status.'}
      </p>
      {!invalid &&
        results.map((r) => <Timeline key={r.id} record={r} lang={lang} />)}
    </section>
  );
}
export default function Explorer({ load = loadIndex }) {
  const [lang, change] = useState(0);
  return (
    <div className="section lightning-hub">
      <div className="container">
        <Link to="/learn">Back to Learn</Link>
        <h1>Lightning safety and school notices</h1>
        <p lang={lang ? 'hi' : 'en'}>
          {lang
            ? 'यह लाइव चेतावनी नहीं है। मौसम की चेतावनी से स्कूल बंद या खुलने की पुष्टि नहीं होती। स्कूल और स्थानीय प्रशासन से जाँचें।'
            : 'This archive gives no live alerts or forecasts. A weather warning cannot confirm a closure or reopening. Check with your school and district office.'}
        </p>
        <label>
          Summary language
          <select value={lang} onChange={(e) => change(Number(e.target.value))}>
            <option value="0">English</option>
            <option value="1">हिन्दी</option>
          </select>
        </label>
        <p>
          <a href="https://mausam.imd.gov.in/responsive/districtWiseNowcastGIS.php">
            IMD district warnings
          </a>{' '}
          · <a href="https://sachet.ndma.gov.in/">NDMA alerts</a> ·{' '}
          <a href="https://eastkhasihills.gov.in/">
            East Khasi Hills administration
          </a>
        </p>
        <p>
          <a href="https://mausam.imd.gov.in/Forecast/marquee_data/12.%20National%20Bulletin%20No%2012-02Nov2026_0530IST.pdf#page=14">
            IMD warning key (2 November 2026, p. 14)
          </a>{' '}
          · Yellow / Watch — stay aware. Orange / Alert — prepare to act. Red /
          Warning — take action.
        </p>
        <Checklist lang={lang} />
        <Archive load={load} lang={lang} />
      </div>
    </div>
  );
}
