import { useEffect, useRef, useState } from 'react';
import { Guidance, History, Select } from './Panels';
import { createPlan, exportText, preparation, stages, states, topics } from './journey';
import './navigator.css';

function Start({ open }) {
  const [topic, setTopic] = useState('');
  return <form onSubmit={event => {
    event.preventDefault();
    open(createPlan(Object.fromEntries(new FormData(event.currentTarget))));
  }}>
    <h2>Choose your route</h2>
    <p>Use the state of the establishment shown on your papers. If you moved, or the workplace and board records differ, choose “Jurisdiction unclear”.</p>
    <div className="lwb-fields">
      <Select label="Workplace jurisdiction" name="state" options={states} />
      <Select label="Topic" name="topic" value={topic} onChange={e => setTopic(e.target.value)}
        options={Object.entries(topics).map(([value, item]) => ({ value, label: item.label }))} />
      <Select key={topic} label="Situation" name="situation" options={topics[topic]?.situations || []} disabled={!topic} />
    </div>
    <button type="submit" disabled={!topic}>Prepare my enquiry</button>
  </form>;
}

function Review({ plan, update, today }) {
  const [reviewed, setReviewed] = useState(false);
  const [error, setError] = useState(false);
  const content = exportText(plan, today);
  function download() {
    try {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
      link.download = 'board-enquiry.txt';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      setError(false);
    } catch {
      setError(true);
    }
  }
  return <>
    <h2>Preparation checklist</h2>
    <p>These are suggested evidence categories. Confirm required documents against the latest scheme notice. No files are needed here.</p>
    {preparation(plan).map(item => <label className="lwb-check" key={item}>
      <input type="checkbox" checked={plan.checked.includes(item)} onChange={e => {
        setReviewed(false);
        const checked = e.target.checked ? [...plan.checked, item] : plan.checked.filter(label => label !== item);
        update({ ...plan, checked }, '');
      }} />{item}
    </label>)}
    <h2>Review the download</h2>
    <pre>{content}</pre>
    <label className="lwb-check"><input type="checkbox" checked={reviewed} onChange={e => setReviewed(e.target.checked)} />
      I have reviewed the enquiry and history for sharing.</label>
    <button type="button" disabled={!reviewed} onClick={download}>Download enquiry and checklist</button>
    {error && <p role="alert">Download unavailable. Copy the reviewed preview above or try again.</p>}
  </>;
}

const pages = ['Board and sources', 'History and notes', 'Checklist and enquiry'];

export default function Navigator() {
  const [plan, setPlan] = useState(null);
  const [page, setPage] = useState(pages[0]);
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState('');
  const [online, setOnline] = useState(() => navigator.onLine);
  const [today] = useState(() => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' }));
  const panel = useRef(null);
  const hasPlan = Boolean(plan);
  const mounted = useRef(false);
  useEffect(() => {
    if (mounted.current) panel.current.focus();
    mounted.current = true;
  }, [page, hasPlan]);
  useEffect(() => {
    const refresh = () => setOnline(navigator.onLine);
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    return () => {
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', refresh);
    };
  }, []);
  function update(next, status) {
    setPlan(next);
    setMessage(status);
    setConfirm(false);
  }
  return <section className="ng-panel lwb" aria-label="Labour welfare navigator">
    <p>Only the competent authority decides coverage and benefits. This guide sends nothing to an office. Entries disappear when you leave or refresh this page.</p>
    {!online && <p role="status" className="lwb-warning">Offline. Continue preparing here and recheck official pages when connected.</p>}
    {plan && <>
      <header>
        <strong>{plan.state} · {topics[plan.topic].label}</strong>
        <p>{plan.situation}</p>
        <p>My latest update — {stages[plan.history.at(-1)?.stage] || 'No events recorded'}</p>
      </header>
      <nav aria-label="Enquiry sections">{pages.map(title => <button key={title} type="button"
        aria-current={title === page ? 'page' : undefined}
        onClick={() => { setPage(title); setConfirm(false); setMessage(''); }}>{title}</button>)}</nav>
    </>}
    <p role="status">{message}</p>
    <div role="region" aria-label={plan ? page : 'Choose a route'} tabIndex={-1} ref={panel}>
      {!plan ? <Start open={next => update(next, 'Enquiry started.')} /> : <>
        {page === pages[0] && <Guidance plan={plan} today={today} />}
        {page === pages[1] && <History plan={plan} update={update} today={today} />}
        {page === pages[2] && <Review plan={plan} update={update} today={today} />}
      </>}
    </div>
    {plan && <footer>{confirm ? <>
      <p>Clear this enquiry, history and all notes? Downloaded files will remain.</p>
      <button type="button" onClick={() => { update(null, 'Page entries cleared.'); setPage(pages[0]); }}>Confirm clear</button>
      <button type="button" onClick={() => setConfirm(false)}>Cancel</button>
    </> : <button type="button" onClick={() => setConfirm(true)}>Clear and start again</button>}</footer>}
  </section>;
}
