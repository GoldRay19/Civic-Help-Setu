import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import './consumer-commission-case-status.css';

const safeUrl = (value) => {
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol); }
  catch { return false; }
};

export default function ConsumerCommissionCaseStatus({ guide }) {
  const [completed, setCompleted] = useState({});
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [expanded, setExpanded] = useState(0);
  const [jurisdiction, setJurisdiction] = useState('');
  const [authority, setAuthority] = useState('');
  const [source, setSource] = useState('');
  const [checkedOn, setCheckedOn] = useState('');
  const [notes, setNotes] = useState('');
  const [notice, setNotice] = useState('');
  const count = guide.checklist.filter((item) => completed[item.id]).length;
  const percent = Math.round((count / Math.max(guide.checklist.length, 1)) * 100);
  const visible = useMemo(() => guide.checklist.filter((item) => {
    const matches = (item.label + ' ' + item.detail).toLowerCase().includes(search.toLowerCase());
    const state = completed[item.id] ? 'done' : 'open';
    return matches && (filter === 'all' || filter === state);
  }), [guide.checklist, completed, search, filter]);
  const sourceOkay = safeUrl(source);
  const sourceState = !source ? 'Add an official source to begin verification.' : !sourceOkay ? 'Enter a valid HTTP or HTTPS URL.' : !checkedOn ? 'Source URL recorded; verification date is still missing.' : 'Verification date recorded. Recheck the live official notice before relying on it.';
  const exportText = useMemo(() => [
    guide.title, '',
    'Jurisdiction: ' + (jurisdiction || 'Not recorded'),
    'Authority: ' + (authority || 'To be confirmed'),
    'Source: ' + (source || 'Not supplied'),
    'Checked on: ' + (checkedOn || 'Not supplied'), '',
    'Checklist:',
    ...guide.checklist.map((item) => (completed[item.id] ? '[x] ' : '[ ] ') + item.label),
    '', 'Private notes:', notes || 'None',
    '', 'This is a citizen-prepared note, not an official submission or confirmation.'
  ].join('\n'), [guide, jurisdiction, authority, source, checkedOn, completed, notes]);

  function downloadNote() {
    const blob = new Blob([exportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'consumer-commission-case-status-preparation-note.txt';
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice('Your preparation note has been generated locally.');
  }

  async function copyNote() {
    try {
      await navigator.clipboard.writeText(exportText);
      setNotice('Preparation note copied.');
    } catch {
      setNotice('Clipboard access is unavailable. Use the download option instead.');
    }
  }

  function toggleAll() {
    const next = {};
    visible.forEach((item) => { next[item.id] = true; });
    setCompleted((current) => ({ ...current, ...next }));
  }

  return <main className="consumer-commission-case-status-page">
    <div className="consumer-commission-case-status-top"><Link to="/nsoc26-guides">← Back to all guides</Link><span>Citizen preparation workspace</span></div>
    <header className="consumer-commission-case-status-hero">
      <div className="consumer-commission-case-status-eyebrow">CIVIC HELP SETU · SERVICE WORKSPACE</div>
      <h1>{guide.title}</h1>
      <p>{guide.summary}</p>
      <div className="consumer-commission-case-status-hero-stats"><span><strong>{guide.steps.length}</strong> guided stages</span><span><strong>{guide.checklist.length}</strong> preparation checks</span><span><strong>{guide.scenarios.length}</strong> common situations</span></div>
    </header>
    <section className="consumer-commission-case-status-notice"><strong>Before you begin</strong><p>{guide.jurisdictionNote}</p><p>Verify current rules and contacts with the responsible authority. This workspace does not submit forms or retrieve confidential records.</p></section>
    <section className="consumer-commission-case-status-panel">
      <div className="consumer-commission-case-status-panel-heading"><div><span className="consumer-commission-case-status-kicker">YOUR PROGRESS</span><h2>Preparation checklist</h2><p>Track what you have checked. Progress is kept in this page session.</p></div><div className="consumer-commission-case-status-progress-number">{percent}%</div></div>
      <div className="consumer-commission-case-status-progress"><span style={{width: percent + '%'}} /></div>
      <div className="consumer-commission-case-status-toolbar"><input aria-label="Search checklist" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search preparation tasks..." /><select aria-label="Filter checklist" value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All tasks</option><option value="open">To do</option><option value="done">Completed</option></select><button type="button" onClick={toggleAll}>Complete visible</button></div>
      <p className="consumer-commission-case-status-count" aria-live="polite">{count} of {guide.checklist.length} checks completed · {visible.length} shown</p>
      <div className="consumer-commission-case-status-tasks">{visible.map((item) => <label className="consumer-commission-case-status-task" key={item.id}><input type="checkbox" checked={Boolean(completed[item.id])} onChange={(event) => setCompleted((current) => ({...current,[item.id]:event.target.checked}))} /><span><strong>{item.label}</strong><small>{item.detail}</small></span></label>)}</div>
    </section>
    <section className="consumer-commission-case-status-panel">
      <span className="consumer-commission-case-status-kicker">STEP-BY-STEP</span><h2>Service journey</h2>
      <div className="consumer-commission-case-status-journey">{guide.steps.map((step,index) => <article className="consumer-commission-case-status-journey-item" key={step.title}><button type="button" aria-expanded={expanded===index} onClick={() => setExpanded(expanded===index?-1:index)}><span>{String(index+1).padStart(2,'0')}</span><strong>{step.title}</strong><span>{expanded===index?'−':'+'}</span></button>{expanded===index&&<p>{step.detail}</p>}</article>)}</div>
    </section>
    <section className="consumer-commission-case-status-panel">
      <span className="consumer-commission-case-status-kicker">PRACTICAL GUIDANCE</span><h2>Common situations</h2>
      <div className="consumer-commission-case-status-situations">{guide.scenarios.map((item) => <article key={item.title}><h3>{item.title}</h3><p>{item.response}</p></article>)}</div>
    </section>
    <section className="consumer-commission-case-status-panel">
      <span className="consumer-commission-case-status-kicker">SOURCE REVIEW</span><h2>Verify information for your area</h2>
      <div className="consumer-commission-case-status-sources">{guide.sourceHints.map((hint) => <p key={hint}>{hint}</p>)}</div>
      <div className="consumer-commission-case-status-form-grid">
        <label>State / UT and district<input value={jurisdiction} onChange={(event)=>setJurisdiction(event.target.value)} placeholder="Enter your jurisdiction" /></label>
        <label>Responsible authority<input value={authority} onChange={(event)=>setAuthority(event.target.value)} placeholder="Confirm from official notice" /></label>
        <label>Official source URL<input type="url" value={source} onChange={(event)=>setSource(event.target.value)} placeholder="https://..." /></label>
        <label>Last checked<input type="date" value={checkedOn} onChange={(event)=>setCheckedOn(event.target.value)} /></label>
      </div>
      <p className="consumer-commission-case-status-source-state" role="status">{sourceState}</p>
      {sourceOkay&&<a href={source} target="_blank" rel="noreferrer">Open entered source in a new tab ↗</a>}
    </section>
    <section className="consumer-commission-case-status-panel">
      <span className="consumer-commission-case-status-kicker">PRIVATE NOTES</span><h2>Prepare your next enquiry</h2>
      <label className="consumer-commission-case-status-notes">Notes (do not enter passwords, OTPs or sensitive identifiers)<textarea maxLength={1600} value={notes} onChange={(event)=>setNotes(event.target.value)} placeholder="Record questions, dates and follow-up actions..." /></label>
      <div className="consumer-commission-case-status-actions"><button type="button" onClick={copyNote}>Copy preparation note</button><button type="button" onClick={downloadNote}>Download note</button><button type="button" className="secondary" onClick={()=>{setNotes('');setNotice('Notes cleared.')}}>Clear notes</button></div>
      <p className="consumer-commission-case-status-status" aria-live="polite">{notice || 'Your notes remain in this browser page session until you leave.'}</p>
    </section>
    <footer className="consumer-commission-case-status-footer">Use the latest official notice as the authority. A saved checklist is not an application, approval or live status result.</footer>
  </main>;
}
