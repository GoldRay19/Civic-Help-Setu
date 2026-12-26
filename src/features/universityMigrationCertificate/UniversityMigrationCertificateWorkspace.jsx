import { useEffect, useMemo, useState } from 'react';
import { FEATURE, EMPTY_SOURCE } from './data.js';
import { filterTasks, freshness, progress, readDraft, sourceCsv, validateSource } from './engine.js';
import { REVIEW_GUIDE, groupReviewGuide } from './reviewGuide.js';
import { classifySource, summarizeSourceRegister, sourceReviewMessage } from './sourceAudit.js';
import './workspace.css';
const KEY = 'public-university-migration-certificate-checklist:local-draft:v1';
function initialDraft() { if (typeof window === 'undefined') return { checked: [], sources: [], notes: '' }; return readDraft(window.localStorage, KEY); }
export default function UniversityMigrationCertificateWorkspace() {
  const [draft, setDraft] = useState(initialDraft);
  const [query, setQuery] = useState(''), [group, setGroup] = useState('all');
  const [source, setSource] = useState(EMPTY_SOURCE), [errors, setErrors] = useState([]);
  const [formOpen, setFormOpen] = useState(false), [guideOpen, setGuideOpen] = useState(false);
  const [message, setMessage] = useState('');
  const visible = useMemo(() => filterTasks(FEATURE.tasks, query, group), [query, group]);
  const totals = progress(FEATURE.tasks, draft.checked), groups = [...new Set(FEATURE.tasks.map((task) => task.group))];
  const guideGroups = groupReviewGuide(), sourceSummary = summarizeSourceRegister(draft.sources);
  useEffect(() => { try { window.localStorage.setItem(KEY, JSON.stringify(draft)); } catch { setMessage('Local storage is unavailable. Export your notes before leaving this page.'); } }, [draft]);
  const toggle = (id) => setDraft((current) => ({ ...current, checked: current.checked.includes(id) ? current.checked.filter((value) => value !== id) : [...current.checked, id] }));
  const saveSource = (event) => {
    event.preventDefault(); const result = validateSource(source); setErrors(result.errors);
    if (!result.valid) return;
    setDraft((current) => ({ ...current, sources: [...current.sources, { ...source, state: 'unverified' }] }));
    setSource(EMPTY_SOURCE); setErrors([]); setFormOpen(false); setMessage('Source saved as unverified. Confirm its contents with the issuing authority.');
  };
  const exportCsv = () => {
    const blob = new Blob([sourceCsv(draft.sources)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = 'public-university-migration-certificate-checklist-source-register.csv'; link.click(); URL.revokeObjectURL(url); setMessage('Source register exported.');
  };
  return <main className="citizen-workspace">
    <header className="citizen-hero"><p className="citizen-kicker">Civic Help Setu · Learn workspace</p><h1>{FEATURE.title}</h1><p>{FEATURE.summary}</p><aside role="note">{FEATURE.disclaimer}</aside></header>
    <section className="citizen-panel" aria-label="Preparation progress"><div className="citizen-progress-heading"><strong>{totals.complete} / {totals.total} prompts reviewed</strong><span>{totals.requiredComplete} / {totals.required} required</span></div><progress value={totals.complete} max={totals.total} /><p>Completion means a prompt has been checked against a source; it is not confirmation of service delivery.</p></section>
    <section className="citizen-panel"><div className="citizen-heading"><div><h2>Citizen preparation checklist</h2><p>Search and review the steps relevant to this service.</p></div></div>
      <div className="citizen-filters"><label>Search checklist<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search topics or steps" /></label><label>Section<select value={group} onChange={(event) => setGroup(event.target.value)}><option value="all">All sections</option>{groups.map((entry) => <option key={entry} value={entry}>{entry}</option>)}</select></label></div>
      {visible.length ? <ul className="citizen-checklist">{visible.map((task) => <li key={task.id}><label className="citizen-check-row"><input type="checkbox" checked={draft.checked.includes(task.id)} onChange={() => toggle(task.id)} /><span><strong>{task.label}</strong><small>{task.group} · {task.required ? 'Required review' : 'Additional review'}</small></span></label></li>)}</ul> : <div className="citizen-empty">No checklist items match the current search.</div>}
    </section>
    <section className="citizen-panel"><div className="citizen-heading"><div><h2>Review method</h2><p>Evidence hints and missing-data rules for each checklist prompt.</p></div><button type="button" onClick={() => setGuideOpen((open) => !open)}>{guideOpen ? 'Hide review method' : 'Show review method'}</button></div>
      {guideOpen && <div className="citizen-review-guide">{Object.entries(guideGroups).map(([heading, entries]) => <section key={heading}><h3>{heading}</h3><ol>{entries.map((entry) => <li key={entry.id}><strong>{entry.prompt}</strong><p>{entry.evidenceHint}</p><small>{entry.missingDataRule}</small></li>)}</ol></section>)}</div>}
      <p className="citizen-muted">Review coverage reference: {REVIEW_GUIDE.length} prompts across {Object.keys(guideGroups).length} sections.</p>
    </section>
    <section className="citizen-panel"><div className="citizen-heading"><div><h2>Source quality summary</h2><p>{sourceReviewMessage(sourceSummary)}</p></div></div>
      <dl className="citizen-source-metrics"><div><dt>Total</dt><dd>{sourceSummary.total}</dd></div><div><dt>Current</dt><dd>{sourceSummary.current}</dd></div><div><dt>Stale</dt><dd>{sourceSummary.stale}</dd></div><div><dt>Unverified</dt><dd>{sourceSummary.unverified}</dd></div><div><dt>Incomplete</dt><dd>{sourceSummary.incomplete}</dd></div></dl>
    </section>
    <section className="citizen-panel"><div className="citizen-heading"><div><h2>Official source register</h2><p>{FEATURE.sourcePolicy}</p></div><button type="button" onClick={() => setFormOpen((open) => !open)}>{formOpen ? 'Close' : 'Add source'}</button></div>
      {formOpen && <form className="citizen-form" onSubmit={saveSource}>
        <label>Issuing authority<input value={source.authority} onChange={(e) => setSource({ ...source, authority: e.target.value })} required /></label><label>Jurisdiction<input value={source.jurisdiction} onChange={(e) => setSource({ ...source, jurisdiction: e.target.value })} required /></label><label>Notice / directory reference<input value={source.reference} onChange={(e) => setSource({ ...source, reference: e.target.value })} required /></label><label>Official HTTPS URL<input type="url" value={source.url} onChange={(e) => setSource({ ...source, url: e.target.value })} required /></label><label>Publication date<input type="date" value={source.publishedAt} onChange={(e) => setSource({ ...source, publishedAt: e.target.value })} /></label><label>Last verified date<input type="date" value={source.verifiedAt} onChange={(e) => setSource({ ...source, verifiedAt: e.target.value })} /></label><label>Page / section reference<input value={source.section} onChange={(e) => setSource({ ...source, section: e.target.value })} /></label>
        {errors.length > 0 && <ul className="citizen-errors">{errors.map((error) => <li key={error}>{error}</li>)}</ul>}<button type="submit">Save as unverified</button></form>}
      {draft.sources.length === 0 ? <div className="citizen-empty"><strong>No source records added.</strong><p>Add an official notice or directory entry. No authority-specific records are pre-filled or invented.</p></div> : <ul className="citizen-sources">{draft.sources.map((entry, index) => { const audit = classifySource(entry); return <li key={entry.url + index}><div><strong>{entry.authority}</strong><span>{entry.jurisdiction} · {entry.reference}</span><a href={entry.url} target="_blank" rel="noreferrer">{entry.url}</a><small>Publication: {entry.publishedAt || 'Not stated'} · Checked: {entry.verifiedAt || 'Not stated'} · {freshness(entry)}</small>{audit.reviewReasons.length > 0 && <ul className="citizen-errors">{audit.reviewReasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>}</div><button type="button" className="citizen-quiet" onClick={() => setDraft((current) => ({ ...current, sources: current.sources.filter((_, i) => i !== index) }))}>Remove</button></li>; })}</ul>}
      <button type="button" className="citizen-secondary" onClick={exportCsv}>Export source register (CSV)</button>
    </section>
    <section className="citizen-panel"><h2>Local working notes</h2><p>Do not enter personal identifiers, private contact details or confidential records.</p><textarea rows="5" maxLength="3000" value={draft.notes} onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))} placeholder="Add neutral notes and public-source references…" /><div className="citizen-actions"><button type="button" onClick={() => window.print()}>Print checklist</button><button type="button" className="citizen-secondary" onClick={() => { setDraft({ checked: [], sources: [], notes: '' }); setMessage('Local draft cleared.'); }}>Clear local draft</button></div></section>
    <p className="citizen-live" role="status" aria-live="polite">{message}</p><footer className="citizen-footnote"><strong>Jurisdiction:</strong> {FEATURE.jurisdictionNote}<p>Check the latest official publication before relying on a schedule, contact, fee, eligibility rule or procedure.</p></footer>
  </main>;
}
