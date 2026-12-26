import { useContext, useState, useEffect } from 'react';
import { LanguageContext } from '../../context/LanguageContext';
import { createPortal } from 'react-dom';
import { answers, buildDirectory, readDraft, stages } from './model';
import './visit.css';

const fallback = (_, label) => label;
const useLabels = () => useContext(LanguageContext)?.t || fallback;
const loadDirectory = async () => (await import('./directory')).directory;
const blank = () => stages.map(() => 0);
const confirmation = 'Confirm the building, accessible entrance and counter with the issuing office before travelling. These records cannot confirm equipment is working today or reserve a place.';

function Evidence({ office, print }) {
  return <>
    <h3>Source history</h3>
    <ol>{office.history.map(source => <li key={source.version}>
      <a href={source.url} target="_blank" rel="noreferrer">v{source.version} · {source.title} (new tab)</a>
      {print && <p>{source.url}</p>}
      <p>{source.dateLabel} {source.date} · Source checked {source.checked}</p>
      <strong>{[...source.flags].join(' · ') || 'Verified source'}</strong>
      {source.replaced.map(kind => <p key={kind}>Superseded {kind} · {source.facts[kind]}</p>)}
      {source.flags.has('conflicting') && Object.entries(source.facts).map(([id, fact]) =>
        <p key={id}>Disputed reference · {id} · {fact}</p>)}
      <p>Reviewer note · {source.note}</p>
    </li>)}</ol>
  </>;
}

function Steps({ office, service, choices, update }) {
  const t = useLabels();
  return <>
    <h3>{office.name}</h3>
    <p>{office.address} · {office.jurisdiction}</p>
    <p>Confirm with {office.authority}. <a href={'https://' + office.host + '/'} target="_blank" rel="noreferrer">
      Official website (new tab)</a></p>
    {!update && <p>https://{office.host}/</p>}
    <p>{confirmation}</p>
    <p>Keep the office listing and counter reference for your review. An appointment reference is optional for this checklist. Keep any personal records private.</p>
    <ol className="visit-stages">{stages.map(([id, label, question], i) => {
      const source = office.route.get(id);
      const blocked = !source || ['conflicting', 'unverified', 'unavailable'].some(flag => source.flags.has(flag));
      return <li key={id}>
        <h4>{t('officeVisit.stage.' + id, label)}</h4>
        {blocked ? <p>Unconfirmed · ask the office directly.</p> : <>
          {id === 'counter' && <strong>{office.counters[service].join(' · ')}</strong>}
          <p>{source.facts[id]}</p>
          <a href={source.url} target="_blank" rel="noreferrer">Source v{source.version} · {source.date} (new tab)</a>
          <p>{[...source.flags].join(' · ') || 'Verified source'}</p>
        </>}
        <p>Ask the office · {t('officeVisit.question.' + id, question)}</p>
        {update ? <label>My check · {label}
          <select value={choices[i]} onChange={event => update(i, Number(event.target.value))}>
            {answers.map((answer, n) => <option key={answer} value={n}>{t('officeVisit.answer.' + n, answer)}</option>)}
          </select>
        </label> : <p>My unofficial update · {answers[choices[i]]}</p>}
      </li>;
    })}</ol>
  </>;
}

function Checklist({ office, service }) {
  const t = useLabels();
  const [choices, setChoices] = useState(blank);
  const [message, setMessage] = useState('');
  const key = 'office-visit/v1/' + office.id + '/' + service + '/' +
    office.history.map(v => v.version + '-' + v.checked).join('/');
  function draft(action) {
    try {
      if (action === 'save') {
        sessionStorage.setItem(key, JSON.stringify(choices));
        setMessage('Plan saved in this tab.');
      } else if (action === 'restore') {
        const raw = sessionStorage.getItem(key);
        if (!raw) return setMessage('No saved plan for this counter and source version.');
        setChoices(readDraft(raw));
        setMessage('Plan restored.');
      } else {
        sessionStorage.removeItem(key);
        setChoices(blank());
        setMessage('Plan cleared.');
      }
    } catch { setMessage('Storage unavailable or plan invalid. You can still print.'); }
  }
  function print() {
    document.body.classList.add('printing-visit');
    try { window.print(); }
    finally { document.body.classList.remove('printing-visit'); }
  }
  const props = { office, service, choices };
  return <>
    <p role="status">{choices.filter(Boolean).length} of {stages.length} steps reviewed · My updates are unofficial.</p>
    <Steps {...props} update={(index, value) => {
      setChoices(choices.map((choice, i) => i === index ? value : choice));
      setMessage('');
    }} />
    <details><summary>{t('officeVisit.history', 'View dated references and changes')}</summary><Evidence office={office} /></details>
    <p>Save before changing offices or counters. This tab keeps the office, counter choice and check statuses only when you save. Clear your plan on shared devices.</p>
    <div className="visit-actions">
      <button className="btn" onClick={() => draft('save')}>{t('officeVisit.save', 'Save plan')}</button>
      <button className="btn" onClick={() => draft('restore')}>{t('officeVisit.restore', 'Restore plan')}</button>
      <button className="btn" onClick={() => draft('clear')}>{t('officeVisit.clear', 'Clear plan')}</button>
      <button className="btn" onClick={print}>{t('officeVisit.print', 'Print visit plan')}</button>
    </div>
    <p role="status">{message}</p>
    {createPortal(<div className="office-visit-print" lang="en">
      <h2>My office visit plan</h2>
      <Steps {...props} /><Evidence office={office} print />
    </div>, document.body)}
  </>;
}

export default function VisitRoute({ load = loadDirectory }) {
  const t = useLabels();
  const [phase, setPhase] = useState('idle');
  const [list, setList] = useState([]);
  const [selected, setSelected] = useState('');
  const [service, setService] = useState(0);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  async function open() {
    setPhase('loading');
    try {
      const rows = buildDirectory(await load());
      setList(rows);
      setPhase(rows.length ? 'ready' : 'empty');
    } catch { setPhase('error'); }
  }
  const office = list.find(o => o.id === selected);
  return <section className="card office-visit" aria-labelledby="visit-title" lang="en">
    <h2 id="visit-title">{t('officeVisit.title', 'Accessible entrance and service counter routes')}</h2>
    <p>Plan a visit using dated office notices. These selected routes have their own office and counter choices. The facility filters below apply to the wider directory.</p>
    {offline && <p role="status">Offline. Loaded plans remain available. Reconnect to check official sources.</p>}
    <div role="status">
      {phase === 'loading' && 'Loading office routes…'}
      {phase === 'empty' && 'No office routes available.'}
      {phase === 'error' && 'Office routes unavailable or invalid. Check your connection and retry.'}
    </div>
    {phase !== 'ready' ? <button className="btn" disabled={phase === 'loading'} onClick={open}>
      {['empty', 'error'].includes(phase) ? t('officeVisit.retry', 'Retry routes') : t('officeVisit.open', 'Plan an office visit')}
    </button> : <label>{t('officeVisit.location', 'Visit location')}
      <select autoFocus value={selected} onChange={e => { setSelected(e.target.value); setService(0); }}>
        <option value="">{t('officeVisit.choose', 'Choose an office')}</option>
        {list.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
      </select>
    </label>}
    {office && <>
      <label>{t('officeVisit.counter', 'Service or filing section')}
        <select value={service} onChange={e => setService(Number(e.target.value))}>
          {office.counters.map(([name], i) => <option key={name} value={i}>{name}</option>)}
        </select>
      </label>
      <Checklist key={office.id + service} office={office} service={service} />
    </>}
  </section>;
}
