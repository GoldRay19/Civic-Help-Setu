import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import './community-health-centre-service-directory.css';

const safeUrl = (value) => {
  try { return ['https:', 'http:'].includes(new URL(value).protocol); }
  catch { return false; }
};

export default function CommunityHealthCentreDirectory({ guide }) {
  const [done, setDone] = useState({});
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [expanded, setExpanded] = useState(0);
  const [jurisdiction, setJurisdiction] = useState('');
  const [authority, setAuthority] = useState('');
  const [source, setSource] = useState('');
  const [checked, setChecked] = useState('');
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState('');
  const count = guide.checklist.filter((item) => done[item.id]).length;
  const percent = Math.round((count / Math.max(guide.checklist.length, 1)) * 100);
  const visible = useMemo(() => guide.checklist.filter((item) => {
    const matches = (item.label + ' ' + item.detail).toLowerCase().includes(query.toLowerCase());
    const status = done[item.id] ? 'done' : 'open';
    return matches && (filter === 'all' || filter === status);
  }), [guide.checklist, done, query, filter]);
  const validSource = safeUrl(source);
  const sourceStatus = !source ? 'Add an official source to begin verification.' : !validSource ? 'Enter a valid HTTP or HTTPS URL.' : !checked ? 'URL recorded; verification date is missing.' : 'Date recorded. Recheck the live official notice before relying on it.';
  const note = useMemo(() => [
    guide.title, 'Jurisdiction: ' + jurisdiction, 'Authority: ' + authority,
    'Source: ' + source, 'Checked: ' + checked, '',
    ...guide.checklist.map((item) => (done[item.id] ? '[x] ' : '[ ] ') + item.label),
    '', 'Private notes: ' + notes,
    '', 'This is a preparation note, not an official submission.'
  ].join('\n'), [guide, jurisdiction, authority, source, checked, done, notes]);

  function downloadNote() {
    const url = URL.createObjectURL(new Blob([note], { type: 'text/plain;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'community-health-centre-service-directory-notes.txt';
    anchor.click();
    URL.revokeObjectURL(url);
    setMessage('Preparation note downloaded.');
  }

  async function copyNote() {
    try {
      await navigator.clipboard.writeText(note);
      setMessage('Preparation note copied.');
    } catch {
      setMessage('Clipboard unavailable. Use Download note instead.');
    }
  }

  function completeVisible() {
    setDone((current) => ({ ...current, ...Object.fromEntries(visible.map((item) => [item.id, true])) }));
  }

  return (
    <main className="community-health-centre-service-directory-page">
      <div className="top"><Link to="/nsoc26-guides">← All service guides</Link><span>Citizen preparation workspace</span></div>
      <header className="hero">
        <small>CIVIC HELP SETU · SERVICE WORKSPACE</small>
        <h1>{guide.title}</h1>
        <p>{guide.summary}</p>
        <div className="stats"><span>{guide.steps.length} guided stages</span><span>{guide.checklist.length} preparation checks</span><span>{guide.scenarios.length} common situations</span></div>
      </header>
      <section className="notice"><strong>Before you begin</strong><p>{guide.jurisdictionNote}</p><p>This workspace does not submit forms or retrieve confidential records.</p></section>
      <section className="panel">
        <div className="panel-head"><div><small>YOUR PROGRESS</small><h2>Preparation checklist</h2><p>Track what you have checked. Progress stays in this page session.</p></div><strong className="percent">{percent}%</strong></div>
        <div className="progress"><span style={{ width: percent + '%' }} /></div>
        <div className="toolbar">
          <input aria-label="Search checklist" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search preparation tasks" />
          <select aria-label="Filter checklist" value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All tasks</option><option value="open">To do</option><option value="done">Completed</option></select>
          <button type="button" onClick={completeVisible}>Complete visible</button>
        </div>
        <p aria-live="polite">{count} of {guide.checklist.length} checks completed · {visible.length} shown</p>
        <div className="tasks">{visible.map((item) => <label className="task" key={item.id}><input type="checkbox" checked={Boolean(done[item.id])} onChange={(event) => setDone((current) => ({ ...current, [item.id]: event.target.checked }))} /><span><b>{item.label}</b><small>{item.detail}</small></span></label>)}</div>
      </section>
      <section className="panel"><small>STEP-BY-STEP</small><h2>Service journey</h2><div className="journey">{guide.steps.map((step, index) => <article key={step.title}><button type="button" aria-expanded={expanded === index} onClick={() => setExpanded(expanded === index ? -1 : index)}><span>{String(index + 1).padStart(2, '0')}</span>{step.title}<span>{expanded === index ? '−' : '+'}</span></button>{expanded === index && <p>{step.detail}</p>}</article>)}</div></section>
      <section className="panel"><small>PRACTICAL GUIDANCE</small><h2>Common situations</h2><div className="situations">{guide.scenarios.map((item) => <article key={item.title}><h3>{item.title}</h3><p>{item.response}</p></article>)}</div></section>
      <section className="panel"><small>SOURCE REVIEW</small><h2>Verify information for your area</h2><div className="sources">{guide.sourceHints.map((hint) => <p key={hint}>{hint}</p>)}</div>
        <div className="fields">
          <label>State / UT and district<input value={jurisdiction} onChange={(event) => setJurisdiction(event.target.value)} /></label>
          <label>Responsible authority<input value={authority} onChange={(event) => setAuthority(event.target.value)} /></label>
          <label>Official source URL<input aria-label="Official source URL" type="url" value={source} onChange={(event) => setSource(event.target.value)} placeholder="https://..." /></label>
          <label>Last checked<input type="date" value={checked} onChange={(event) => setChecked(event.target.value)} /></label>
        </div>
        <p role="status">{sourceStatus}</p>{validSource && <a href={source} target="_blank" rel="noreferrer">Open entered source in a new tab ↗</a>}
      </section>
      <section className="panel"><small>PRIVATE NOTES</small><h2>Prepare your next enquiry</h2>
        <label className="notes">Notes — do not enter passwords, OTPs or sensitive identifiers<textarea maxLength={1600} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
        <div className="actions"><button type="button" onClick={copyNote}>Copy preparation note</button><button type="button" onClick={downloadNote}>Download note</button><button type="button" className="secondary" onClick={() => { setNotes(''); setMessage('Notes cleared.'); }}>Clear notes</button></div>
        <p role="status">{message || 'Your notes remain in this page session until you leave.'}</p>
      </section>
      <footer>Use the latest official notice as the authority. A saved checklist is not an application, approval or live status result.</footer>
    </main>
  );
}
