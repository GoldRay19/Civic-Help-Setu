import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { authorities, filter, parse, status, stale, services } from './model';
import './directory.css';
const fetchRows = async () => (await import('./records')).default;
function Report({ site, office }) {
  const [issue, setIssue] = useState('');
  return (
    <details>
      <summary>Report closure or access problems</summary>
      <label>
        What did you observe?
        <select value={issue} onChange={(e) => setIssue(e.target.value)}>
          <option value="">Select an observation</option>
          <option>Appeared closed</option>
          <option>Entrance inaccessible</option>
          <option>Essential supplies missing</option>
        </select>
      </label>
      <div role="status">
        {issue && (
          <>
            <p>Community observation · unverified</p>
            <p>
              {site.name}, {site.district} — {issue}. Please check and suggest
              an accessible alternative.
            </p>
            <p>
              Tell the operator when you visited. Leave out names, photos and
              personal details. Ask for a reference. Nothing has been submitted.
            </p>
            <a href={'tel:' + office.phone}>
              Call {office.name} · {office.phone}
            </a>
          </>
        )}
      </div>
    </details>
  );
}
function Card({ site, hindi }) {
  const office = authorities[site.owner],
    notice = site.history.at(-1);
  return (
    <article className="card">
      <h2 lang={hindi ? 'hi' : 'en'}>{hindi ? site.hi : site.name}</h2>
      <p>
        {site.district} · {site.id}
      </p>
      <strong>{status(notice)}</strong>
      <p>
        {office.name} · {office.label}{' '}
        <a href={'tel:' + office.phone}>{office.phone}</a>
      </p>
      <a href={office.url}>{office.edition}</a> · Contact checked{' '}
      {office.checked}{' '}
      {stale(office.checked) && ' · Stale contact — check the linked directory'}
      {site.owner === 'delhi' && (
        <p>
          <a href="https://delhishelterboard.in/main/wp-content/uploads/2026/04/Annexure-35th-Board.pdf#page=62">
            Delhi board papers, p. 62
          </a>{' '}
          describe year-round, round-the-clock service across the programme.
          Confirm this location separately.
        </p>
      )}
      <p>
        Published capacity ·{' '}
        {site.capacity ? site.capacity + ' places (revised)' : 'unknown'}.
        Current vacancies unknown.
      </p>
      <p lang={hindi ? 'hi' : 'en'}>
        {hindi
          ? 'जाने से पहले फ़ोन पर समय, सही प्रवेश द्वार, बुज़ुर्गों और दिव्यांग लोगों के लिए रैंप, लिफ़्ट और सुलभ शौचालय की पुष्टि करें।'
          : 'Before travelling, call for hours and the exact entrance. Ask about access for older people and disabled visitors.'}
      </p>
      <p>
        Unverified at this site ·{' '}
        {services
          .filter(
            (item) =>
              !notice.features?.includes(item) ||
              !status(notice).startsWith('Within'),
          )
          .join(', ') || 'Confirm all services before travel'}
      </p>
      <h3>Seasonal notices and corrections</h3>
      <ol>
        {site.history.map((n, i) => (
          <li key={i}>
            {n.type} · Published {n.published || 'date unknown'} · Effective{' '}
            {n.start || 'date unknown'} to {n.end || 'date unknown'} · Checked{' '}
            {n.checked}
            <p>{n.note}</p>
            {n.features?.length > 0 && (
              <p>Listed in this notice only · {n.features.join(', ')}</p>
            )}
            {n.type === 'unavailable' ? (
              'Source unavailable'
            ) : (
              <a href={n.url}>Official record · {site.id}</a>
            )}
          </li>
        ))}
      </ol>
      <Report site={site} office={office} />
      <button
        className="btn"
        onClick={(e) => {
          const card = e.currentTarget.closest('article');
          card.classList.add('print-site');
          try {
            window.print();
          } finally {
            card.classList.remove('print-site');
          }
        }}
      >
        Print contact card
      </button>
    </article>
  );
}
export default function Directory({ load = fetchRows }) {
  const [rows, setRows] = useState(null),
    [attempt, retry] = useState(0);
  const [owner, setOwner] = useState(''),
    [district, setDistrict] = useState(''),
    [lang, setLang] = useState('en');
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
  const results = filter(rows || [], owner, district);
  return (
    <div className="section cold-directory">
      <div className="container">
        <Link to="/learn">Back to Learn</Link>
        <h1>Cold wave shelters</h1>
        <p>
          Selected Delhi and Chandigarh records. Call before travelling.
          Seasonal sites may have closed. No live bed or supply information.
        </p>
        <p>
          Emergency in India · <a href="tel:112">Call 112</a> ·{' '}
          <a href="https://portal.chandigarhpolice.gov.in/Public/Home/EmergencyContacts">
            Emergency response guide
          </a>
        </p>
        <div className="cold-fields">
          <label>
            Directions
            <select value={lang} onChange={(e) => setLang(e.target.value)}>
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
            </select>
          </label>
          <label>
            District
            <select
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
            >
              <option value="">All districts</option>
              {Object.values(authorities)
                .flatMap((a) => a.districts)
                .map((d) => (
                  <option key={d}>{d}</option>
                ))}
            </select>
          </label>
          <label>
            Authority
            <select value={owner} onChange={(e) => setOwner(e.target.value)}>
              <option value="">All authorities</option>
              {Object.entries(authorities).map(([id, a]) => (
                <option key={id} value={id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          className="btn"
          onClick={() => {
            setOwner('');
            setDistrict('');
          }}
        >
          Reset filters
        </button>
        {rows === false ? (
          <div role="alert">
            Shelter records unavailable.{' '}
            <button
              onClick={() => {
                setRows(null);
                retry(attempt + 1);
              }}
            >
              Retry
            </button>
          </div>
        ) : (
          <p role="status">
            {rows === null
              ? 'Loading shelters…'
              : results.length
                ? results.length + ' listed locations'
                : 'No matching locations. Try resetting the filters.'}
          </p>
        )}
        <div className="cold-results">
          {results.map((site) => (
            <Card key={site.id} site={site} hindi={lang === 'hi'} />
          ))}
        </div>
      </div>
    </div>
  );
}
