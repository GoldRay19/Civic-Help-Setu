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

const STORAGE_KEY = [FEATURE.slug, 'draft', 'v1'].join(':');

function emptyDraft() {
  return { checked: [], sources: [], notes: '' };
}

function initialDraft() {
  if (typeof window === 'undefined') return emptyDraft();
  return readDraft(window.localStorage, STORAGE_KEY);
}

function downloadFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

function createSourceId() {
  return globalThis.crypto?.randomUUID?.()
    || [Date.now(), Math.random().toString(36).slice(2)].join('-');
}

function SourceField({ label, value, onChange, type = 'text', placeholder = '' }) {
  return (
    <label className="source-field">
      <span>{label}</span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export default function Workspace() {
  const [draft, setDraft] = useState(initialDraft);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('all');
  const [source, setSource] = useState(EMPTY_SOURCE);
  const [errors, setErrors] = useState([]);
  const [sourceFormOpen, setSourceFormOpen] = useState(false);
  const [status, setStatus] = useState('');

  const progress = getProgress(FEATURE.tasks, draft.checked);
  const visibleTasks = useMemo(
    () => filterTasks(FEATURE.tasks, query, group),
    [query, group],
  );
  const sourceSummary = summarizeSources(draft.sources);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch {
      setStatus('Browser storage is unavailable. Export your work before leaving this page.');
    }
  }, [draft]);

  function updateSource(field, value) {
    setSource((current) => ({ ...current, [field]: value }));
  }

  function toggleTask(taskId) {
    setDraft((current) => ({
      ...current,
      checked: current.checked.includes(taskId)
        ? current.checked.filter((id) => id !== taskId)
        : [...current.checked, taskId],
    }));
  }

  function addSource(event) {
    event.preventDefault();
    const result = validateSource(source);
    setErrors(result.errors);
    if (!result.valid) return;

    setDraft((current) => ({
      ...current,
      sources: [...current.sources, { ...source, id: createSourceId() }],
    }));
    setSource(EMPTY_SOURCE);
    setErrors([]);
    setSourceFormOpen(false);
    setStatus('Official source metadata saved on this device.');
  }

  function removeSource(sourceId) {
    setDraft((current) => ({
      ...current,
      sources: current.sources.filter((item) => item.id !== sourceId),
    }));
  }

  function updateSourceStatus(sourceId, nextStatus) {
    setDraft((current) => ({
      ...current,
      sources: current.sources.map((item) => (
        item.id === sourceId ? { ...item, status: nextStatus } : item
      )),
    }));
  }

  function exportSummary() {
    downloadFile(
      [FEATURE.slug, 'summary.txt'].join('-'),
      buildPreparationSummary(FEATURE, draft),
    );
    setStatus('Preparation summary downloaded.');
  }

  function exportSources() {
    downloadFile(
      [FEATURE.slug, 'sources.csv'].join('-'),
      sourcesToCsv(draft.sources),
      'text/csv;charset=utf-8',
    );
    setStatus('Source register exported as CSV.');
  }

  function clearDraft() {
    if (!window.confirm('Clear this saved browser draft?')) return;
    setDraft(emptyDraft());
    setStatus('Local draft cleared.');
  }

  return (
    <main className="civic-workspace">
      <header className="civic-hero">
        <p className="eyebrow">Civic service preparation workspace</p>
        <h1>{FEATURE.title}</h1>
        <p>{FEATURE.summary}</p>
        <div className="notice">
          <strong>Important:</strong> {FEATURE.warning}
        </div>
      </header>

      <section className="progress-card" aria-label="Checklist progress">
        <div className="progress-label">
          <strong>Preparation progress</strong>
          <span>{progress.complete}/{progress.total} complete · {progress.percent}%</span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-valuenow={progress.percent}
          aria-valuemin="0"
          aria-valuemax="100"
          aria-label="Checklist completion"
        >
          <span style={{ width: progress.percent + '%' }} />
        </div>
        <p>{progress.requiredComplete} of {progress.required} required checks complete.</p>
      </section>

      <div className="workspace-grid">
        <section className="workspace-main" aria-label="Preparation tools">
          <article className="panel">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Step 1</p>
                <h2>Preparation checklist</h2>
              </div>
              <span>{visibleTasks.length} shown</span>
            </div>

            <label className="field">
              <span>Search checklist</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search requirements…"
              />
            </label>

            <label className="field">
              <span>Filter section</span>
              <select value={group} onChange={(event) => setGroup(event.target.value)}>
                <option value="all">All sections</option>
                {FEATURE.groups.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>

            <div className="task-list">
              {visibleTasks.map((task) => (
                <label
                  className={'task ' + (draft.checked.includes(task.id) ? 'done' : '')}
                  key={task.id}
                >
                  <input
                    type="checkbox"
                    checked={draft.checked.includes(task.id)}
                    onChange={() => toggleTask(task.id)}
                  />
                  <span>
                    <strong>{task.label}</strong>
                    <small>{task.group} · {task.required ? 'Required' : 'Additional'} check</small>
                  </span>
                </label>
              ))}
              {visibleTasks.length === 0 && (
                <p className="empty">No checklist items match this search.</p>
              )}
            </div>
          </article>

          <article className="panel">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Step 2</p>
                <h2>Official source register</h2>
              </div>
              <span>{draft.sources.length} sources</span>
            </div>
            <p className="muted">
              Record public official sources, jurisdiction and verification dates.
              A URL alone does not establish that a requirement is current.
            </p>

            <div className="source-stats" aria-label="Source freshness summary">
              <span>Current: {sourceSummary.current}</span>
              <span>Stale: {sourceSummary.stale}</span>
              <span>Unverified: {sourceSummary.unverified}</span>
              <span>Superseded: {sourceSummary.superseded}</span>
            </div>

            <div className="actions">
              <button type="button" onClick={() => setSourceFormOpen((open) => !open)}>
                {sourceFormOpen ? 'Close form' : 'Add official source'}
              </button>
              <button type="button" className="secondary" onClick={exportSources}>
                Export CSV
              </button>
            </div>

            {sourceFormOpen && (
              <form className="source-form" onSubmit={addSource} noValidate>
                <SourceField
                  label="Issuing authority"
                  value={source.authority}
                  onChange={(value) => updateSource('authority', value)}
                />
                <SourceField
                  label="Jurisdiction"
                  value={source.jurisdiction}
                  onChange={(value) => updateSource('jurisdiction', value)}
                />
                <SourceField
                  label="Source title"
                  value={source.title}
                  onChange={(value) => updateSource('title', value)}
                />
                <SourceField
                  label="HTTPS URL"
                  value={source.url}
                  onChange={(value) => updateSource('url', value)}
                  type="url"
                  placeholder="https://…"
                />
                <SourceField
                  label="Publication date"
                  value={source.publishedAt}
                  onChange={(value) => updateSource('publishedAt', value)}
                  type="date"
                />
                <SourceField
                  label="Last verified"
                  value={source.verifiedAt}
                  onChange={(value) => updateSource('verifiedAt', value)}
                  type="date"
                />
                <SourceField
                  label="Relevant page or section"
                  value={source.section}
                  onChange={(value) => updateSource('section', value)}
                />

                {errors.length > 0 && (
                  <ul className="errors" role="alert">
                    {errors.map((error) => <li key={error}>{error}</li>)}
                  </ul>
                )}
                <div className="wide">
                  <button type="submit">Save source</button>
                </div>
              </form>
            )}

            <div className="source-list">
              {draft.sources.map((item) => (
                <div className="source-item" key={item.id}>
                  <div className="source-details">
                    <strong>{item.title}</strong>
                    <p>{item.authority} · {item.jurisdiction}</p>
                    <a href={item.url} target="_blank" rel="noopener noreferrer">{item.url}</a>
                    <small>
                      Verified {item.verifiedAt || 'date not recorded'} · {sourceFreshness(item)}
                    </small>
                  </div>
                  <div className="source-controls">
                    <label>
                      <span className="sr-only">Status for {item.title}</span>
                      <select
                        value={item.status}
                        onChange={(event) => updateSourceStatus(item.id, event.target.value)}
                      >
                        <option value="unverified">Unverified</option>
                        <option value="current">Current</option>
                        <option value="superseded">Superseded</option>
                      </select>
                    </label>
                    <button className="text-button" type="button" onClick={() => removeSource(item.id)}>
                      Remove
                    </button>
                  </div>
                </div>
              ))}
              {draft.sources.length === 0 && (
                <p className="empty">No sources recorded. Unknown details remain unverified.</p>
              )}
            </div>
          </article>

          <article className="panel">
            <p className="eyebrow">Step 3</p>
            <h2>Private preparation notes</h2>
            <p className="muted">
              Use general reminders only. Do not enter passwords, OTPs, full identity numbers
              or confidential records.
            </p>
            <label className="field">
              <span>Non-sensitive notes</span>
              <textarea
                rows="5"
                maxLength="1500"
                value={draft.notes}
                onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))}
                placeholder="Add non-sensitive reminders…"
              />
            </label>
            <div className="actions">
              <button type="button" onClick={exportSummary}>Download preparation summary</button>
              <button type="button" className="secondary" onClick={() => window.print()}>
                Print checklist
              </button>
              <button type="button" className="danger" onClick={clearDraft}>Clear local draft</button>
            </div>
            <p role="status" aria-live="polite" className="muted">{status}</p>
          </article>
        </section>

        <aside className="workspace-side">
          <article className="panel">
            <p className="eyebrow">Source review</p>
            <h2>Before relying on a detail</h2>
            <ul>
              <li>Confirm issuing authority and jurisdiction.</li>
              <li>Check notice date and effective period.</li>
              <li>Look for amendments or superseding notices.</li>
              <li>Separate official requirements from general guidance.</li>
              <li>Mark missing details as unavailable, not assumed.</li>
            </ul>
          </article>
          <article className="panel">
            <p className="eyebrow">Checklist sections</p>
            <h2>Sections</h2>
            <ul>{FEATURE.groups.map((item) => <li key={item}>{item}</li>)}</ul>
          </article>
          <article className="panel">
            <p className="eyebrow">Local draft</p>
            <h2>Saved on this device</h2>
            <p className="muted">
              Your checklist, source metadata and notes remain in this browser.
              They are not submitted to a government department.
            </p>
            <p className="muted">Source types: {FEATURE.sourceTypes.join(' · ')}</p>
          </article>
        </aside>
      </div>
    </main>
  );
}
