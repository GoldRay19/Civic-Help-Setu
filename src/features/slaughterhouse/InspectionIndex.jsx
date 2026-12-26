import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { filter, parse } from './model';
import './inspection.css';

const loadArchive = async () => (await import('./records')).default;
function Citation({ item }) {
  const issue = new URLSearchParams({
    title: 'Review inspection reference — ' + item.title,
    body: 'Describe the document problem only. Exclude personal or facility security information.',
  });
  return (
    <div className="inspection-source">
      {item.url ? (
        <a href={item.url} target="_blank" rel="noreferrer">
          {item.title} ↗
        </a>
      ) : (
        <strong>Source unavailable — {item.title}</strong>
      )}
      <p>
        {item.scope} · Document {item.dated || 'date unavailable'} · Published{' '}
        {item.published || 'date unavailable'} · Effective{' '}
        {item.effective || 'date unavailable'} · Checked {item.checked}
      </p>
      {item.stale && <strong>Stale source — verify before use. </strong>}
      <a
        className="inspection-issue"
        href={
          'https://github.com/GoldRay19/Civic-Help-Setu/issues/new?' + issue
        }
      >
        Report broken link to editors (public GitHub issue)
      </a>
    </div>
  );
}
function Directory({ data }) {
  const [query, setQuery] = useState('');
  const [id, setId] = useState('');
  const [lang, setLang] = useState('en');
  const [kind, setKind] = useState('');
  const first = useRef(null);
  useEffect(() => {
    first.current.focus();
  }, []);
  const results = filter(data.facilities, query);
  const facility = results.find((r) => r.id === id) || results[0];
  const records =
    facility?.records.filter((r) => !kind || r.kind === kind) || [];
  const sources = data.sources;
  function print() {
    document.body.classList.add('printing-inspections');
    try {
      window.print();
    } finally {
      document.body.classList.remove('printing-inspections');
    }
  }
  function entry(r) {
    return (
      <>
        <p lang={lang}>{r[lang]}</p>
        <Citation item={sources[r.ref]} />
      </>
    );
  }
  const summary = facility && (
    <>
      <h3>
        {facility.name} · {facility.scope}
      </h3>
      <p>
        {facility.authority} · {facility.department}
      </p>
      <p lang={lang}>
        {lang === 'hi'
          ? 'ये अनौपचारिक सारांश हैं। निरीक्षण में भाग लेने से स्वामित्व या वर्तमान अनुपालन सिद्ध नहीं होता।'
          : 'Independent summaries of published records. Municipal participation does not establish ownership or current compliance.'}
      </p>
      <Citation item={sources[facility.metadata]} />
      <p>
        Inspection years reviewed — {facility.years.join(', ')}.{' '}
        {facility.gaps.length
          ? 'Missing from archive — ' +
            facility.gaps.join(', ') +
            '. Flag for editorial review.'
          : 'A visit is referenced in each selected year.'}{' '}
        No reporting schedule inferred.
      </p>
      {records.map((r) => (
        <article key={r.id}>
          <h4>
            {r.kind} · {r.date || 'Date unavailable'} · v{r.version}
          </h4>
          {entry(r)}
          {r.history.map((old) => (
            <details key={old.version}>
              <summary>
                Superseded · v{old.version} · {old.date || 'Date unavailable'}
              </summary>
              {entry(old)}
            </details>
          ))}
        </article>
      ))}
      {!records.length && <p>No indexed records for this category.</p>}
      <h3>Resident complaints</h3>
      <p lang={lang}>
        {lang === 'hi'
          ? 'सफाई के लिए नगर निगम और अपशिष्ट जल प्रदूषण के लिए प्रदूषण बोर्ड से संपर्क करें। शिकायत आधिकारिक निष्कर्ष नहीं है।'
          : 'For sanitation, contact the municipal corporation. For wastewater pollution, use the pollution authority guidance. Describe only what you observed. A complaint is an unverified report.'}
      </p>
      <h4>Sanitation</h4>
      <Citation item={sources[facility.sanitation]} />
      <h4>Environmental concerns</h4>
      <Citation item={sources[facility.environment]} />
    </>
  );
  return (
    <>
      <label>
        Search facility, local authority or department
        <input
          ref={first}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <label>
        Facility
        <select
          disabled={!facility}
          value={facility?.id || ''}
          onChange={(e) => setId(e.target.value)}
        >
          {results.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Category
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">All categories</option>
          {[
            ...new Set(
              data.facilities.flatMap((f) => f.records.map((r) => r.kind)),
            ),
          ].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <label>
        Summary language
        <select value={lang} onChange={(e) => setLang(e.target.value)}>
          <option value="en">English</option>
          <option value="hi" lang="hi">
            हिन्दी
          </option>
        </select>
      </label>
      <button
        className="btn"
        onClick={() => {
          setId('');
          setQuery('');
          setKind('');
        }}
      >
        Reset filters
      </button>
      <p role="status">
        {facility
          ? facility.name +
            ' · ' +
            records.length +
            ' records · ' +
            (lang === 'hi' ? 'हिन्दी' : 'English')
          : 'No matching facilities.'}
      </p>
      {facility && (
        <>
          <button className="btn" onClick={print}>
            Print selected references
          </button>
          <details>
            <summary>Waste terminology / शब्दावली</summary>
            <p lang={lang}>
              {lang === 'hi'
                ? 'अपशिष्ट जल — काम से निकला गंदा पानी। ईटीपी — अपशिष्ट जल शोधन संयंत्र। वायु संचार — पानी में हवा मिलाना। निस्यंदन — कण छानना।'
                : 'Effluent means wastewater. An ETP is an effluent treatment plant. Aeration adds air to water. Filtration removes particles.'}
            </p>
          </details>
          {summary}
          {createPortal(
            <div className="inspection-print">{summary}</div>,
            document.body,
          )}
        </>
      )}
    </>
  );
}
export default function InspectionIndex({ load = loadArchive }) {
  const [state, setState] = useState({ phase: 'idle' });
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener('offline', update);
    window.addEventListener('online', update);
    return () => {
      window.removeEventListener('offline', update);
      window.removeEventListener('online', update);
    };
  }, []);
  async function open() {
    setState({ phase: 'loading' });
    try {
      const data = parse(await load());
      setState({ phase: data.facilities.length ? 'ready' : 'empty', data });
    } catch {
      setState({ phase: 'error' });
    }
  }
  return (
    <section
      className="ng-panel inspection-index"
      aria-labelledby="inspection-title"
    >
      <h2 id="inspection-title">Waste treatment and inspection reports</h2>
      <p>
        Browse historical records and national checklists. Official links open
        in a new tab. Nothing is filed here.
      </p>
      <div role="status">
        {offline && 'Offline. External documents may be unavailable. '}
        {
          {
            loading: 'Loading inspection records…',
            error: 'Unable to retrieve records or resolve conflicting data.',
            empty: 'No facilities indexed.',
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
          {state.phase === 'idle' ? 'Browse inspection records' : 'Retry'}
        </button>
      )}
    </section>
  );
}
