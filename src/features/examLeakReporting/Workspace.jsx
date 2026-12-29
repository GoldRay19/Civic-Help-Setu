import { useContext, useEffect, useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { LanguageContext } from '../../context/LanguageContext';
import { withCsrfHeaders } from '../../utils/csrf';
import {
  BODIES, STATES, OBSERVATIONS, CHECKS, REASONS, SOURCES, emptyDraft, cleanDraft, validateDraft,
  validateSource, sourceState, searchSources, routeFor, makeSummary, citationText, isoToday,
} from './model';
import './workspace.css';

const KEY = 'chs:exam-leak:structured:v1';
const headings = {
  en: ['Public examination paper-leak reporting guide', 'Private preparation', 'Official source register', 'Prepare a summary'],
  hi: ['सार्वजनिक परीक्षा पेपर लीक रिपोर्टिंग मार्गदर्शिका', 'निजी तैयारी', 'आधिकारिक स्रोत सूची', 'सारांश तैयार करें'],
  bn: ['পাবলিক পরীক্ষার প্রশ্ন ফাঁস রিপোর্টিং নির্দেশিকা', 'ব্যক্তিগত প্রস্তুতি', 'সরকারি উৎস তালিকা', 'সারাংশ তৈরি করুন'],
  ta: ['பொதுத் தேர்வு வினாத்தாள் கசிவு புகார் வழிகாட்டி', 'தனிப்பட்ட தயாரிப்பு', 'அதிகாரப்பூர்வ ஆதாரங்கள்', 'சுருக்கம் தயாரிக்கவும்'],
};
async function api(auth, view, method = 'GET', body, sourceId) {
  const token = auth?.user?.isClerk ? await auth.getSessionToken?.() : null;
  const res = await fetch('/api/exam-paper-leak-guide?view=' + encodeURIComponent(view) + (sourceId ? '&sourceId=' + encodeURIComponent(sourceId) : ''), {
    method, headers: withCsrfHeaders({ 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }),
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed.');
  return data;
}
function Select({ label, value, options, onChange }) {
  return <label>{label}<select value={value} onChange={e => onChange(e.target.value)}>
    {Object.entries(options).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
  </select></label>;
}
function download(text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = 'exam-concern-preparation.txt'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function structured(draft) { return { ...cleanDraft(draft), summary: '' }; }
export default function Workspace() {
  const auth = useOptionalAuth();
  const lang = useContext(LanguageContext)?.language || 'en';
  return <Guide key={auth?.user?.id || 'guest'} auth={auth} lang={lang} />;
}
function Guide({ auth, lang }) {
  const title = headings[lang] || headings.en;
  const signedIn = !!auth?.user?.isClerk;
  const [draft, setDraft] = useState(emptyDraft);
  const [sources, setSources] = useState(SOURCES.map(s => ({ ...s, status: 'unverified' })));
  const [load, setLoad] = useState('loading');
  const [reload, setReload] = useState(0);
  const [notice, setNotice] = useState('');
  const [filters, setFilters] = useState({ query: '', scope: '', kind: '', state: '' });
  const [reviewed, setReviewed] = useState(false);
  const [redacted, setRedacted] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [corrections, setCorrections] = useState([]);
  const [sourceId, setSourceId] = useState(SOURCES[0].id);
  const [reason, setReason] = useState('stale');
  const [share, setShare] = useState(false);
  const [queue, setQueue] = useState([]);
  const [reviewId, setReviewId] = useState('');
  const [decision, setDecision] = useState('revise');
  const [reviewReason, setReviewReason] = useState('correction');
  const [sourceJson, setSourceJson] = useState('');
  const [history, setHistory] = useState([]);
  const [proposalId, setProposalId] = useState('');
  const [busy, setBusy] = useState(false);
  const [correctionId, setCorrectionId] = useState(null);

  useEffect(() => {
    let active = true;
    api(null, 'sources').then(data => {
      if (active) { setSources(data.sources); setLoad('ready'); setReviewed(false); }
    }).catch(() => {
      if (active) { setSources(SOURCES.map(s => ({ ...s, status: 'unverified' }))); setLoad('unavailable'); setReviewed(false); }
    });
    return () => { active = false; };
  }, [reload]);
  useEffect(() => {
    const offline = () => { setLoad('offline'); setSources(s => s.map(x => ({ ...x, status: 'unverified' }))); setReviewed(false); };
    const online = () => { setLoad('loading'); setReload(v => v + 1); };
    window.addEventListener('offline', offline); window.addEventListener('online', online);
    return () => { window.removeEventListener('offline', offline); window.removeEventListener('online', online); };
  }, []);
  const route = routeFor(draft.body, draft.scope, sources);
  const results = searchSources(sources, filters);
  function update(key, value) { setDraft(d => ({ ...d, [key]: value })); setReviewed(false); }
  function filter(key, value) { setFilters(f => ({ ...f, [key]: value })); }
  function valid() {
    const errors = validateDraft(draft);
    if (errors.length) { setNotice(errors.join(' ')); return false; }
    return true;
  }
  async function run(fn) {
    setBusy(true); setNotice('');
    try { await fn(); } catch (e) { setNotice(e.message || 'Operation failed.'); } finally { setBusy(false); }
  }
  function saveLocal() {
    if (!valid()) return;
    try { localStorage.setItem(KEY, JSON.stringify(structured(draft))); setNotice('Structured draft saved on this device. Summary and images are excluded.'); }
    catch { setNotice('Device storage unavailable.'); }
  }
  function restoreLocal() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!saved || validateDraft(saved).length || saved.summary) throw new Error();
      setDraft(cleanDraft(saved)); setReviewed(false); setNotice('Device draft restored.');
    } catch { setNotice('No valid device draft found.'); }
  }
  function clearLocal() {
    try { localStorage.removeItem(KEY); setNotice('Device draft removed.'); } catch { setNotice('Device storage unavailable.'); }
  }
  async function upload(file) {
    if (!file) return;
    if (!redacted || file.type !== 'image/png' || !/^[a-z0-9_-]{1,64}\.png$/i.test(file.name) || file.size > 131072) {
      setNotice('Confirm redaction and select a PNG under 128 KB with a simple filename.'); return;
    }
    await run(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = '';
      for (const byte of bytes) binary += String.fromCharCode(byte);
      const result = await api(auth, 'mine', 'POST', { action: 'receipt', redacted: true, filename: 'receipt.png', mime: 'image/png', data: btoa(binary) });
      setReceipt({ expiresAt: result.expiresAt }); setRedacted(false); setNotice('Private acknowledgement stored.');
    });
  }
  async function correct(e) {
    e.preventDefault();
    if (!share) return;
    await run(async () => {
      const id = correctionId || crypto.randomUUID(); setCorrectionId(id);
      await api(auth, 'mine', 'POST', { action: 'correction', id, sourceId, reason });
      setCorrectionId(null); setShare(false); setNotice('Correction request queued for review.');
    });
  }
  function changeCorrection(key, value) {
    setCorrectionId(null); setShare(false);
    if (key === 'source') setSourceId(value); else setReason(value);
  }
  async function review(e) {
    e.preventDefault();
    await run(async () => {
      let source;
      if (decision === 'approve') {
        try { source = JSON.parse(sourceJson); } catch { throw new Error('Enter valid source JSON.'); }
        const errors = validateSource({ ...source, id: queue.find(q => q.id === reviewId)?.sourceId, version: Math.max(1, (source.version || 0) + 1), schemaVersion: 1 });
        if (errors.length) throw new Error(errors.join(' '));
      }
      await api(auth, 'queue', 'POST', { action: 'review', id: reviewId, decision, reason: reviewReason, source });
      setReviewId(''); setQueue(q => q.filter(x => x.id !== reviewId)); setLoad('loading'); setReload(v => v + 1); setNotice('Review recorded.');
    });
  }
  const citations = () => [citationText(sources.filter(s => (s.scope === 'national' || s.scope === draft.scope)
    && (s.body === 'all' || s.body === draft.body))), ...route.links.map(url => 'Official entry point, confirm applicability: ' + url)].join('\n');
  const output = () => draft.summary + '\n\n' + citations();

  return <main className="elg">
    <header><p>Civic Help Setu · Private preparation</p><h1>{title[0]}</h1>
      <p>This guide does not verify a leak, investigate a person or submit a report. Do not open, download, copy or forward alleged examination material.</p>
      {lang !== 'en' && <p>Translated headings are unofficial. Official source wording remains unchanged.</p>}
    </header>
    <div role="status" aria-live="polite">{notice}</div>
    {load !== 'ready' && <p role="status">{load === 'loading' ? 'Loading sources…' : 'Source service unavailable. References are unverified until reloaded.'}
      {load !== 'loading' && <button onClick={() => { setLoad('loading'); setReload(v => v + 1); }}>Retry sources</button>}</p>}
    <section><h2>{title[1]}</h2>
      <div className="elg-grid">
        <Select label="Examination authority" value={draft.body} options={BODIES} onChange={v => update('body', v)} />
        <Select label="Jurisdiction" value={draft.scope} options={STATES} onChange={v => update('scope', v)} />
        <Select label="Unverified observation type" value={draft.observation} options={OBSERVATIONS} onChange={v => update('observation', v)} />
        <label>Date first noticed (optional)<input type="date" max={isoToday()} value={draft.observedOn} onChange={e => update('observedOn', e.target.value)} /></label>
      </div>
      <h3>Suggested reporting route</h3><p>{route.office}. {route.uncertain && 'The specific reporting channel is unconfirmed. Check the current examination notice.'}</p>
      {route.links.map(url => <p key={url}><a href={url} target="_blank" rel="noreferrer">Open official entry point</a> · External hand-off</p>)}
      <p>For a suspected offence, contact the local police in the relevant jurisdiction. For an online incident, check the <a href="https://cybercrime.gov.in/Webform/FAQ.aspx" target="_blank" rel="noreferrer">National Cyber Crime Reporting Portal guidance</a>. Use the portal itself only if applicable. For immediate danger contact local emergency services.</p>
      <p>Preserve only information you already lawfully have. Record the time and broad channel. Do not investigate, contact a seller, or share a suspected paper. Ask the authority how to handle an existing original.</p>
      <fieldset><legend>Preparation checklist</legend>{Object.entries(CHECKS).map(([id, label]) => <label className="elg-check" key={id}>
        <input type="checkbox" checked={draft.checked.includes(id)} onChange={e => update('checked', e.target.checked ? [...draft.checked, id] : draft.checked.filter(x => x !== id))} />{label}</label>)}</fieldset>
      <div className="elg-actions"><button onClick={saveLocal}>Save structured device draft</button><button onClick={restoreLocal}>Restore device draft</button><button onClick={clearLocal}>Remove device draft</button></div>
      <p>Device drafts exclude the editable summary and attachments. Other users of this browser profile may see the saved selections.</p>
      {signedIn ? <><div className="elg-actions">
        <button disabled={busy} onClick={() => valid() && run(async () => { await api(auth, 'mine', 'POST', { action: 'draft', draft: structured(draft) }); setNotice('Private draft saved.'); })}>Save account draft</button>
        <button disabled={busy} onClick={() => run(async () => { const data = await api(auth, 'mine'); if (!data.draft || validateDraft(data.draft).length) throw new Error('No valid account draft.'); setDraft(cleanDraft(data.draft)); setReviewed(false); setReceipt(data.receipt); setCorrections(data.corrections); setNotice('Account draft restored.'); })}>Restore account draft</button>
        <button disabled={busy} onClick={() => run(async () => { await api(auth, 'draft', 'DELETE'); setNotice('Account draft deleted.'); })}>Delete account draft</button>
      </div>
      <h3>Optional private acknowledgement</h3><p>Upload only a separately redacted official receipt. Never upload an alleged paper, messages or personal identifiers. One PNG per account is accessible for 30 days. Physical deletion requires the configured retention policy.</p>
      <label className="elg-check"><input type="checkbox" checked={redacted} onChange={e => setRedacted(e.target.checked)} /> I confirm this is a redacted official acknowledgement only.</label>
      <label>Redacted receipt PNG, up to 128 KB<input type="file" accept="image/png,.png" disabled={busy || !redacted} onChange={e => { upload(e.target.files?.[0]); e.target.value = ''; }} /></label>
      {receipt && <p>Receipt expires {receipt.expiresAt.slice(0, 10)}. {receipt.data && <a download="redacted-receipt.png" href={'data:image/png;base64,' + receipt.data}>Download private receipt</a>}</p>}
      <div className="elg-actions"><button disabled={busy} onClick={() => run(async () => { const data = await api(auth, 'mine'); setReceipt(data.receipt); setCorrections(data.corrections); setNotice('Private records refreshed.'); })}>Retrieve receipt and corrections</button>
        <button disabled={busy} onClick={() => run(async () => { await api(auth, 'receipt', 'DELETE'); setReceipt(null); setNotice('Receipt deleted.'); })}>Delete receipt</button></div>
      <ul>{corrections.map(c => <li key={c.id}>{c.sourceId} · {c.status}</li>)}</ul></> : <p>Sign in to save an account draft, manage a private receipt or request source review.</p>}
    </section>
    <section><h2>{title[2]}</h2><p>Search matches all words in the title, authority, scope and type. Directory dates may be unknown. Historical laws are references whose current applicability must be checked.</p>
      <div className="elg-grid"><label>Search sources<input value={filters.query} onChange={e => filter('query', e.target.value)} /></label>
        <Select label="Source jurisdiction" value={filters.scope} options={{ '': 'All', ...Object.fromEntries(Object.entries(STATES).filter(([k]) => k !== 'unknown' && k !== 'other')) }} onChange={v => filter('scope', v)} />
        <Select label="Source type" value={filters.kind} options={{ '': 'All', legal: 'Legal reference', directory: 'Official directory', guidance: 'Explanatory guidance' }} onChange={v => filter('kind', v)} />
        <Select label="Source state" value={filters.state} options={{ '': 'All', reference: 'Reference', stale: 'Stale', undated: 'Undated', unverified: 'Unverified', conflicting: 'Conflicting', unavailable: 'Unavailable', retired: 'Retired' }} onChange={v => filter('state', v)} />
      </div><button onClick={() => setFilters({ query: '', scope: '', kind: '', state: '' })}>Reset filters</button>
      {results.length ? <ul>{results.map(s => <li key={s.id}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a>
        <p>{s.authority} · {STATES[s.scope]} · {s.kind} · {sourceState(s)} · version {s.version}</p>
        <small>{s.dateKind}: {s.publishedOn || 'not available'} · checked {s.verifiedOn}</small></li>)}</ul> : <p>No matching sources.</p>}
      {signedIn && <form onSubmit={correct}><h3>Request a source correction</h3>
        <Select label="Source" value={sourceId} options={Object.fromEntries(sources.map(s => [s.id, s.title]))} onChange={v => changeCorrection('source', v)} />
        <Select label="Reason" value={reason} options={REASONS} onChange={v => changeCorrection('reason', v)} />
        <label className="elg-check"><input type="checkbox" checked={share} onChange={e => setShare(e.target.checked)} /> I reviewed this request for maintainers.</label>
        <button disabled={!share || busy}>Send correction</button></form>}
    </section>
    <section className={'elg-summary' + (reviewed ? ' reviewed' : '')}><h2>{title[3]}</h2>
      <button onClick={() => { if (valid()) update('summary', makeSummary(draft, isoToday(), sources)); }}>Generate dated summary and checklist</button>
      <label>Editable private summary<textarea rows={10} maxLength={4000} value={draft.summary} onChange={e => update('summary', e.target.value)} /></label>
      <p>Remove any personal details and alleged paper content. The summary is not saved to your account.</p>
      <label className="elg-check"><input type="checkbox" checked={reviewed} onChange={e => setReviewed(e.target.checked)} /> I reviewed this summary and its citations before sharing.</label>
      <div className="elg-actions"><button disabled={!reviewed || !draft.summary || !!validateDraft(draft).length} onClick={() => download(output())}>Export reviewed summary</button>
        <button disabled={!reviewed || !draft.summary || !!validateDraft(draft).length} onClick={() => window.print()}>Print reviewed summary</button></div>
      {reviewed && <pre className="elg-print">{output()}</pre>}
    </section>
    {signedIn && auth.user.role === 'admin' && <section><h2>Maintainer review</h2>
      <form onSubmit={e => { e.preventDefault(); run(async () => {
        await api(auth, 'queue', 'POST', { action: 'correction', id: crypto.randomUUID(), sourceId: proposalId, reason: 'correction' });
        setProposalId(''); setNotice('Source proposal queued. Reload the queue.');
      }); }}>
        <label>Proposed stable source ID<input required pattern="[a-z0-9][a-z0-9-]{2,79}" value={proposalId} onChange={e => setProposalId(e.target.value)} /></label>
        <button disabled={busy}>Queue new source</button>
      </form>
      <button disabled={busy} onClick={() => run(async () => setQueue((await api(auth, 'queue')).queue))}>Load review queue</button>
      <ul>{queue.map(q => <li key={q.id}>{q.sourceId} · {q.status} · {REASONS[q.reason]} <button onClick={() => {
        setReviewId(q.id); setDecision('revise'); setHistory([]);
        run(async () => setHistory((await api(auth, 'history', 'GET', undefined, q.sourceId)).history));
        setSourceJson(JSON.stringify(sources.find(s => s.id === q.sourceId) || { id: q.sourceId, version: 0 }, null, 2));
      }}>Review</button></li>)}</ul>
      {reviewId && <form onSubmit={review}>
        {history.length > 0 && <details><summary>Source change history</summary><ul>{history.map(h =>
          <li key={h.source.version}>Version {h.source.version} · {h.at} · {REASONS[h.reason]}</li>)}</ul></details>}
        <Select label="Decision" value={decision} options={{ revise: 'Request revision', reject: 'Reject', approve: 'Approve source', retire: 'Retire source' }} onChange={setDecision} />
        <Select label="Review reason" value={reviewReason} options={REASONS} onChange={setReviewReason} />
        {decision === 'approve' && <label>Reviewed source JSON, with current version<textarea rows={12} value={sourceJson} onChange={e => setSourceJson(e.target.value)} required /></label>}
        <button disabled={busy}>Record review</button></form>}
    </section>}
  </main>;
}
