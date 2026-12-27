import React, { useMemo, useState } from 'react';
import { guideData } from './data.js';
import { buildFollowUpNote, filterTasks, getProgress, validateReference } from './engine.js';
import './workspace.css';

export default function Workspace() {
  const [completed, setCompleted] = useState({});
  const [query, setQuery] = useState('');
  const [reference, setReference] = useState('');
  const [authority, setAuthority] = useState('');
  const [issue, setIssue] = useState('');
  const [notice, setNotice] = useState('');
  const [followUp, setFollowUp] = useState('');
  const progress = useMemo(() => getProgress(guideData.steps, completed), [completed]);
  const visibleGroups = useMemo(() => filterTasks(guideData.steps, query), [query]);

  function toggleTask(key) {
    setCompleted((current) => ({ ...current, [key]: !current[key] }));
  }

  function prepareFollowUp(event) {
    event.preventDefault();
    const checked = validateReference(reference);
    if (!checked.valid) {
      setNotice(checked.message);
      setFollowUp('');
      return;
    }
    const result = buildFollowUpNote(checked.value, authority, issue);
    setNotice(result.valid ? 'Draft prepared locally. Review it before sending.' : result.message);
    setFollowUp(result.text || '');
  }

  return (
    <main className="civic-guide">
      <header className="guide-hero">
        <p className="eyebrow">Civic Help Setu · Learn workspace</p>
        <h1>{guideData.title}</h1>
        <p>{guideData.summary}</p>
        <div className="progress-wrap" aria-live="polite">
          <div className="progress-label"><strong>{progress.done} of {progress.total} tasks complete</strong><span>{progress.percent}%</span></div>
          <div className="progress-track" role="progressbar" aria-valuenow={progress.percent} aria-valuemin="0" aria-valuemax="100"><span style={{ width: progress.percent + '%' }} /></div>
        </div>
      </header>

      <section className="guide-panel" aria-labelledby="workflow-heading">
        <div className="section-heading"><div><p className="eyebrow">Step-by-step preparation</p><h2 id="workflow-heading">Your checklist</h2></div><label className="search-label">Filter tasks<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search checklist" /></label></div>
        {visibleGroups.length === 0 && <p role="status">No checklist tasks match that search.</p>}
        {visibleGroups.map((group) => (
          <fieldset className="task-group" key={group.id}>
            <legend>{group.title}</legend>
            {group.tasks.map((task) => {
              const key = group.id + ':' + task;
              return <label className="task-row" key={key}><input type="checkbox" checked={Boolean(completed[key])} onChange={() => toggleTask(key)} /><span>{task}</span></label>;
            })}
          </fieldset>
        ))}
      </section>

      <section className="guide-panel" aria-labelledby="status-heading">
        <p className="eyebrow">Prepare a follow-up</p><h2 id="status-heading">Application status enquiry draft</h2>
        <p>Use the reference from your official acknowledgement. This workspace does not connect to the government portal or retrieve live status.</p>
        <form className="follow-up-form" onSubmit={prepareFollowUp}>
          <label>Application or acknowledgement reference<input value={reference} onChange={(event) => setReference(event.target.value)} maxLength="80" autoComplete="off" /></label>
          <label>Relevant office or authority (optional)<input value={authority} onChange={(event) => setAuthority(event.target.value)} maxLength="120" /></label>
          <label>What do you need clarified? (optional)<textarea value={issue} onChange={(event) => setIssue(event.target.value)} rows="3" maxLength="300" /></label>
          <button type="submit">Prepare enquiry draft</button>
        </form>
        {notice && <p className="inline-notice" role="status">{notice}</p>}
        {followUp && <div className="draft-output"><h3>Review before use</h3><pre>{followUp}</pre><button type="button" className="secondary-button" onClick={() => navigator.clipboard?.writeText(followUp)}>Copy draft</button></div>}
      </section>

      <section className="guide-panel" aria-labelledby="sources-heading">
        <p className="eyebrow">Official starting points</p><h2 id="sources-heading">Sources to verify</h2>
        <p>{guideData.lastReviewed}</p>
        <ul className="source-list">{guideData.officialSources.map((source) => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.name}</a><p>{source.scope}</p></li>)}</ul>
      </section>

      <aside className="privacy-note"><h2>Privacy and limitations</h2><ul>{guideData.limitations.map((item) => <li key={item}>{item}</li>)}</ul></aside>
    </main>
  );
}
