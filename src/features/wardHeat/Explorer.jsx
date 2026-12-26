import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { regions, parse, matches, flags } from './model';
import './heat.css';
const loadIndex = async () => (await import('./data')).default;
const health = 'https://www.ncdc.mohfw.gov.in/uploads/pdf/heat2.pdf';
const guides = [
  {
    title: ['Schools', 'विद्यालय'],
    url: 'https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=1824489&lang=2&reg=48',
    source: 'Ministry of Education · India · 11 May 2022',
    steps: [
      ['Keep assemblies short and under cover.', 'सभा छोटी रखें और छाया में करें।'],
      [
        'Provide safe drinking water at several points.',
        'कई स्थानों पर सुरक्षित पेयजल रखें।',
      ],
    ],
  },
  {
    title: ['Outdoor workers', 'बाहर काम करने वाले'],
    url: health,
    source: 'NCDC · India · 13 May 2026 update',
    steps: [
      [
        'Discuss moving outdoor work to mornings or evenings.',
        'सुबह या शाम को बाहर काम करने पर चर्चा करें।',
      ],
      [
        'Arrange water and breaks in the shade.',
        'पानी और छाया में विश्राम की व्यवस्था करें।',
      ],
    ],
  },
  {
    title: ['Community groups', 'सामुदायिक समूह'],
    url: health,
    source: 'NCDC · India · 13 May 2026 update',
    steps: [
      ['Share official weather advisories.', 'आधिकारिक मौसम सलाह साझा करें।'],
      [
        'Coordinate drinking water and shaded breaks for workers.',
        'कामगारों के लिए पेयजल और छाया में आराम की व्यवस्था करें।',
      ],
    ],
  },
];
function Checklist({ lang }) {
  const [group, choose] = useState(0);
  const [done, set] = useState([]);
  const guide = guides[group];
  return (
    <section className="card heat-check">
      <h2>{['Preparedness card', 'तैयारी कार्ड'][lang]}</h2>
      <label>
        {['Audience', 'समूह'][lang]}
        <select
          value={group}
          onChange={(e) => {
            choose(Number(e.target.value));
            set([]);
          }}
        >
          {guides.map((g, i) => (
            <option key={i} value={i}>
              {g.title[lang]}
            </option>
          ))}
        </select>
      </label>
      {guide.steps.map((step, i) => (
        <label key={i}>
          <input
            type="checkbox"
            checked={done.includes(i)}
            onChange={(e) =>
              set(e.target.checked ? [...done, i] : done.filter((v) => v !== i))
            }
          />{' '}
          {step[lang]}
        </label>
      ))}
      <p role="status">
        {done.length} / {guide.steps.length} {['checked', 'पूरे'][lang]}
      </p>
      <p lang="en">
        <a href={guide.url}>{guide.source}</a> · Checked 26 Dec 2026 · Guidance
        only, no live alert or confirmed effective period.
      </p>
      <button className="btn" onClick={() => window.print()}>
        {['Print card', 'कार्ड छापें'][lang]}
      </button>
    </section>
  );
}
function Entry({ row, lang }) {
  const region = regions[row.region];
  return (
    <article className="card">
      <h3>
        {region.city} · {row.kind}
      </h3>
      <p>
        {region.district} · {row.ward} · {region.authority}
      </p>
      {row.history
        .slice()
        .reverse()
        .map((v, i) => {
          const warnings = flags(row.kind, v);
          return (
            <div key={i} className="heat-version">
              <strong>
                {i ? 'Earlier record' : 'Latest indexed record'} · {v.state}
              </strong>
              <h4>
                {v.state === 'unavailable' ? (
                  v.title
                ) : (
                  <a href={v.url}>{v.title}</a>
                )}
              </h4>
              {warnings.length > 0 && (
                <p className="heat-warning">{warnings.join(' · ')}</p>
              )}
              <p lang={lang ? 'hi' : 'en'}>{v.summary[lang]}</p>
              {v.survey && v.phase && (
                <p>
                  Check the dates with the authority. The{' '}
                  <a href={v.survey}>ward survey passage</a> uses March–June and
                  the <a href={v.phase}>response phase</a> uses March–July.
                  Neither sets facility hours.
                </p>
              )}
              {row.kind === 'Cooling station' && (
                <dl>
                  {Object.entries({
                    hours: 'Hours',
                    access: 'Accessibility',
                    water: 'Drinking water',
                  }).map(([key, title]) => (
                    <div key={key}>
                      <dt>{title}</dt>
                      <dd>
                        {i || warnings.length || !v[key]
                          ? 'Unconfirmed'
                          : v[key]}{' '}
                        · Checked {v.checked}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              <p>
                Published {v.published || 'date unknown'} · Effective from{' '}
                {v.start || 'unknown'} to {v.end || 'unknown'} · Last checked{' '}
                {v.checked}
              </p>
            </div>
          );
        })}
    </article>
  );
}
function Index({ load, lang }) {
  const [rows, setRows] = useState(null);
  const [filters, set] = useState({});
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(load)
      .then(parse)
      .then((data) => {
        if (active) setRows(data);
      })
      .catch(() => {
        if (active) setRows(false);
      });
    return () => {
      active = false;
    };
  }, [load, attempt]);
  if (rows === null) return <p role="status">Loading published records…</p>;
  if (!rows)
    return (
      <div role="alert">
        Directory unavailable. Use the official guidance above.{' '}
        <button
          onClick={() => {
            setRows(null);
            retry(attempt + 1);
          }}
        >
          Retry
        </button>
      </div>
    );
  const results = rows.filter((r) => matches(r, filters));
  return (
    <section>
      <h2>Plan and facility records</h2>
      <div className="heat-filters">
        {Object.entries({
          city: 'City',
          district: 'District',
          authority: 'Authority',
          ward: 'Ward coverage',
          kind: 'Record type',
        }).map(([key, label]) => (
          <label key={key}>
            {label}
            <select
              value={filters[key] || ''}
              onChange={(e) => set({ ...filters, [key]: e.target.value })}
            >
              <option value="">All</option>
              {[...new Set(rows.map((r) => regions[r.region][key] ?? r[key]))]
                .sort()
                .map((value) => (
                  <option key={value}>{value}</option>
                ))}
            </select>
          </label>
        ))}
      </div>
      <button onClick={() => set({})}>Reset filters</button>
      <p role="status">
        {results.length
          ? results.length + ' records · all filters must match'
          : 'No matching records. Reset filters or check with your municipality.'}
      </p>
      {results.map((row) => (
        <Entry key={row.id} row={row} lang={lang} />
      ))}
    </section>
  );
}
export default function Explorer({ load = loadIndex }) {
  const [lang, change] = useState(0);
  return (
    <div className="section ward-heat">
      <div className="container">
        <Link to="/learn">Back to Learn</Link>
        <h1>Heat action plans and cooling facilities</h1>
        <label>
          Summary language
          <select value={lang} onChange={(e) => change(Number(e.target.value))}>
            <option value="0">English</option>
            <option value="1">हिन्दी</option>
          </select>
        </label>
        <p lang={lang ? 'hi' : 'en'}>
          {lang
            ? 'ये मौसमी योजनाएँ हैं। वर्तमान चेतावनी आधिकारिक पोर्टल पर देखें। जाने से पहले सुविधा की पुष्टि करें। हिंदी सारांश अनौपचारिक हैं।'
            : 'Seasonal plans describe intended measures. Check current alerts separately and confirm services before travel. These summaries are unofficial.'}
        </p>
        <p>
          <a href="https://sachet.ndma.gov.in/">NDMA emergency alerts</a> ·{' '}
          <a href={health}>National heat health advisory</a>
        </p>
        <div lang={lang ? 'hi' : 'en'}>
          <Checklist lang={lang} />
        </div>
        <Index load={load} lang={lang} />
      </div>
    </div>
  );
}
