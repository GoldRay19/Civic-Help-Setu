import { useEffect, useMemo, useState } from 'react';
import { FEATURE, EMPTY_SOURCE } from './data.js';
import {
  buildSourceCsv,
  filterTasks,
  safeReadDraft,
  sourceFreshness,
  summarizeChecklist,
  validateSource,
} from './engine.js';
import './workspace.css';

const STORAGE_KEY = 'public-auction-deposit-refund-explainer:draft:v1';

function readInitialDraft() {
  if (typeof window === 'undefined') return { sources: [], checked: [], notes: '' };
  return safeReadDraft(window.localStorage, STORAGE_KEY);
}

export default function PublicAuctionDepositRefundWorkspace() {
  const [draft, setDraft] = useState(readInitialDraft);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('all');
  const [source, setSource] = useState(EMPTY_SOURCE);
  const [sourceErrors, setSourceErrors] = useState([]);
  const [announcement, setAnnouncement] = useState('');
  const [showSourceForm, setShowSourceForm] = useState(false);

  const visibleTasks = useMemo(
    () => filterTasks(FEATURE.tasks, query, group),
    [query, group],
  );
  const progress = useMemo(
    () => summarizeChecklist(FEATURE.tasks, draft.checked),
    [draft.checked],
  );
  const groups = [...new Set(FEATURE.tasks.map((task) => task.group))];

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch {
      setAnnouncement('Draft could not be saved in this browser. You can still export it.');
    }
  }, [draft]);

  const toggleTask = (id) => {
    setDraft((current) => ({
      ...current,
      checked: current.checked.includes(id)
        ? current.checked.filter((entry) => entry !== id)
        : [...current.checked, id],
    }));
  };

  const addSource = (event) => {
    event.preventDefault();
    const result = validateSource(source);
    setSourceErrors(result.errors);
    if (!result.valid) return;
    setDraft((current) => ({
      ...current,
      sources: [...current.sources, { ...source, state: 'unverified' }],
    }));
    setSource(EMPTY_SOURCE);
    setSourceErrors([]);
    setShowSourceForm(false);
    setAnnouncement('Source saved as unverified. Confirm its status with the issuing authority.');
  };

  const removeSource = (index) => {
    setDraft((current) => ({
      ...current,
      sources: current.sources.filter((_, position) => position !== index),
    }));
  };

  const exportSources = () => {
    const csv = buildSourceCsv(draft.sources);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'public-auction-deposit-refund-explainer-source-register.csv';
    anchor.click();
    URL.revokeObjectURL(url);
    setAnnouncement('Source register exported.');
  };

  return (
    <main className="notice-workspace">
      <header className="notice-hero">
        <p className="notice-eyebrow">Civic Help Setu · Public information workspace</p>
        <h1>{FEATURE.title}</h1>
        <p>{FEATURE.summary}</p>
        <div className="notice-disclaimer" role="note">{FEATURE.disclaimer}</div>
      </header>

      <section className="notice-progress" aria-label="Checklist progress">
        <div>
          <strong>{progress.completed} of {progress.total}</strong>
          <span> review prompts completed</span>
        </div>
        <div className="notice-progress-track" aria-hidden="true">
          <span style={{ width: progress.total ? `${(progress.completed / progress.total) * 100}%` : '0%' }} />
        </div>
        <p>{progress.readyForReview
          ? 'Required preparation prompts are complete. Verify every term against the current official notice.'
          : `${progress.completedRequired} of ${progress.required} required prompts completed.`}</p>
      </section>

      <section className="notice-panel">
        <div className="notice-section-heading">
          <div>
            <h2>Notice review checklist</h2>
            <p>Use the prompts to record what the notice actually says. Leave unknown details unresolved.</p>
          </div>
        </div>
        <div className="notice-filters">
          <label>
            Search prompts
            <input value={query} onChange={(event) => setQuery(event.target.value)}
              placeholder="Search the checklist" />
          </label>
          <label>
            Section
            <select value={group} onChange={(event) => setGroup(event.target.value)}>
              <option value="all">All sections</option>
              {groups.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
            </select>
          </label>
        </div>
        <ul className="notice-task-list">
          {visibleTasks.map((task) => (
            <li key={task.id}>
              <label className="notice-task">
                <input type="checkbox" checked={draft.checked.includes(task.id)}
                  onChange={() => toggleTask(task.id)} />
                <span>
                  <strong>{task.label}</strong>
                  <small>{task.group} · {task.required ? 'Required review prompt' : 'Additional review prompt'}</small>
                </span>
              </label>
            </li>
          ))}
        </ul>
        {visibleTasks.length === 0 && <p className="notice-empty">No prompts match this search.</p>}
      </section>

      <section className="notice-panel">
        <div className="notice-section-heading">
          <div>
            <h2>Official source register</h2>
            <p>{FEATURE.sourcePolicy}</p>
          </div>
          <button type="button" onClick={() => setShowSourceForm((value) => !value)}>
            {showSourceForm ? 'Close form' : 'Add source'}
          </button>
        </div>
        {showSourceForm && (
          <form className="notice-source-form" onSubmit={addSource}>
            <label>Issuing authority<input value={source.authority} onChange={(e) => setSource({ ...source, authority: e.target.value })} required /></label>
            <label>Jurisdiction<input value={source.jurisdiction} onChange={(e) => setSource({ ...source, jurisdiction: e.target.value })} required /></label>
            <label>Notice reference<input value={source.noticeReference} onChange={(e) => setSource({ ...source, noticeReference: e.target.value })} required /></label>
            <label>Official HTTPS URL<input type="url" value={source.url} onChange={(e) => setSource({ ...source, url: e.target.value })} required /></label>
            <label>Publication date<input type="date" value={source.publishedAt} onChange={(e) => setSource({ ...source, publishedAt: e.target.value })} /></label>
            <label>Last checked date<input type="date" value={source.verifiedAt} onChange={(e) => setSource({ ...source, verifiedAt: e.target.value })} /></label>
            <label>Page / clause reference<input value={source.pageReference} onChange={(e) => setSource({ ...source, pageReference: e.target.value })} /></label>
            {sourceErrors.length > 0 && <ul className="notice-errors">{sourceErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
            <button type="submit">Save source as unverified</button>
          </form>
        )}
        {draft.sources.length === 0 ? (
          <div className="notice-empty-state">
            <strong>No sources added yet</strong>
            <p>Add the issuing authority's notice or clarification link. This workspace does not invent official records.</p>
          </div>
        ) : (
          <ul className="notice-source-list">
            {draft.sources.map((entry, index) => (
              <li key={`${entry.url}-${index}`}>
                <div>
                  <strong>{entry.authority}</strong>
                  <span>{entry.jurisdiction} · {entry.noticeReference}</span>
                  <a href={entry.url} target="_blank" rel="noreferrer">{entry.url}</a>
                  <small>Page reference: {entry.pageReference || 'Not recorded'} · Status: {sourceFreshness(entry)}</small>
                </div>
                <button type="button" className="notice-remove" onClick={() => removeSource(index)}>Remove</button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="notice-secondary" onClick={exportSources}>Export source register (CSV)</button>
      </section>

      <section className="notice-panel">
        <h2>Private working notes</h2>
        <p>Keep notes limited to public notice wording. Do not enter personal, financial-account or bidder identity information.</p>
        <textarea value={draft.notes} onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))}
          rows="5" maxLength="3000" placeholder="Record neutral notes and page references…" />
        <div className="notice-actions">
          <button type="button" onClick={() => window.print()}>Print review</button>
          <button type="button" className="notice-secondary" onClick={() => {
            setDraft({ sources: [], checked: [], notes: '' });
            setAnnouncement('Local draft cleared.');
          }}>Clear local draft</button>
        </div>
      </section>
      <p className="notice-announcement" role="status" aria-live="polite">{announcement}</p>
      <footer className="notice-footnote">
        <strong>Jurisdiction reminder:</strong> {FEATURE.jurisdictionNote}
        <p>Information may change. Check the current notice, corrigenda and issuing authority before acting.</p>
      </footer>
    </main>
  );
}
