import { useEffect, useMemo, useState } from 'react';
import { FEATURE, EMPTY_SOURCE } from './data.js';
import {
  filterTasks,
  freshness,
  progress,
  readDraft,
  sourceCsv,
  validateSource,
} from './engine.js';
import { REVIEW_GUIDE, groupReviewGuide } from './reviewGuide.js';
import { classifySource, summarizeSources, sourceStatusLabel } from './sourceAudit.js';
import './workspace.css';

const STORAGE_KEY = 'public-library-membership-renewal-guide:draft:v1';

function initialDraft() {
  if (typeof window === 'undefined') {
    return { checked: [], sources: [], notes: '' };
  }
  return readDraft(window.localStorage, STORAGE_KEY);
}

export default function PublicLibraryMembershipRenewalWorkspace() {
  const [draft, setDraft] = useState(initialDraft);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('all');
  const [source, setSource] = useState(EMPTY_SOURCE);
  const [errors, setErrors] = useState([]);
  const [formOpen, setFormOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const visibleTasks = useMemo(
    () => filterTasks(FEATURE.tasks, query, group),
    [query, group],
  );
  const totals = progress(FEATURE.tasks, draft.checked);
  const groups = [...new Set(FEATURE.tasks.map((task) => task.group))];
  const reviewGroups = groupReviewGuide();
  const sourceSummary = summarizeSources(draft.sources);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch {
      setAnnouncement('Browser storage is unavailable. Export your notes before leaving.');
    }
  }, [draft]);

  const toggleTask = (id) => {
    setDraft((current) => ({
      ...current,
      checked: current.checked.includes(id)
        ? current.checked.filter((value) => value !== id)
        : [...current.checked, id],
    }));
  };

  const addSource = (event) => {
    event.preventDefault();
    const result = validateSource(source);
    setErrors(result.errors);

    if (!result.valid) return;

    setDraft((current) => ({
      ...current,
      sources: [...current.sources, { ...source, state: 'unverified' }],
    }));
    setSource(EMPTY_SOURCE);
    setErrors([]);
    setFormOpen(false);
    setAnnouncement('Source saved as unverified. Confirm it with the issuing authority.');
  };

  const removeSource = (index) => {
    setDraft((current) => ({
      ...current,
      sources: current.sources.filter((_, position) => position !== index),
    }));
  };

  const exportSources = () => {
    const blob = new Blob([sourceCsv(draft.sources)], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'public-library-membership-renewal-guide-sources.csv';
    link.click();
    URL.revokeObjectURL(url);
    setAnnouncement('Source register exported.');
  };

  return (
    <main className="citizen-workspace">
      <header className="citizen-hero">
        <p className="citizen-kicker">Civic Help Setu · Learn workspace</p>
        <h1>{FEATURE.title}</h1>
        <p>{FEATURE.summary}</p>
        <aside role="note">{FEATURE.disclaimer}</aside>
      </header>

      <section className="citizen-panel" aria-label="Checklist progress">
        <div className="citizen-progress-heading">
          <strong>{totals.complete} of {totals.total} prompts reviewed</strong>
          <span>{totals.requiredComplete} of {totals.required} required</span>
        </div>
        <progress value={totals.complete} max={totals.total} />
        <p>Completion means a prompt was checked against a source. It does not confirm service delivery.</p>
      </section>

      <section className="citizen-panel">
        <h2>Citizen preparation checklist</h2>
        <p>Search and review the steps relevant to this service.</p>
        <div className="citizen-filters">
          <label>
            Search checklist
            <input value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          <label>
            Section
            <select value={group} onChange={(event) => setGroup(event.target.value)}>
              <option value="all">All sections</option>
              {groups.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
            </select>
          </label>
        </div>
        {visibleTasks.length ? (
          <ul className="citizen-checklist">
            {visibleTasks.map((task) => (
              <li key={task.id}>
                <label className="citizen-check-row">
                  <input type="checkbox" checked={draft.checked.includes(task.id)}
                    onChange={() => toggleTask(task.id)} />
                  <span>
                    <strong>{task.label}</strong>
                    <small>{task.group} · {task.required ? 'Required review' : 'Additional review'}</small>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        ) : <div className="citizen-empty">No checklist prompts match the search.</div>}
      </section>

      <section className="citizen-panel">
        <div className="citizen-heading">
          <div><h2>Review method</h2><p>Evidence hints and rules for unavailable information.</p></div>
          <button type="button" onClick={() => setGuideOpen((open) => !open)}>
            {guideOpen ? 'Hide guidance' : 'Show guidance'}
          </button>
        </div>
        {guideOpen && Object.entries(reviewGroups).map(([heading, entries]) => (
          <section className="citizen-review-group" key={heading}>
            <h3>{heading}</h3>
            <ol>
              {entries.map((entry) => (
                <li key={entry.id}>
                  <strong>{entry.prompt}</strong>
                  <p>{entry.evidenceHint}</p>
                  <small>{entry.missingInformation}</small>
                </li>
              ))}
            </ol>
          </section>
        ))}
        <p className="citizen-muted">{REVIEW_GUIDE.length} review prompts in {Object.keys(reviewGroups).length} sections.</p>
      </section>

      <section className="citizen-panel">
        <h2>Source quality summary</h2>
        <p>Current, stale and incomplete records are counted separately.</p>
        <dl className="citizen-metrics">
          <div><dt>Total</dt><dd>{sourceSummary.total}</dd></div>
          <div><dt>Current</dt><dd>{sourceSummary.current}</dd></div>
          <div><dt>Stale</dt><dd>{sourceSummary.stale}</dd></div>
          <div><dt>Unverified</dt><dd>{sourceSummary.unverified}</dd></div>
          <div><dt>Incomplete</dt><dd>{sourceSummary.incomplete}</dd></div>
        </dl>
      </section>

      <section className="citizen-panel">
        <div className="citizen-heading">
          <div><h2>Official source register</h2><p>{FEATURE.sourcePolicy}</p></div>
          <button type="button" onClick={() => setFormOpen((open) => !open)}>
            {formOpen ? 'Close form' : 'Add source'}
          </button>
        </div>
        {formOpen && (
          <form className="citizen-form" onSubmit={addSource}>
            <label>Authority<input value={source.authority} onChange={(e) => setSource({ ...source, authority: e.target.value })} required /></label>
            <label>Jurisdiction<input value={source.jurisdiction} onChange={(e) => setSource({ ...source, jurisdiction: e.target.value })} required /></label>
            <label>Reference<input value={source.reference} onChange={(e) => setSource({ ...source, reference: e.target.value })} required /></label>
            <label>Official HTTPS URL<input type="url" value={source.url} onChange={(e) => setSource({ ...source, url: e.target.value })} required /></label>
            <label>Publication date<input type="date" value={source.publishedAt} onChange={(e) => setSource({ ...source, publishedAt: e.target.value })} /></label>
            <label>Last verified date<input type="date" value={source.verifiedAt} onChange={(e) => setSource({ ...source, verifiedAt: e.target.value })} /></label>
            <label>Page / section<input value={source.section} onChange={(e) => setSource({ ...source, section: e.target.value })} /></label>
            {errors.length > 0 && <ul className="citizen-errors">{errors.map((error) => <li key={error}>{error}</li>)}</ul>}
            <button type="submit">Save as unverified</button>
          </form>
        )}
        {draft.sources.length === 0 ? (
          <div className="citizen-empty"><strong>No sources added.</strong><p>Official details are not pre-filled or invented.</p></div>
        ) : (
          <ul className="citizen-sources">
            {draft.sources.map((entry, index) => {
              const audit = classifySource(entry);
              return (
                <li key={entry.url + index}>
                  <div>
                    <strong>{entry.authority}</strong>
                    <span>{entry.jurisdiction} · {entry.reference}</span>
                    <a href={entry.url} target="_blank" rel="noreferrer">{entry.url}</a>
                    <small>{sourceStatusLabel(audit)} · {freshness(entry)}</small>
                  </div>
                  <button type="button" className="citizen-quiet" onClick={() => removeSource(index)}>Remove</button>
                </li>
              );
            })}
          </ul>
        )}
        <button type="button" className="citizen-secondary" onClick={exportSources}>Export source register (CSV)</button>
      </section>

      <section className="citizen-panel">
        <h2>Local working notes</h2>
        <p>Do not enter personal identifiers, private contact details or confidential records.</p>
        <textarea rows="5" maxLength="3000" value={draft.notes}
          onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))} />
        <div className="citizen-actions">
          <button type="button" onClick={() => window.print()}>Print checklist</button>
          <button type="button" className="citizen-secondary"
            onClick={() => { setDraft({ checked: [], sources: [], notes: '' }); setAnnouncement('Local draft cleared.'); }}>
            Clear local draft
          </button>
        </div>
      </section>

      <p className="citizen-live" role="status" aria-live="polite">{announcement}</p>
      <footer className="citizen-footnote">
        <strong>Jurisdiction reminder:</strong> {FEATURE.jurisdictionNote}
        <p>Check the latest official publication before relying on a schedule, contact, fee or procedure.</p>
      </footer>
    </main>
  );
}
