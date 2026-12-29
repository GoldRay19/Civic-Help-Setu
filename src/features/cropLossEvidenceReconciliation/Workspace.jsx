import { useState } from 'react';
import { INDIAN_STATES_AND_UTS } from '../../data/jurisdictions';
import { useOptionalAuth } from '../../context/AuthContext';
import { useSourceReviews } from '../../hooks/useSourceReviews';
import { istDay } from '../../services/issue2356ScholarshipAlertService';
import { catalog } from './catalog';
import {
  blankDraft, canAdvance, comparisonFields, draftSummary, evidence, evidenceStates, events, eventLabels, followUpPrompts, recordEvent,
  routes, searchRecords, sourceState, usableRecords, validCatalogHistory, validateDraft,
} from './model';
import './workspace.css';

const endpoint = '/api/crop-loss-source-reviews';
const storageKey = 'civic-crop-loss-evidence-v1';
const validCatalog = validCatalogHistory(catalog);
const directory = { records: validCatalog ? usableRecords(catalog.records) : [], partial: !validCatalog };
const routeLabels = { insurance: 'Crop insurance', relief: 'Disaster relief' };
const stepLabels = ['Choose context', 'Compare evidence', 'Record events', 'Review and export'];
const flagLabels = { broken: 'Broken link', changed: 'Source changed', conflict: 'Conflicting information', appeal: 'Request reconsideration' };

function SourceCard({ record, reviews, admin }) {
  const review = reviews.reviews[record.id];
  const [reason, setReason] = useState('changed');
  const [confirmed, setConfirmed] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const status = sourceState(record, review);
  async function act(action) {
    setBusy(true);
    try {
      await reviews.submit(record, review.revision, action, action === 'publish' ? 'verified' : reason, admin);
      setMessage(action === 'submit' ? 'Source flag sent to site reviewers. No government claim was filed.' : 'Editorial decision recorded.');
    } catch { setMessage('Update unconfirmed. Refresh reviews before retrying.'); }
    finally { setBusy(false); setConfirmed(false); }
  }
  return <article className="crop-card">
    <h3>{record.title}</h3>
    <p>{record.authority} · {record.jurisdiction} · {routeLabels[record.route]}</p>
    <p><strong>{status}</strong> · version {record.version}</p>
    <p>Published {record.source.published || 'date unavailable'} · last checked {review?.checked || record.source.checked}</p>
    {status !== 'Reference checked' && <p className="crop-warning">This reference needs confirmation. Check the issuing authority before relying on it.</p>}
    {review?.publication !== 'withheld' && record.status === 'active' && <>
      <p>{record.note}</p>
      <a href={record.source.url} target="_blank" rel="noopener noreferrer">{record.source.title} (official site, opens new tab)</a>
    </>}
    {review?.publication !== 'withheld' && validCatalog && catalog.archive.some(r => r.id === record.id) && <details>
      <summary>Earlier catalog versions</summary>
      <ol>{catalog.archive.filter(r => r.id === record.id).sort((a, b) => a.version - b.version).map(r =>
        <li key={r.version}>Version {r.version} · {r.status} · checked {r.source.checked} ·
          <a href={r.source.url} target="_blank" rel="noopener noreferrer">Archived source reference</a>
        </li>)}</ol>
    </details>}
    {review && <details>
      <summary>Flag source{admin ? ' or review' : ''}</summary>
      <p>Only the source identifier and selected reason are sent. Do not include claim details.</p>
      <label>Reason<select value={reason} onChange={e => setReason(e.target.value)}>
        {Object.entries(flagLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <button disabled={busy} onClick={() => act('submit')}>Send source flag</button>
      {admin && <fieldset><legend>Site editorial review</legend>
        <label><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /> I checked the issuing authority's source today</label>
        <button disabled={!confirmed || busy} onClick={() => act('publish')}>Verify source</button>
        <button disabled={busy} onClick={() => act('withhold')}>Withhold source</button>
      </fieldset>}
      <p role="status">{message}</p>
    </details>}
  </article>;
}

function Directory({ reviews, admin }) {
  const emptyFilters = { query: '', state: '', district: '', municipality: '', route: '', kind: '', sort: '' };
  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const result = searchRecords(directory.records, filters, page, 3);
  function change(key, value) {
    setFilters(f => ({ ...f, [key]: value, ...(key === 'state' && { district: '', municipality: '' }),
      ...(key === 'district' && { municipality: '' }) }));
    setPage(1);
  }
  return <section aria-labelledby="crop-directory">
    <h2 id="crop-directory">Find official references</h2>
    <p>National references are starting points. State relief information applies only to the named state. No district notification or individual claim status is inferred.</p>
    <div className="crop-grid">
      <label>Search references<input type="search" maxLength={80} value={filters.query} onChange={e => change('query', e.target.value)} /></label>
      <label>State or territory<select value={filters.state} onChange={e => change('state', e.target.value)}>
        <option value="">All states</option>{INDIAN_STATES_AND_UTS.map(s => <option key={s}>{s}</option>)}
      </select></label>
      <label>District (optional)<input maxLength={60} disabled={!filters.state} value={filters.district} onChange={e => change('district', e.target.value)} /></label>
      <label>Municipality (optional)<input maxLength={60} disabled={!filters.district} value={filters.municipality} onChange={e => change('municipality', e.target.value)} /></label>
      <label>Route<select value={filters.route} onChange={e => change('route', e.target.value)}>
        <option value="">All routes</option>{routes.map(r => <option key={r} value={r}>{routeLabels[r]}</option>)}
      </select></label>
      <label>Reference type<select value={filters.kind} onChange={e => change('kind', e.target.value)}>
        <option value="">All types</option><option value="guidance">Guidance</option><option value="channel">Reporting channel</option>
      </select></label>
      <label>Sort<select value={filters.sort} onChange={e => change('sort', e.target.value)}>
        <option value="">Title</option><option value="authority">Authority</option>
      </select></label>
    </div>
    <button onClick={() => { setFilters(emptyFilters); setPage(1); }}>Reset filters</button>
    <p role="status">{{
      loading: 'Loading editorial reviews…', offline: 'Offline. References may have changed; verify directly when connected.',
      failed: 'Review service unavailable. Confirm the source directly or retry.',
      partial: 'Some editorial reviews are unavailable. Confirm source details directly.',
    }[reviews.status] || 'Editorial review status loaded.'}</p>
    <button disabled={['loading', 'offline'].includes(reviews.status)} onClick={reviews.reload}>Refresh reviews</button>
    <p role="status">{result.count} references · page {result.current} of {result.pages}. Search matches titles, authority, jurisdiction and route. Broader references remain visible and do not establish local coverage.</p>
    {!result.count && <p>No matching references. Reset filters or check the responsible local office.</p>}
    {result.rows.map(record => <SourceCard key={record.id} record={record} reviews={reviews} admin={admin} />)}
    <button disabled={result.current === 1} onClick={() => setPage(result.current - 1)}>Previous page</button>
    <button disabled={result.current === result.pages} onClick={() => setPage(result.current + 1)}>Next page</button>
  </section>;
}

function Planner({ reviews }) {
  const [draft, setDraft] = useState(blankDraft);
  const [remember, setRemember] = useState(false);
  const [consent, setConsent] = useState(false);
  const [message, setMessage] = useState('');
  const today = istDay(new Date());
  const valid = validateDraft(draft, today);
  const summary = draftSummary(draft, directory.records, reviews);
  function save(next) {
    if (!validateDraft(next, today)) return;
    try { sessionStorage.setItem(storageKey, JSON.stringify(next)); }
    catch { setMessage('Session storage unavailable. Keep this page open to retain your draft.'); }
  }
  function update(patch) {
    const next = { ...draft, ...patch };
    setDraft(next); setConsent(false); setMessage('');
    if (remember) save(next);
  }
  function forget() {
    try { sessionStorage.removeItem(storageKey); } catch { /* storage may be unavailable */ }
    setRemember(false);
  }
  function restore() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
      if (!validateDraft(saved, today)) throw Error('Invalid draft');
      setDraft(saved); setRemember(true); setConsent(false); setMessage('Session draft restored.');
    } catch { setMessage('No valid session draft is available. Start a new checklist.'); }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([summary], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'crop-loss-evidence-summary.txt'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <section aria-labelledby="crop-planner">
    <h2 id="crop-planner">Prepare an evidence comparison</h2>
    <p>Keep original records private. This worksheet does not verify insurance coverage, calculate compensation or submit a claim. Do not enter names, identity numbers, bank details or credentials.</p>
    <label><input type="checkbox" checked={remember} onChange={e => {
      if (e.target.checked) { setRemember(true); save(draft); } else forget();
    }} /> Keep this structured draft in this browser tab session</label>
    <p>Session drafts may be visible to someone using this browser. Remove the draft on a shared device.</p>
    <button onClick={restore}>Restore session draft</button>
    <button onClick={() => { forget(); setDraft(blankDraft()); setConsent(false); setMessage('Draft cleared.'); }}>Clear draft</button>
    <p role="status">{message}</p>
    <h3 aria-live="polite">Step {draft.step + 1} of 4 · {stepLabels[draft.step]}</h3>
    <ol className="crop-progress" aria-label="Preparation progress">
      {stepLabels.map((s, i) => <li key={s} aria-current={i === draft.step ? 'step' : undefined}>{s}</li>)}
    </ol>
    {draft.step === 0 && <div className="crop-grid">
      <label>State or territory (required)<select value={draft.state} onChange={e => update({ state: e.target.value, district: '', municipality: '' })}>
        <option value="">Choose a state</option>{INDIAN_STATES_AND_UTS.map(s => <option key={s}>{s}</option>)}
      </select></label>
      <label>District name (optional, for your summary only)<input value={draft.district} disabled={!draft.state} maxLength={60} onChange={e => update({ district: e.target.value, municipality: '' })} /></label>
      <label>Municipality (optional, for your summary only)<input value={draft.municipality} disabled={!draft.district} maxLength={60} onChange={e => update({ municipality: e.target.value })} /></label>
      <label>Process to check (required)<select value={draft.route} onChange={e => update({ route: e.target.value })}>
        <option value="">Choose a route</option>{routes.map(r => <option key={r} value={r}>{routeLabels[r]}</option>)}
      </select></label>
      <p>Insurance and public disaster relief can have different authorities and requirements. Check each route separately.</p>
      {draft.state && draft.route === 'relief' && draft.state !== 'Maharashtra' &&
        <p>No state relief reference is included for this selection. Ask the district administration for the current official route.</p>}
    </div>}
    {draft.step === 1 && <>
      <p>Mark what you have seen. Use “Different” when records disagree. These are preparation prompts, not mandatory document requirements.</p>
      {evidence.map(([key, title, hint]) => <label className="crop-field" key={key}>{title}
        <small>{hint}</small>
        <select value={draft.checks[key] || 'unknown'} onChange={e => update({ checks: { ...draft.checks, [key]: e.target.value } })}>
          {evidenceStates.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>)}
      <fieldset><legend>Compare your records with the assessment</legend>
        {comparisonFields.map(([key, label, hint]) => <label className="crop-field" key={key}>{label}
          <small>{hint}</small>
          <select value={draft.comparisons[key] || 'unknown'} onChange={e => update({ comparisons: { ...draft.comparisons, [key]: e.target.value } })}>
            <option value="unknown">Not checked or unclear</option><option value="consistent">Appears consistent</option><option value="different">Differences to clarify</option>
          </select>
        </label>)}
      </fieldset>
      {Object.values(draft.comparisons).includes('different') && <p>Ask the responsible office to explain the difference. This is your observation, not an official finding.</p>}
    </>}
    {draft.step === 2 && <>
      <p>Enter only dates you know. Leave missing dates blank. Dates are your notes, not verified status.</p>
      {events.map(key => <label className="crop-field" key={key}>{eventLabels[key]}
        <input type="date" max={today} value={draft.events[key] || ''} onChange={e => {
          if (e.target.value > today) { setMessage('Enter a date no later than today.'); return; }
          const next = recordEvent(draft, key, e.target.value);
          if (!next) { setMessage('Edit history is full. Export and start a new draft.'); return; }
          update(next);
        }} />
      </label>)}
      {!!draft.history.length && <details><summary>Local date-edit history</summary>
        <ol>{draft.history.map((h, index) => <li key={index}>{h.at} · {eventLabels[h.key]} · {h.date || 'Date removed'}</li>)}</ol>
      </details>}
    </>}
    {!valid && <p role="alert">Check the location names and dates. Dates must be valid, in order and not in the future.</p>}
    {draft.step === 3 && <div className="crop-print">
      <h4>Private preparation summary</h4>
      <h4>Questions and next steps</h4>
      <ul>{followUpPrompts(draft).map(s => <li key={s}>{s}</li>)}</ul>
      <pre>{summary}</pre>
      <p>Review before exporting. This summary contains your selected location and dates. No information is sent to an authority.</p>
      <label><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> I have reviewed the summary and want to export it</label>
      <button disabled={!consent || !summary} onClick={download}>Download text</button>
      <button disabled={!consent || !summary} onClick={() => window.print()}>Print summary</button>
    </div>}
    <div className="crop-actions">
      {draft.step > 0 && <button onClick={() => update({ step: draft.step - 1 })}>Previous step</button>}
      {draft.step < 3 && <button disabled={!canAdvance(draft, today)} onClick={() => update({ step: draft.step + 1 })}>Next step</button>}
    </div>
  </section>;
}

export default function Workspace() {
  const auth = useOptionalAuth();
  const admin = auth?.user?.isClerk && auth.user.role === 'admin' ? auth : null;
  const reviews = useSourceReviews(endpoint, directory);
  return <main className="crop-workspace">
    <header>
      <p>Citizen preparation workspace</p>
      <h1>District crop-loss assessment and claim evidence reconciliation</h1>
      <p>Compare the records you hold with an assessment or response, identify gaps, and prepare questions for the responsible authority. Report a loss promptly through the applicable official channel.</p>
    </header>
    <Planner reviews={reviews.reviews} />
    <Directory reviews={reviews} admin={admin} />
  </main>;
}
