import { useEffect, useMemo, useState } from 'react';
import { FEATURE, EMPTY_SOURCE } from './data.js';
import {
  buildPreparationSummary,
  filterTasks,
  getProgress,
  readDraft,
  sourceFreshness,
  sourcesToCsv,
  summarizeSources,
  validateSource,
} from './engine.js';
import './workspace.css';

const STORAGE_KEY = "municipal-stray-animal-sterilization-vaccination-contacts:draft:v1";

function initialDraft() {
  if (typeof window === 'undefined') return { checked: [], sources: [], notes: '' };
  return readDraft(window.localStorage, STORAGE_KEY);
}

function downloadFile(filename, content, type = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function Workspace() {
  const [draft, setDraft] = useState(initialDraft);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('all');
  const [source, setSource] = useState(EMPTY_SOURCE);
  const [sourceErrors, setSourceErrors] = useState([]);
  const [showSourceForm, setShowSourceForm] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [showCompleted, setShowCompleted] = useState(true);

  const progress = getProgress(FEATURE.tasks, draft.checked);
  const visibleTasks = useMemo(
    () => filterTasks(FEATURE.tasks, query, group),
    [query, group],
  );
  const sourceSummary = summarizeSources(draft.sources);
  const completedTasks = FEATURE.tasks.filter((task) => draft.checked.includes(task.id));

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch {
      setAnnouncement('Local storage is unavailable. Export your preparation summary before leaving.');
    }
  }, [draft]);

  function toggleTask(taskId) {
    setDraft((current) => ({
      ...current,
      checked: current.checked.includes(taskId)
        ? current.checked.filter((id) => id !== taskId)
        : [...current.checked, taskId],
    }));
  }

  function updateSource(field, value) {
    setSource((current) => ({ ...current, [field]: value }));
  }

  function addSource(event) {
    event.preventDefault();
    const result = validateSource(source);
    setSourceErrors(result.errors);
    if (!result.valid) return;

    setDraft((current) => ({
      ...current,
      sources: [...current.sources, { ...source, id: crypto.randomUUID() }],
    }));
    setSource(EMPTY_SOURCE);
    setSourceErrors([]);
    setShowSourceForm(false);
    setAnnouncement('Source added to this browser draft.');
  }

  function removeSource(sourceId) {
    setDraft((current) => ({
      ...current,
      sources: current.sources.filter((item) => item.id !== sourceId),
    }));
    setAnnouncement('Source removed from the local draft.');
  }

  function updateSourceStatus(sourceId, status) {
    setDraft((current) => ({
      ...current,
      sources: current.sources.map((item) => item.id === sourceId ? { ...item, status } : item),
    }));
  }

  function exportSummary() {
    downloadFile("municipal-stray-animal-sterilization-vaccination-contacts-preparation-summary.txt", buildPreparationSummary(FEATURE, draft));
    setAnnouncement('Preparation summary downloaded.');
  }

  function exportSources() {
    downloadFile("municipal-stray-animal-sterilization-vaccination-contacts-source-register.csv", sourcesToCsv(draft.sources), 'text/csv;charset=utf-8');
    setAnnouncement('Source register downloaded.');
  }

  function clearDraft() {
    if (!window.confirm('Clear this browser draft? This cannot be undone.')) return;
    setDraft({ checked: [], sources: [], notes: '' });
    setAnnouncement('Local draft cleared.');
  }

  return (
    <main className="municipalstrayanimalsterilizationvaccinationcontacts-page">
      <header className="municipalstrayanimalsterilizationvaccinationcontacts-hero">
        <p className="municipalstrayanimalsterilizationvaccinationcontacts-eyebrow">Civic service preparation workspace</p>
        <h1>{FEATURE.title}</h1>
        <p>{FEATURE.summary}</p>
        <div className="municipalstrayanimalsterilizationvaccinationcontacts-notice" role="note">
          <strong>Important:</strong> {FEATURE.warning}
        </div>
      </header>

      <section className="municipalstrayanimalsterilizationvaccinationcontacts-progress" aria-label="Checklist progress">
        <div className="municipalstrayanimalsterilizationvaccinationcontacts-progress-label">
          <strong>Preparation progress</strong>
          <span>{progress.complete} of {progress.total} complete · {progress.percent}%</span>
        </div>
        <div className="municipalstrayanimalsterilizationvaccinationcontacts-progress-track" role="progressbar"
          aria-valuenow={progress.percent} aria-valuemin="0" aria-valuemax="100"
          aria-label="Checklist completion">
          <span style={{ width: progress.percent + '%' }} />
        </div>
        <p>{progress.requiredComplete} of {progress.required} required checks completed.</p>
      </section>

      <div className="municipalstrayanimalsterilizationvaccinationcontacts-layout">
        <section className="municipalstrayanimalsterilizationvaccinationcontacts-main">
          <article className="municipalstrayanimalsterilizationvaccinationcontacts-card">
            <div className="municipalstrayanimalsterilizationvaccinationcontacts-section-heading">
              <div>
                <p className="municipalstrayanimalsterilizationvaccinationcontacts-eyebrow">Step 1</p>
                <h2>Preparation checklist</h2>
              </div>
              <span>{visibleTasks.length} shown</span>
            </div>
            <label className="municipalstrayanimalsterilizationvaccinationcontacts-field">
              <span>Search checklist</span>
              <input value={query} onChange={(event) => setQuery(event.target.value)}
                placeholder="Search instructions…" />
            </label>
            <label className="municipalstrayanimalsterilizationvaccinationcontacts-field">
              <span>Filter by section</span>
              <select value={group} onChange={(event) => setGroup(event.target.value)}>
                <option value="all">All sections</option>
                {FEATURE.groups.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <div className="municipalstrayanimalsterilizationvaccinationcontacts-tasks">
              {visibleTasks.map((task) => (
                <label className={`municipalstrayanimalsterilizationvaccinationcontacts-task ${draft.checked.includes(task.id) ? 'is-done' : ''}`} key={task.id}>
                  <input type="checkbox" checked={draft.checked.includes(task.id)}
                    onChange={() => toggleTask(task.id)} />
                  <span>
                    <strong>{task.label}</strong>
                    <small>{task.group} · {task.required ? 'Required preparation' : 'Additional check'}</small>
                  </span>
                </label>
              ))}
              {visibleTasks.length === 0 && <p className="municipalstrayanimalsterilizationvaccinationcontacts-empty">No checklist items match this search.</p>}
            </div>
          </article>

          <article className="municipalstrayanimalsterilizationvaccinationcontacts-card">
            <div className="municipalstrayanimalsterilizationvaccinationcontacts-section-heading">
              <div><p className="municipalstrayanimalsterilizationvaccinationcontacts-eyebrow">Step 2</p><h2>Official source register</h2></div>
              <span>{draft.sources.length} sources</span>
            </div>
            <p className="municipalstrayanimalsterilizationvaccinationcontacts-muted">Add only public official sources. A URL is not proof that a rule is current; record its dates and jurisdiction.</p>
            <div className="municipalstrayanimalsterilizationvaccinationcontacts-source-stats">
              <span>Current: {sourceSummary.current}</span>
              <span>Stale: {sourceSummary.stale}</span>
              <span>Unverified: {sourceSummary.unverified}</span>
              <span>Superseded: {sourceSummary.superseded}</span>
            </div>
            <div className="municipalstrayanimalsterilizationvaccinationcontacts-actions">
              <button type="button" onClick={() => setShowSourceForm((value) => !value)}>
                {showSourceForm ? 'Close source form' : 'Add official source'}
              </button>
              <button type="button" className="secondary" onClick={exportSources}>Export CSV</button>
            </div>

            {showSourceForm && (
              <form className="municipalstrayanimalsterilizationvaccinationcontacts-source-form" onSubmit={addSource}>
                <label>Issuing authority<input value={source.authority} onChange={(event) => updateSource('authority', event.target.value)} /></label>
                <label>Jurisdiction<input value={source.jurisdiction} onChange={(event) => updateSource('jurisdiction', event.target.value)} /></label>
                <label className="wide">Source title<input value={source.title} onChange={(event) => updateSource('title', event.target.value)} /></label>
                <label className="wide">HTTPS source URL<input type="url" value={source.url} onChange={(event) => updateSource('url', event.target.value)} placeholder="https://…" /></label>
                <label>Publication date<input type="date" value={source.publishedAt} onChange={(event) => updateSource('publishedAt', event.target.value)} /></label>
                <label>Last verified<input type="date" value={source.verifiedAt} onChange={(event) => updateSource('verifiedAt', event.target.value)} /></label>
                <label className="wide">Relevant section or page<input value={source.section} onChange={(event) => updateSource('section', event.target.value)} /></label>
                {sourceErrors.length > 0 && <ul className="municipalstrayanimalsterilizationvaccinationcontacts-errors">{sourceErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
                <div className="municipalstrayanimalsterilizationvaccinationcontacts-actions wide"><button type="submit">Save source</button></div>
              </form>
            )}

            <div className="municipalstrayanimalsterilizationvaccinationcontacts-source-list">
              {draft.sources.map((item) => (
                <div className="municipalstrayanimalsterilizationvaccinationcontacts-source-item" key={item.id}>
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.authority} · {item.jurisdiction}</p>
                    <a href={item.url} target="_blank" rel="noreferrer">{item.url}</a>
                    <small>Verified: {item.verifiedAt || 'Not recorded'} · {sourceFreshness(item)}</small>
                  </div>
                  <div className="municipalstrayanimalsterilizationvaccinationcontacts-source-controls">
                    <select aria-label={`Status for ${item.title}`} value={item.status}
                      onChange={(event) => updateSourceStatus(item.id, event.target.value)}>
                      <option value="unverified">Unverified</option>
                      <option value="current">Current</option>
                      <option value="superseded">Superseded</option>
                    </select>
                    <button type="button" className="text-button" onClick={() => removeSource(item.id)}>Remove</button>
                  </div>
                </div>
              ))}
              {draft.sources.length === 0 && <p className="municipalstrayanimalsterilizationvaccinationcontacts-empty">No sources added yet. Unknown information stays unverified.</p>}
            </div>
          </article>

          <article className="municipalstrayanimalsterilizationvaccinationcontacts-card">
            <p className="municipalstrayanimalsterilizationvaccinationcontacts-eyebrow">Step 3</p>
            <h2>Private preparation notes</h2>
            <p className="municipalstrayanimalsterilizationvaccinationcontacts-muted">Use general notes only. Do not enter identifiers, account details, medical history or confidential documents.</p>
            <textarea className="municipalstrayanimalsterilizationvaccinationcontacts-notes" value={draft.notes}
              onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))}
              rows="5" maxLength="1500" placeholder="Add non-sensitive reminders…" />
            <div className="municipalstrayanimalsterilizationvaccinationcontacts-actions">
              <button type="button" onClick={exportSummary}>Download preparation summary</button>
              <button type="button" className="secondary" onClick={() => window.print()}>Print checklist</button>
              <button type="button" className="danger" onClick={clearDraft}>Clear local draft</button>
            </div>
            <p className="municipalstrayanimalsterilizationvaccinationcontacts-muted" role="status" aria-live="polite">{announcement}</p>
          </article>
        </section>

        <aside className="municipalstrayanimalsterilizationvaccinationcontacts-side">
          <article className="municipalstrayanimalsterilizationvaccinationcontacts-card">
            <p className="municipalstrayanimalsterilizationvaccinationcontacts-eyebrow">Source review</p>
            <h2>Before relying on a detail</h2>
            <ul>
              <li>Confirm the issuing authority and jurisdiction.</li>
              <li>Check the notice date and effective period.</li>
              <li>Look for amendments or superseding publications.</li>
              <li>Keep official rules separate from general guidance.</li>
              <li>Mark missing details as unavailable, not assumed.</li>
            </ul>
          </article>
          <article className="municipalstrayanimalsterilizationvaccinationcontacts-card">
            <p className="municipalstrayanimalsterilizationvaccinationcontacts-eyebrow">Checklist groups</p>
            <h2>Sections</h2>
            <ul>{FEATURE.groups.map((item) => <li key={item}>{item}</li>)}</ul>
          </article>
          <article className="municipalstrayanimalsterilizationvaccinationcontacts-card">
            <p className="municipalstrayanimalsterilizationvaccinationcontacts-eyebrow">Draft status</p>
            <h2>Saved on this device</h2>
            <p className="municipalstrayanimalsterilizationvaccinationcontacts-muted">Checklist progress, public source metadata and notes are saved in this browser only. They are not sent to a government department.</p>
            <p>{completedTasks.length} checks completed.</p>
          </article>
        </aside>
      </div>
    </main>
  );
}
