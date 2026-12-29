import { useContext, useEffect, useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { LanguageContext } from '../../context/LanguageContext';
import { withCsrfHeaders } from '../../utils/csrf';
import { CHECKS, GUIDANCE, JURISDICTIONS, REASONS, TYPES, authorityFor, compareClaim, freshness, safeText,
  searchRecords, summarize, validateDraft } from './model.js';
import { messages } from './translations.js';
import './workspace.css';

const initialDraft = { recordId: '', period: '', cohort: '', denominator: 'unspecified', value: null, note: '', action: '', actionDate: '', checks: [] };
const reasons = { incorrect_value: 'Value may differ', wrong_period: 'Period may differ',
  source_changed: 'Source changed', missing_context: 'Context missing', other: 'Other question' };

async function request(tokenProvider, body, suffix = '', signal) {
  const token = await tokenProvider?.();
  const response = await fetch('/api/skill-outcome-verification' + suffix, {
    method: body ? 'POST' : 'GET', signal, cache: 'no-store',
    headers: withCsrfHeaders({ 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }),
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}
function download(name, content, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function pngData(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function Workspace({ auth }) {
  const language = useContext(LanguageContext)?.language || 'en';
  const copy = messages[language] || messages.en;
  const signedIn = Boolean(auth?.user?.isClerk && auth?.getSessionToken);
  const admin = signedIn && auth.user.role === 'admin';
  const token = signedIn ? auth.getSessionToken : undefined;
  const [data, setData] = useState({ records: GUIDANCE, history: [], queue: [], myCorrections: [] });
  const [load, setLoad] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [filters, setFilters] = useState({ query: '', jurisdiction: '', type: '', status: '', sort: 'title' });
  const [draft, setDraft] = useState(initialDraft);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [reason, setReason] = useState('missing_context');
  const [sourceUrl, setSourceUrl] = useState('');
  const [proposed, setProposed] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [importText, setImportText] = useState('');
  const [localRecovery, setLocalRecovery] = useState(false);
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update); window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    request(token, null, '', controller.signal).then((next) => {
      if (controller.signal.aborted) return;
      if (!Array.isArray(next.records)) throw new Error('Invalid response');
      setData(next); setLoad('ready');
      if (next.draft) {
        setDraft({ ...initialDraft, ...next.draft });
        setSourceUrl(next.records.find((r) => r.id === next.draft.recordId)?.url || '');
      }
      setReviewed(false);
    }).catch(() => { if (!controller.signal.aborted) setLoad('partial'); });
    return () => controller.abort();
  }, [token, attempt]);
  const record = data.records.find((r) => r.id === draft.recordId);
  const results = searchRecords(data.records, filters);
  const updateDraft = (key, value) => { setDraft((d) => ({ ...d, [key]: value })); setReviewed(false); };
  const selectRecord = (r) => {
    setDraft({ ...initialDraft, recordId: r.id }); setSourceUrl(r.url); setProposed('');
    setSummary(''); setReviewed(false); setConfirmed(false);
  };
  async function send(body) {
    if (!signedIn) { setMessage('Sign in with a connected account to use this action.'); return false; }
    setBusy(true);
    try {
      const result = await request(token, body);
      setMessage(result.receipt ? 'Correction queued for review. Receipt ' + result.receipt : 'Action saved.');
      if (body.action !== 'saveDraft' && body.action !== 'upload' && body.action !== 'deleteEvidence') {
        const next = await request(token);
        setData(next); setReviewed(false);
      }
      return true;
    } catch {
      setMessage('Action could not be confirmed. Check your connection, permissions and input, then refresh.');
      return false;
    } finally { setBusy(false); }
  }
  const storageKey = signedIn ? 'skill-outcome-local-v1-' + auth.user.id : null;
  function saveLocal() {
    if (!storageKey || !validateDraft(draft)) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ ...draft, note: '', action: '' }));
      setLocalRecovery(true); setMessage('Non-sensitive comparison fields saved on this browser.');
    } catch { setMessage('Browser storage unavailable.'); }
  }
  function restoreLocal() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (!saved || !validateDraft(saved) || !data.records.some((r) => r.id === saved.recordId)) throw new Error();
      setDraft({ ...initialDraft, ...saved, note: '', action: '' }); setReviewed(false);
      setSourceUrl(data.records.find((r) => r.id === saved.recordId).url); setMessage('Local comparison recovered.');
    } catch { setMessage('No valid local comparison to recover.'); }
  }
  function clearLocal() {
    try { localStorage.removeItem(storageKey); setLocalRecovery(false); setMessage('Local copy removed.'); } catch { setMessage('Browser storage unavailable.'); }
  }
  const updateFilter = (key, value) => setFilters((f) => ({ ...f, [key]: value }));
  const summarySafe = summary.split('\n').every((line) => safeText(line, 300)) && summary.length <= 3000;
  const exportText = () => [summary, '', 'Source: ' + record?.url, 'Reference reviewed: ' + record?.verifiedOn,
    'Summary date: ' + new Date().toISOString().slice(0, 10), 'User-reviewed preparation. No official decision.'].join('\n');
  return <main className="skill-outcome">
    <h1>{copy.title}</h1>
    {language !== 'en' && <p>Interface translation is unofficial. Official source wording remains unchanged. Some controls use English.</p>}
    <p>{copy.notice}</p>
    {!online && <p role="status">Offline. Previously available references remain readable. Server actions are unavailable.</p>}
    <p role="status">{load === 'loading' ? 'Loading published references…' : load === 'partial'
      ? 'Service unavailable. Showing the bundled dated references only.' : 'Published references loaded.'}</p>
    <button onClick={() => { setLoad('loading'); setAttempt((n) => n + 1); }}>Refresh references</button>
    <section aria-labelledby="search-title">
      <h2 id="search-title">{copy.search}</h2>
      <p>Results match every search word and selected filter. A dated reference does not establish eligibility or an official decision.</p>
      <div className="skill-filters">
        <label>Keywords <input value={filters.query} onChange={(e) => updateFilter('query', e.target.value)} /></label>
        <label>Jurisdiction <select value={filters.jurisdiction} onChange={(e) => updateFilter('jurisdiction', e.target.value)}>
          <option value="">All</option>{JURISDICTIONS.map((j) => <option key={j}>{j}</option>)}</select></label>
        <label>Claim type <select value={filters.type} onChange={(e) => updateFilter('type', e.target.value)}>
          <option value="">All</option>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label>Source state <select value={filters.status} onChange={(e) => updateFilter('status', e.target.value)}>
          <option value="">All</option>{['dated_reference', 'stale', 'uncertain', 'conflicting', 'unavailable', 'retired', 'unverified'].map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Sort <select value={filters.sort} onChange={(e) => updateFilter('sort', e.target.value)}>
          <option value="title">Title</option><option value="date">Verification date</option></select></label>
        <button onClick={() => setFilters({ query: '', jurisdiction: '', type: '', status: '', sort: 'title' })}>Reset filters</button>
      </div>
      <p role="status">{results.length} matching references</p>
      {!results.length && <p>No references match. Clear filters or consult the responsible authority.</p>}
      <ul className="skill-results">{results.map((r) => <li key={r.id}>
        <h3>{r.title}</h3><p>{r.authority} · {r.jurisdiction} · {r.type} · Version {r.version}</p>
        <p>{r.kind === 'official_guidance' ? 'Official guidance' : r.kind === 'guidance' ? 'General explanation' : 'Published claim'} · {freshness(r)}</p>
        <p>{r.summary}</p>
        {r.kind === 'published_claim' && <p>Period {r.period || 'unknown'} · Cohort {r.cohort || 'unknown'} ·
          {' '}Reported {r.value == null ? 'value unknown' : r.value + '%'} · Denominator {r.denominator || 'unknown'}</p>}
        <p>Published {r.publishedOn || 'unknown'} · Reference reviewed {r.verifiedOn}</p>
        <a href={r.url} target="_blank" rel="noreferrer">Official source</a>{' '}
        <button onClick={() => selectRecord(r)}>Compare this reference</button>
      </li>)}</ul>
    </section>
    {record && <section aria-labelledby="compare-title">
      <h2 id="compare-title">{copy.compare}</h2>
      <p>{record.title} · {record.verifiedOn}</p>
      <p>Course listing, certification, placement and later outcomes describe different measures. Check the same cohort and period.</p>
      <p>{authorityFor(record)}</p>
      <div className="skill-filters">
        {['period', 'cohort', 'denominator'].map((key) => <label key={key}>Your {key}
          <input value={draft[key]} maxLength={80} onChange={(e) => { if (safeText(e.target.value, 80)) updateDraft(key, e.target.value); }} /></label>)}
        <label>Your reported percentage <input type="number" min="0" max="100" value={draft.value ?? ''}
          onChange={(e) => updateDraft('value', e.target.value === '' ? null : Number(e.target.value))} /></label>
      </div>
      <p role="status">{compareClaim(record, draft)}</p>
      <fieldset><legend>Evidence checklist</legend>
        {CHECKS.map((check) => <label key={check}><input type="checkbox" checked={(draft.checks ?? []).includes(check)}
          onChange={(e) => updateDraft('checks', e.target.checked ? [...(draft.checks ?? []), check] : (draft.checks ?? []).filter((c) => c !== check))} />
          {' '}Checked {check}</label>)}
      </fieldset>
      <label>Private action date <input type="date" value={draft.actionDate} onChange={(e) => updateDraft('actionDate', e.target.value)} /></label>
      <label>Planned action <input maxLength={100} value={draft.action} onChange={(e) => { if (safeText(e.target.value, 100)) updateDraft('action', e.target.value); }} /></label>
      <label>Private note <textarea maxLength={300} value={draft.note} onChange={(e) => { if (safeText(e.target.value, 300)) updateDraft('note', e.target.value); }} /></label>
      <p>Do not enter personal identifiers, passwords, OTPs or financial details. Notes are excluded from summaries.</p>
      {signedIn && <>
        <button disabled={busy || !validateDraft(draft)} onClick={() => send({ action: 'saveDraft', draft })}>Save private account draft</button>
        <button disabled={busy} onClick={async () => { if (await send({ action: 'deleteDraft' })) { setDraft(initialDraft); setSummary(''); } }}>Delete account draft and evidence</button>
        <button onClick={saveLocal}>Save non-sensitive local copy</button>
        <button onClick={restoreLocal}>Recover local copy</button>
        <button onClick={clearLocal}>Remove local copy</button>
        {localRecovery && <p>Local copy contains comparison fields only. Remove it on shared devices.</p>}
      </>}
    </section>}
    {record && <section aria-labelledby="summary-title">
      <h2 id="summary-title">{copy.summary}</h2>
      <button onClick={() => { setSummary(summarize(record, draft, new Date().toISOString().slice(0, 10))); setReviewed(false); }}>Generate dated summary</button>
      <label>Editable summary <textarea rows={6} maxLength={3000} value={summary} onChange={(e) => { setSummary(e.target.value); setReviewed(false); }} /></label>
      <label><input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} /> {copy.review}</label>
      <button disabled={!reviewed || !summary || !summarySafe} onClick={() => download('skill-evidence-summary.txt', exportText())}>Export reviewed summary</button>
      <button disabled={!reviewed || !summary || !summarySafe} onClick={() => window.print()}>Print reviewed summary</button>
      <div className="skill-print">{reviewed && summarySafe && <pre>{exportText()}</pre>}</div>
    </section>}
    {record && <section aria-labelledby="correction-title">
      <h2 id="correction-title">Correction or dispute</h2>
      <p>Proposals are unverified until independently reviewed. No grievance is filed here.</p>
      <label>Reason <select value={reason} onChange={(e) => setReason(e.target.value)}>{REASONS.map((r) => <option key={r} value={r}>{reasons[r]}</option>)}</select></label>
      <label>Official source URL <input type="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} /></label>
      {['placement', 'outcome'].includes(record.type) && <label>Proposed percentage, if published <input type="number" min="0" max="100" value={proposed} onChange={(e) => setProposed(e.target.value)} /></label>}
      <button disabled={!signedIn || busy} onClick={() => send({ action: 'submit', recordId: record.id, reason, url: sourceUrl,
        value: proposed === '' ? null : Number(proposed) })}>Submit correction for review</button>
      {record.jurisdiction === 'delhi' && <p><a href="https://tte.delhi.gov.in/tte/contact-us" target="_blank" rel="noreferrer">Delhi training directorate contact information</a></p>}
      {record.type === 'certification' && <p><a href="https://kaushalverse.ncvet.gov.in/" target="_blank" rel="noreferrer">NCVET KaushalVerse</a></p>}
      <p><a href="https://www.pgportal.gov.in/" target="_blank" rel="noreferrer">CPGRAMS official portal</a>
        {' '}for applicable public-service grievances. Confirm the responsible authority and submit there yourself.</p>
    </section>}
    {signedIn && <section>
      <h2>Private evidence</h2>
      <p>One PNG up to 128 KiB. Metadata is removed. Only your account can retrieve it. Access to drafts and evidence expires after 30 days. Server deletion follows the configured retention policy.</p>
      <label>Upload private PNG <input type="file" accept=".png,image/png" disabled={busy} onChange={async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 131072 || file.type !== 'image/png' || !/\.png$/i.test(file.name)) { setMessage('Choose a PNG under 128 KiB.'); return; }
        try { await send({ action: 'upload', file: { name: file.name, type: file.type, data: await pngData(file) } }); }
        catch { setMessage('Could not read file.'); }
        e.target.value = '';
      }} /></label>
      <button disabled={busy} onClick={() => send({ action: 'deleteEvidence' })}>Delete private evidence</button>
      <button onClick={async () => {
        try { const file = await request(token, null, '?evidence=1'); download('private-evidence.png', Uint8Array.from(atob(file.data), (c) => c.charCodeAt(0)), 'image/png'); }
        catch { setMessage('No private evidence available.'); }
      }}>Recover private evidence</button>
      <h3>Your correction status</h3>
      <ul>{data.myCorrections.map((c) => <li key={c.id}>{c.recordId} · {c.status}</li>)}</ul>
    </section>}
    <section>
      <h2>Published change history</h2>
      {data.history.length ? <ul>{data.history.map((h, i) => <li key={i}>{h.recordId} · v{h.version} · {h.action} · {reasons[h.reason]} · {h.at}
        {h.previous && <details><summary>Previous version</summary><p>{h.previous.title} · v{h.previous.version}</p>
          <p>{h.previous.summary}</p><a href={h.previous.url} target="_blank" rel="noreferrer">Previous source</a></details>}</li>)}</ul>
        : <p>No published changes returned.</p>}
    </section>
    {admin && <section>
      <h2>Maintainer review queue</h2>
      <p>Review source scope and dates independently. Server authorization is required for every action.</p>
      <label><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> I checked the official source</label>
      <label>Review reason <select value={reason} onChange={(e) => setReason(e.target.value)}>{REASONS.map((r) => <option key={r} value={r}>{reasons[r]}</option>)}</select></label>
      <ul>{data.queue.filter((q) => q.status === 'pending').map((q) => <li key={q.id}>
        {q.recordId} · {reasons[q.reason]} · {q.url}
        {['approve', 'reject', 'revise'].map((action) => <button key={action} disabled={busy || q.own || (action === 'approve' && !confirmed)}
          onClick={() => send({ action, target: q.id, reason, confirmSource: confirmed })}>{action}</button>)}
      </li>)}</ul>
      {record && ['refresh', 'retire', 'conflicting', 'uncertain', 'unavailable'].map((action) => <button key={action} disabled={busy || !confirmed}
        onClick={() => send({ action, target: record.id, reason, confirmSource: confirmed })}>{action} selected record</button>)}
      <label>New record JSON <textarea value={importText} onChange={(e) => setImportText(e.target.value.slice(0, 4000))} /></label>
      <button disabled={busy} onClick={() => {
        try { const parsed = JSON.parse(importText); send({ action: 'import', record: parsed, reason }); }
        catch { setMessage('Invalid JSON.'); }
      }}>Queue new record</button>
    </section>}
    <p role="status" aria-live="polite">{message}</p>
  </main>;
}

export default function SkillOutcomeWorkspace() {
  const auth = useOptionalAuth();
  return <Workspace key={auth?.user?.id || 'guest'} auth={auth} />;
}
