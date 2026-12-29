import { useEffect, useMemo, useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { MUTATION_SOURCES, MUTATION_STAGES, PREPARATION_CHECKLIST, LOCAL_AREAS } from './catalog.js';
import {
  EMPTY_EVENT, EMPTY_SOURCE, EVENT_STAGES, EVIDENCE_STATES, JURISDICTIONS,
  buildCaseSummary, compareTimeline, findSources, mapAuthorities, privateTextSafe,
  sourceState, validateEvent, validateSource,
} from './engine.js';
import './workspace.css';

const LEGACY_KEY = 'land-record-mutation-audit-workspace:draft:v1';
const EMPTY_DRAFT = { parcelLabel: '', jurisdiction: '', district: '', events: [], sources: [], notes: '', observations: '', checklist: [] };
const REASONS = ['broken_link', 'wrong_jurisdiction', 'outdated', 'conflict'];
const LABELS = { broken_link: 'Broken link', wrong_jurisdiction: 'Wrong jurisdiction', outdated: 'Outdated', conflict: 'Conflicting information' };
const endpoint = '/api/land-mutation-audit/';

async function request(path, { token, body } = {}) {
  const response = await fetch(endpoint + path, {
    method: body ? 'POST' : 'GET',
    headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Service unavailable.');
  return data;
}

function download(content) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'land-mutation-objection-preparation.txt';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function readDraft(key) {
  const raw = JSON.parse(localStorage.getItem(key) || 'null');
  if (!raw || !Array.isArray(raw.events) || !Array.isArray(raw.sources)) throw new Error('No valid saved draft.');
  const text = (value, max) => typeof value === 'string' && value.length <= max && privateTextSafe(value) ? value : '';
  return {
    parcelLabel: text(raw.parcelLabel, 100),
    jurisdiction: JURISDICTIONS.includes(raw.jurisdiction) ? raw.jurisdiction : 'Other / unlisted',
    district: (LOCAL_AREAS[raw.jurisdiction] || []).includes(raw.district) ? raw.district : '',
    notes: text(raw.notes, 5000), observations: text(raw.observations, 1200),
    checklist: Array.isArray(raw.checklist) ? raw.checklist.filter((i) => Number.isInteger(i) && i >= 0 && i < PREPARATION_CHECKLIST.length) : [],
    events: raw.events.filter((e) => e && validateEvent(e).valid && typeof e.id === 'string'),
    sources: raw.sources.filter((s) => s && validateSource(s).valid),
  };
}

export default function Workspace() {
  const auth = useOptionalAuth();
  const user = auth?.user;
  return <MutationWorkspace key={user?.id || 'guest'} user={user} getSessionToken={auth?.getSessionToken} />;
}

function MutationWorkspace({ user, getSessionToken }) {
  const storageKey = LEGACY_KEY + ':' + (user?.id ? 'user:' + user.id : 'guest');
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [event, setEvent] = useState(EMPTY_EVENT);
  const [source, setSource] = useState(EMPTY_SOURCE);
  const [catalog, setCatalog] = useState(() => MUTATION_SOURCES.map((s) => ({ ...s, status: 'needs_review' })));
  const [network, setNetwork] = useState('loading');
  const [filters, setFilters] = useState({ query: '', jurisdiction: '', district: '', category: '', stage: '' });
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState([]);
  const [summary, setSummary] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [correctionReason, setCorrectionReason] = useState('outdated');
  const [queue, setQueue] = useState(null);
  const [reviewId, setReviewId] = useState('');
  const [reviewAction, setReviewAction] = useState('revise');
  const [reviewReason, setReviewReason] = useState('source_checked');
  const [verifiedOn, setVerifiedOn] = useState('');
  const [receipt, setReceipt] = useState('');

  useEffect(() => {
    let active = true;
    request('catalog').then((data) => {
      if (!active) return;
      if (Array.isArray(data.sources)) setCatalog(data.reviewState === 'available' ? data.sources : data.sources.map((s) => ({ ...s, status: 'needs_review' })));
      setNetwork(data.reviewState === 'available' ? 'ready' : 'partial');
    }).catch(() => { if (active) setNetwork('offline'); });
    return () => { active = false; };
  }, []);

  const results = useMemo(() => findSources(filters, catalog), [filters, catalog]);
  const timeline = useMemo(() => compareTimeline(draft.events), [draft.events]);
  const stageMap = mapAuthorities(draft.jurisdiction, 'objection', catalog, draft.district);
  function changeDraft(patch) {
    setDraft((old) => ({ ...old, ...patch }));
    setSummary('');
    setReviewed(false);
  }
  function addEvent(e) {
    e.preventDefault();
    const result = validateEvent(event);
    setErrors(result.errors);
    if (!result.valid) return;
    changeDraft({ events: [...draft.events, { ...event, id: crypto.randomUUID() }] });
    setEvent(EMPTY_EVENT);
    setMessage('Observation added to the private chronology.');
  }
  function addSource(e) {
    e.preventDefault();
    const result = validateSource(source);
    setErrors(result.errors);
    if (!result.valid) return;
    changeDraft({ sources: [...draft.sources, { ...source, status: 'needs_review' }] });
    setSource(EMPTY_SOURCE);
    setMessage('User-entered source saved as unverified.');
  }
  function toggleSource(item) {
    const exists = draft.sources.some((s) => s.id === item.id);
    changeDraft({ sources: exists ? draft.sources.filter((s) => s.id !== item.id) : [...draft.sources, item] });
  }
  function saveDraft() {
    if (![draft.parcelLabel, draft.jurisdiction, draft.notes, draft.observations].every(privateTextSafe)) {
      setMessage('Remove personal identifiers or credentials before saving.'); return;
    }
    try { localStorage.setItem(storageKey, JSON.stringify(draft)); setMessage('Private draft saved on this device until cleared.'); }
    catch { setMessage('Storage unavailable. Prepare an export instead.'); }
  }
  function restoreDraft() {
    try {
      const key = !user?.id && !localStorage.getItem(storageKey) ? LEGACY_KEY : storageKey;
      const restored = readDraft(key);
      restored.sources = restored.sources.map((s) => catalog.find((r) => r.id && r.id === s.id) || { ...s, status: 'needs_review' });
      changeDraft(restored); setErrors([]); setMessage('Local draft restored.');
    }
    catch { setMessage('No valid saved draft was found.'); }
  }
  function clearDraft() {
    try {
      localStorage.removeItem(storageKey);
      if (!user?.id) localStorage.removeItem(LEGACY_KEY);
    } catch { /* Storage may be unavailable. */ }
    changeDraft(EMPTY_DRAFT); setEvent(EMPTY_EVENT); setSource(EMPTY_SOURCE); setErrors([]);
    setMessage('Current draft and saved copy cleared.');
  }
  function prepare() {
    const fields = [draft.parcelLabel, draft.jurisdiction, draft.notes, draft.observations,
      ...draft.events.flatMap((e) => [e.description, e.reference || '', e.evidenceNote || ''])];
    if (!fields.every(privateTextSafe)) { setMessage('Remove personal identifiers or credentials before preparing a summary.'); return; }
    setSummary(buildCaseSummary(draft)); setReviewed(false); setMessage('Review and edit the dated summary before exporting.');
  }
  async function sendCorrection(id) {
    try {
      const result = await request('corrections', { body: { sourceId: id, reason: correctionReason } });
      setMessage('Correction queued for maintainer review. Receipt ' + result.receipt);
    } catch (error) { setMessage(error.message || 'Correction service unavailable.'); }
  }
  async function loadQueue() {
    try {
      const token = await getSessionToken?.();
      if (!token) throw new Error('A verified session is required.');
      const data = await request('reviews', { token });
      setQueue(data); setMessage('Review queue loaded.');
    } catch (error) { setQueue(null); setMessage(error.message); }
  }
  async function submitReview(e) {
    e.preventDefault();
    try {
      const token = await getSessionToken?.();
      if (!token) throw new Error('A verified session is required.');
      const selected = queue?.sources.find((s) => s.id === reviewId);
      if (!selected) throw new Error('Select a source.');
      await request('review', { token, body: { sourceId: reviewId, action: reviewAction,
        reason: reviewReason, verifiedOn, expectedRevision: selected.revision || 0, receipt: receipt || undefined } });
      const refreshed = await request('catalog');
      setCatalog(refreshed.sources.map((s) => refreshed.reviewState === 'available' ? s : { ...s, status: 'needs_review' }));
      setNetwork(refreshed.reviewState === 'available' ? 'ready' : 'partial');
      setDraft((old) => ({ ...old, sources: old.sources.map((s) => refreshed.sources.find((r) => r.id === s.id) || s) }));
      setSummary(''); setReviewed(false); setReceipt('');
      await loadQueue();
    } catch (error) { setMessage(error.message); }
  }

  return (
    <main className="mutation-audit">
      <header className="mutation-audit__hero">
        <p className="mutation-audit__eyebrow">Civic Help Setu · Private preparation workspace</p>
        <h1>Land Record Mutation Audit Trail and Objection Preparation</h1>
        <p>Compare a recorded status with your copies, note gaps and prepare questions for the responsible revenue office. This workspace cannot determine title, certify ownership or file an objection.</p>
      </header>
      <p role="status" aria-live="polite" className="mutation-audit__notice">{message}</p>
      <section className="mutation-audit__panel">
        <h2>1. Identify the jurisdiction</h2>
        <label>State or jurisdiction
            <select value={draft.jurisdiction} onChange={(e) => changeDraft({ jurisdiction: e.target.value, district: '' })}>
            <option value="">Select jurisdiction</option>
            {JURISDICTIONS.map((j) => <option key={j}>{j}</option>)}
          </select>
        </label>
        <label>District (only where listed)
          <select value={draft.district} onChange={(e) => changeDraft({ district: e.target.value })}>
            <option value="">Unknown or not listed</option>
            {(LOCAL_AREAS[draft.jurisdiction] || []).map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
        <label>Non-identifying record label
          <input maxLength={100} value={draft.parcelLabel} onChange={(e) => changeDraft({ parcelLabel: e.target.value })} placeholder="e.g. Record A" />
        </label>
        <p>For objections, check the competent revenue or appellate authority shown on the notice. {stageMap.tip}</p>
        <p className="mutation-audit__hint">Do not enter names, addresses, identity numbers, passwords, OTPs or bank details. No files are uploaded.</p>
        <details><summary>Understand the workflow</summary>
          <ol>{MUTATION_STAGES.map((s) => {
            const mapping = mapAuthorities(draft.jurisdiction, s.id, catalog, draft.district);
            return <li key={s.id}><strong>{s.label}</strong> · {mapping.authority}. {mapping.tip}
              <p>{mapping.sources.length ? 'References: ' + mapping.sources.map((r) => r.title + ' (' + sourceState(r) + ')').join('; ') : 'No scoped reference available. Confirm with the local office.'}</p>
            </li>;
          })}</ol>
          <p>Stages are explanatory and may differ by state and case. Confirm the actual procedure with the office.</p>
        </details>
      </section>
      <section className="mutation-audit__panel">
        <h2>2. Compare the chronology</h2>
        <form onSubmit={addEvent} className="mutation-audit__form">
          <label>Date <input type="date" required value={event.date} onChange={(e) => setEvent({ ...event, date: e.target.value })} /></label>
          <label>Stage <select value={event.stage} onChange={(e) => setEvent({ ...event, stage: e.target.value })}>
            {EVENT_STAGES.map((s) => <option key={s}>{s}</option>)}
          </select></label>
          <label className="mutation-audit__wide">What does the recorded status say?
            <textarea required maxLength={1200} value={event.description} onChange={(e) => setEvent({ ...event, description: e.target.value })} />
          </label>
          <label>Evidence comparison <select value={event.evidence} onChange={(e) => setEvent({ ...event, evidence: e.target.value })}>
            {EVIDENCE_STATES.map((s) => <option key={s}>{s}</option>)}
          </select></label>
          <label>Redacted evidence note (optional) <input maxLength={300} value={event.evidenceNote} onChange={(e) => setEvent({ ...event, evidenceNote: e.target.value })} /></label>
          <label>Redacted reference (optional) <input maxLength={80} value={event.reference} onChange={(e) => setEvent({ ...event, reference: e.target.value })} /></label>
          {errors.length > 0 && <ul role="alert" className="mutation-audit__errors">{errors.map((x) => <li key={x}>{x}</li>)}</ul>}
          <button>Add timeline event</button>
        </form>
        {timeline.length === 0 ? <p>No events recorded.</p> : <ol className="mutation-audit__timeline">
          {timeline.map((e) => <li key={e.id}><time dateTime={e.date}>{e.date}</time><strong>{e.stage}</strong>
            <p>{e.description}</p><p>Resident comparison: {e.comparison}{e.evidenceNote ? ' · ' + e.evidenceNote : ''}</p>
            {e.reference && <small>Reference: {e.reference}</small>}
            {e.gapDays !== null && <p>{e.gapDays} days since previous event. Ask the office about unexplained gaps.</p>}
            <button type="button" className="mutation-audit__remove" onClick={() => changeDraft({ events: draft.events.filter((x) => x.id !== e.id) })}>Remove event</button>
          </li>)}
        </ol>}
      </section>
      <section className="mutation-audit__panel">
        <h2>3. Find official references</h2>
        <p>Matches use title, authority, jurisdiction, category, stage and ID. Results are navigation aids, not eligibility decisions.</p>
        {network !== 'ready' && <p role="status">{network === 'loading' ? 'Loading review status.' : 'Live review status unavailable. Bundled links may be outdated; verify directly.'}</p>}
        <div className="mutation-audit__form">
          <label>Search <input value={filters.query} onChange={(e) => setFilters({ ...filters, query: e.target.value })} /></label>
          {['jurisdiction', ...(filters.jurisdiction ? ['district'] : []), 'category', 'stage'].map((field) => <label key={field}>{field}
            <select value={filters[field]} onChange={(e) => setFilters({
              ...filters, [field]: e.target.value, ...(field === 'jurisdiction' ? { district: '' } : {}),
            })}>
              <option value="">All</option>
              {(field === 'jurisdiction' ? JURISDICTIONS : field === 'district' ? (LOCAL_AREAS[filters.jurisdiction] || []) : field === 'category' ? ['portal', 'guidance'] : MUTATION_STAGES.map((s) => s.id))
                .map((v) => <option key={v}>{v}</option>)}
            </select>
          </label>)}
          <button type="button" onClick={() => setFilters({ query: '', jurisdiction: '', district: '', category: '', stage: '' })}>Reset filters</button>
        </div>
        <p role="status">{results.length} matching references</p>
        {results.length === 0 && <p>No references match these filters. Reset the filters or confirm the source with the relevant office.</p>}
        <label>Correction reason <select value={correctionReason} onChange={(e) => setCorrectionReason(e.target.value)}>
          {REASONS.map((r) => <option key={r} value={r}>{LABELS[r]}</option>)}
        </select></label>
        <ul className="mutation-audit__sources">
          {results.map((s) => <li key={s.id}><strong>{s.title}</strong><span>{s.authority} · {s.jurisdiction}</span>
            <small>{sourceState(s)} · checked {s.verifiedOn} · publication {s.publishedOn || 'not provided'}</small>
            <a href={s.url} target="_blank" rel="noreferrer">Visit official source (leaves Civic Help Setu)</a>
            <div className="mutation-audit__actions">
              <button type="button" onClick={() => toggleSource(s)}>{draft.sources.some((x) => x.id === s.id) ? 'Remove from summary' : 'Include reference'}</button>
              <button type="button" onClick={() => sendCorrection(s.id)}>Request correction</button>
            </div>
          </li>)}
        </ul>
        <details><summary>Add a private source reference</summary>
          <form onSubmit={addSource} className="mutation-audit__form">
            {['title', 'authority', 'jurisdiction', 'url', 'verifiedOn', 'publishedOn'].map((field) => <label key={field}>{field}
              <input type={field.endsWith('On') ? 'date' : field === 'url' ? 'url' : 'text'}
                required={field !== 'publishedOn'} maxLength={field === 'url' ? 500 : 160} value={source[field]}
                onChange={(e) => setSource({ ...source, [field]: e.target.value })} />
            </label>)}
            <button>Add private source</button>
          </form>
          {errors.length > 0 && <ul role="alert">{errors.map((x) => <li key={x}>{x}</li>)}</ul>}
        </details>
        <ul>{draft.sources.map((s, i) => <li key={i}>{s.title} · {sourceState(s)}
          <button type="button" className="mutation-audit__remove" onClick={() => changeDraft({ sources: draft.sources.filter((_, n) => n !== i) })}>Remove reference</button>
        </li>)}</ul>
      </section>
      <section className="mutation-audit__panel">
        <h2>4. Prepare an objection</h2>
        <fieldset className="mutation-audit__checklist"><legend>Preparation checklist</legend>
          {PREPARATION_CHECKLIST.map((item, i) => <label key={item} className="mutation-audit__check">
            <input type="checkbox" checked={(draft.checklist || []).includes(i)} onChange={(e) => changeDraft({
              checklist: e.target.checked ? [...(draft.checklist || []), i] : (draft.checklist || []).filter((n) => n !== i),
            })} /> {item}
          </label>)}
        </fieldset>
        <label>Resident observations (unverified) <textarea maxLength={1200} value={draft.observations} onChange={(e) => changeDraft({ observations: e.target.value })} /></label>
        <label>Questions for the authority <textarea maxLength={5000} value={draft.notes} onChange={(e) => changeDraft({ notes: e.target.value })} /></label>
        <div className="mutation-audit__actions">
          <button type="button" onClick={saveDraft}>Save locally</button>
          <button type="button" onClick={restoreDraft}>Restore local draft</button>
          <button type="button" onClick={clearDraft}>Clear draft</button>
          <button type="button" onClick={prepare}>Prepare dated summary</button>
        </div>
        <p className="mutation-audit__hint">Local saving is optional. Saved drafts remain on this device until cleared. Avoid shared devices. No evidence files are stored or sent.</p>
        {summary && <div className="mutation-audit__summary">
          <label>Edit summary <textarea rows={12} value={summary} onChange={(e) => { setSummary(e.target.value); setReviewed(false); }} /></label>
          <label className="mutation-audit__check"><input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} /> I reviewed this summary and removed private details.</label>
          <button type="button" disabled={!reviewed || !privateTextSafe(summary)} onClick={() => download(summary)}>Download reviewed summary</button>
          <button type="button" disabled={!reviewed || !privateTextSafe(summary)} onClick={() => window.print()}>Print reviewed summary</button>
          {reviewed && privateTextSafe(summary) && <pre className="mutation-audit__print">{summary}</pre>}
        </div>}
      </section>
      {user?.role === 'admin' && <section className="mutation-audit__panel">
        <h2>Maintainer source review</h2>
        <button type="button" onClick={loadQueue}>Load authorized queue</button>
        {queue && <form className="mutation-audit__form" onSubmit={submitReview}>
          <label>Source <select required value={reviewId} onChange={(e) => { setReviewId(e.target.value); setReceipt(''); }}>
            <option value="">Select source</option>{queue.sources.map((s) => <option key={s.id} value={s.id}>{s.id} · {s.status}</option>)}
          </select></label>
          <label>Action <select value={reviewAction} onChange={(e) => setReviewAction(e.target.value)}>
            {['approve', 'revise', 'retire'].map((v) => <option key={v}>{v}</option>)}
          </select></label>
          <label>Reason <select value={reviewReason} onChange={(e) => setReviewReason(e.target.value)}>
            {['source_checked', 'broken_link', 'wrong_jurisdiction', 'outdated', 'conflict', 'withdrawn'].map((v) => <option key={v}>{v}</option>)}
          </select></label>
          <label>Verification date for approval <input type="date" value={verifiedOn} onChange={(e) => setVerifiedOn(e.target.value)} /></label>
          <label>Pending correction <select value={receipt} onChange={(e) => setReceipt(e.target.value)}>
            <option value="">None</option>{queue.corrections.filter((c) => c.sourceId === reviewId).map((c) => <option key={c.receipt} value={c.receipt}>{LABELS[c.reason]} · {c.receipt}</option>)}
          </select></label>
          <button>Save review decision</button>
          <p>Recent audit entries: {queue.audit.length}. Permissions are checked by the server.</p>
        </form>}
      </section>}
      <footer className="mutation-audit__footer">Check current rules, deadlines and submission channels with the responsible authority. External sites may request information under their own policies. No application has been submitted here.</footer>
    </main>
  );
}
