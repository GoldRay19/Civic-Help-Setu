import { useRef, useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { istDay } from '../../services/issue2356ScholarshipAlertService';
import { jurisdictions, citation } from './catalog';
import { translator } from './copy';
import { Directory } from './Directory';
import { records, useReviews } from './reviews';
import {
  amounts, buildSummary, documents, eventText, nextSteps, origins, readInventory, reconcile, stages, updateEvents,
} from './plan';
import './planner.css';

const blank = { stage: 'received', day: '', parcel: '', origin: 'personal', source: '' };
const districts = [...new Set(records.filter(r => r.kind === 'notice' || r.kind === 'award')
  .map(r => jurisdictions[r.office].area))];

function Timeline({ events, setEvents, sources, t }) {
  const [draft, setDraft] = useState(blank);
  const [error, setError] = useState(false);
  const first = useRef(null);
  const field = key => ({
    value: draft[key],
    onChange: e => { setDraft({ ...draft, [key]: e.target.value }); setError(false); },
  });
  function select(row) {
    setDraft(row);
    setError(false);
    first.current.focus();
  }
  function submit(e) {
    e.preventDefault();
    const updated = updateEvents(events, draft, sources);
    if (!updated) return setError(true);
    setEvents(updated);
    select(blank);
  }
  return <section aria-labelledby="la-events">
    <h2 id="la-events">{t('timeline')}</h2>
    <p>{t('personalOnly')}</p>
    <form autoComplete="off" onSubmit={submit}>
      <div className="la-grid">
        <label>{t('stage')}<select ref={first} {...field('stage')}>
          {stages.map(k => <option value={k} key={k}>{t(k)}</option>)}
        </select></label>
        <label>{t('day')}<input required type="date" {...field('day')} /></label>
        <label>{t('parcel')}<input maxLength={3} {...field('parcel')} /></label>
        <label>{t('origin')}<select {...field('origin')}>
          {origins.map(k => <option value={k} key={k}>{t(k)}</option>)}
        </select></label>
        <label>{t('source')}<select {...field('source')}>
          <option value="">{t('noLink')}</option>
          {sources.map(r => <option value={r.id} key={r.id}>{r.title}</option>)}
        </select></label>
      </div>
      <button type="submit">{t(draft.id ? 'save' : 'add')}</button>
      {draft.id && <button type="button" onClick={() => select(blank)}>{t('cancel')}</button>}
      {error && <p role="alert">{t('eventError')}</p>}
    </form>
    <p role="status">{events.length ? t('count') + ' · ' + events.length : t('empty')}</p>
    <ol>{events.map((row, index) => <li key={row.id}>
      {eventText(row, sources, t)}
      <div>
        <button aria-label={t('edit') + ' ' + (index + 1)} onClick={() => select(row)}>{t('edit')}</button>
        <button aria-label={t('remove') + ' ' + (index + 1)} onClick={() => {
          setEvents(events.filter(e => e.id !== row.id));
          select(blank);
        }}>{t('remove')}</button>
      </div>
    </li>)}</ol>
  </section>;
}

function Inventory({ t, ready, setReady }) {
  const [message, setMessage] = useState('');
  async function read(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setMessage('busy');
    try {
      const keys = await readInventory(file);
      setReady(old => [...new Set([...old, ...keys])]);
      setMessage('imported');
    } catch { setMessage('fileError'); }
  }
  return <section aria-labelledby="la-docs">
    <h2 id="la-docs">{t('inventory')}</h2>
    <p>{t('evidenceHelp')}</p>
    <div className="la-grid">{documents.map(k => <label key={k}>
      <input type="checkbox" checked={ready.includes(k)}
        onChange={e => setReady(e.target.checked ? [...ready, k] : ready.filter(item => item !== k))} /> {t(k)}
    </label>)}</div>
    <details>
      <summary>{t('import')}</summary>
      <p id="la-format">{t('fileHelp')}</p>
      <ul>{documents.map(k => <li key={k}><code>{k}</code> — {t(k)}</li>)}</ul>
      <input type="file" accept=".txt,text/plain" aria-label={t('import')} aria-describedby="la-format"
        onChange={read} disabled={message === 'busy'} />
      <p role="status">{message && t(message)}</p>
    </details>
  </section>;
}

function Worksheet({ t, values, setValues, sources }) {
  const result = reconcile(values);
  return <section aria-labelledby="la-amounts">
    <h2 id="la-amounts">{t('worksheet')}</h2>
    <p>{t('entered')}</p>
    <div className="la-grid">
      <label>{t('fromAward')}
        <select value={values.source || ''} onChange={e => setValues({ ...values, source: e.target.value })}>
          <option value="">{t('noLink')}</option>
          {sources.filter(r => r.kind === 'award').map(r => <option key={r.id} value={r.id}>{r.title}</option>)}
        </select>
      </label>
      <label>{t('awardDate')}<input type="date" value={values.day || ''}
        onChange={e => setValues({ ...values, day: e.target.value })} /></label>
    </div>
    <p id="la-hint">{t('arithmetic')}</p>
    <div className="la-grid">{amounts.map(k => <label key={k}>{t(k)}
      <input autoComplete="off" inputMode={k === 'adjustment' ? 'text' : 'decimal'}
        aria-describedby="la-hint" maxLength={15} value={values[k] || ''}
        onChange={e => setValues({ ...values, [k]: e.target.value })} />
    </label>)}</div>
    <p role="status">{result.sum ?
      t('sum') + ' ' + result.sum + ' · ' + t('difference') + ' ' + result.difference : t(result.status)}</p>
  </section>;
}

function download(summary) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([summary], { type: 'text/plain;charset=utf-8' }));
  link.download = 'acquisition-checklist.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function PrivateCase({ reviews, status, day, t, clear }) {
  const [area, setArea] = useState('');
  const [events, setEvents] = useState([]);
  const [values, setValues] = useState({});
  const [ready, setReady] = useState([]);
  const [next, setNext] = useState(nextSteps[0]);
  const [confirmed, setConfirmed] = useState('');
  const sources = records.filter(r => ['law', 'guidance'].includes(r.kind) || jurisdictions[r.office].area === area);
  const linked = sources.filter(r => ['law', 'guidance'].includes(r.kind) ||
    values.source === r.id || events.some(row => row.source === r.id));
  const citations = linked.map(r => citation(r, reviews[r.id], day, t).text);
  if (status) citations.unshift(t(status));
  const locked = !!(events.length || Object.values(values).some(Boolean) || ready.length);
  const summary = buildSummary({ area, sources, events, ready, next, values, citations, day }, t);
  const allowed = confirmed === summary && reconcile(values).status !== 'badAmount';
  return <>
    <div className="la-inputs" onChangeCapture={() => setConfirmed('')}>
      <section>
        <p>{t('private')}</p>
        <label>{t('caseArea')}<select disabled={locked}
          value={area} onChange={e => setArea(e.target.value)}>
          <option value="">{t('otherArea')}</option>
          {districts.map(a => <option key={a}>{a}</option>)}
        </select></label>
        <p>{t(locked ? 'changeArea' : 'areaHelp')}</p>
        <button onClick={clear}>{t('clear')}</button>
      </section>
      <Timeline key={area} {...{ events, setEvents, sources, t }} />
      <Inventory {...{ ready, setReady, t }} />
      <Worksheet {...{ values, setValues, sources, t }} />
      <section>
        <label>{t('next')}<select value={next} onChange={e => setNext(e.target.value)}>
          {nextSteps.map(k => <option key={k} value={k}>{t(k)}</option>)}
        </select></label>
      </section>
    </div>
    <section className="la-export">
      <h2>{t('summary')}</h2>
      <pre className={allowed ? 'la-confirmed' : ''}>{summary}</pre>
      <label><input type="checkbox" checked={allowed}
        onChange={e => setConfirmed(e.target.checked ? summary : '')} /> {t('consent')}</label>
      <button disabled={!allowed} onClick={() => window.print()}>{t('print')}</button>
      <button disabled={!allowed} onClick={() => download(summary)}>{t('download')}</button>
    </section>
  </>;
}

export default function Planner() {
  const auth = useOptionalAuth();
  const [lang, setLang] = useState('en');
  const [day] = useState(() => istDay(new Date()));
  const [session, setSession] = useState(0);
  const heading = useRef(null);
  const data = useReviews();
  const t = translator(lang);
  const clear = () => {
    setSession(n => n + 1);
    heading.current.focus();
  };
  return <div className="la-planner" lang={lang}>
    <div className="la-intro">
      <button onClick={() => setLang(lang === 'en' ? 'hi' : 'en')} lang={lang === 'en' ? 'hi' : 'en'}>
        {lang === 'en' ? 'हिन्दी' : 'English'}
      </button>
      <h1 tabIndex={-1} ref={heading}>{t('title')}</h1>
      <p>{t('limit')} {t('qualified')}</p>
      <a href="/legal-services-authority" target="_blank" rel="noopener noreferrer">{t('aid')} ↗</a>
      <nav aria-label={t('title')}>
        {['sources', 'events', 'docs', 'amounts'].map((id, i) =>
          <a key={id} href={'#la-' + id}>{t(['directory', 'timeline', 'inventory', 'worksheet'][i])}</a>)}
      </nav>
    </div>
    <Directory {...data} {...{ t, lang, day }} />
    <PrivateCase key={JSON.stringify([auth?.user?.id, session])} reviews={data.reviews} status={data.status} {...{ day, t, clear }} />
  </div>;
}
