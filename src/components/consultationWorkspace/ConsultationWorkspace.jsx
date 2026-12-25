import { useState } from 'react';
import { addDraftRevision, addRevision, changes, mergeDrafts, notices, parseNotice, safeEvidenceUrl } from './consultation';
import './consultation.css';

function exportDraft(data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'consultation-workspace.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ConsultationWorkspace() {
  const [records, setRecords] = useState(notices);
  const [version, setVersion] = useState(notices[0].version);
  const [section, setSection] = useState(0);
  const [file, setFile] = useState(null);
  const [message, setMessage] = useState('');
  const [author, setAuthor] = useState('');
  const [body, setBody] = useState('');
  const [evidence, setEvidence] = useState([]);
  const [evidenceTitle, setEvidenceTitle] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [history, setHistory] = useState([]);
  const [consent, setConsent] = useState(false);
  const [checks, setChecks] = useState([false, false, false]);
  const notice = records.find(n => n.version === version);
  const previous = records.filter(n => n.version < version).at(-1);
  const delta = changes(previous, notice);
  const current = notice.sections[section] || notice.sections[0];
  const versions = [...records].sort((a, b) => a.version.localeCompare(b.version));

  async function importRevision(event) {
    event.preventDefault();
    try {
      if (!file || file.size > 65536) throw new Error('Choose a JSON file up to 64 KB.');
      const next = parseNotice(JSON.parse(await file.text()));
      if (!next) throw new Error('Invalid notice manifest. Check the required fields and official URL.');
      const updated = addRevision(records, next);
      setRecords(updated); setVersion(next.version); setSection(0);
      setMessage('Revision added locally. Check its original source before relying on it.');
      setFile(null); setConsent(false); setChecks([false, false, false]);
      event.target.reset();
    } catch (error) {
      setMessage(error instanceof SyntaxError ? 'Invalid JSON.' : error.message);
    }
  }

  function save(event) {
    event.preventDefault();
    try {
      if (!consent) throw new Error('Review the draft before saving.');
      const anchor = notice.url + '#page=' + current.page;
      const next = addDraftRevision(history, author, body, evidence, anchor);
      setHistory(next);
      setMessage('Draft revision saved in this session.');
      setConsent(false);
      setChecks([false, false, false]);
    } catch (error) { setMessage(error.message); }
  }

  async function importDrafts(event) {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem('draftBundle');
    try {
      const bundle = input.files[0];
      if (!bundle || bundle.size > 262144) throw new Error('Choose a draft bundle up to 256 KB.');
      const data = JSON.parse(await bundle.text());
      if (data.schemaVersion !== 1) throw new Error('Unsupported bundle version.');
      const merged = mergeDrafts(history, data.revisions, records);
      setHistory(merged);
      setConsent(false); setChecks([false, false, false]);
      setMessage('Attributed revisions merged locally. Review them before exporting.');
      input.value = '';
    } catch (error) { setMessage(error instanceof SyntaxError ? 'Invalid draft JSON.' : error.message); }
  }

  function attach(event) {
    event.preventDefault();
    const url = safeEvidenceUrl(evidenceUrl);
    if (!url || !evidenceTitle.trim()) {
      setMessage('Enter a title and a public HTTPS evidence link.'); return;
    }
    setEvidence(old => [...old, { title: evidenceTitle.trim(), url }]);
    setEvidenceTitle(''); setEvidenceUrl(''); setConsent(false); setChecks([false, false, false]);
    setMessage('Evidence reference added locally.');
  }

  return <section className="consultation-workspace" aria-labelledby="consultation-title">
    <h2 id="consultation-title">Public consultation evidence workspace</h2>
    <p>Read the original notice alongside plain-language notes. Drafts and references stay in this page until you leave. Nothing is submitted automatically.</p>
    <label>Notice version
      <select value={version} onChange={e => { setVersion(e.target.value); setSection(0); setConsent(false); setChecks([false, false, false]); }}>
        {versions.map(n => <option key={n.version} value={n.version}>{n.version} · {n.type}{n.reviewed ? '' : ' · Unreviewed'}</option>)}
      </select>
    </label>
    <h3>{notice.title}</h3>
    <p>{notice.authority} · Published {notice.published} · {notice.reviewed ? 'Source checked 24 December 2026' : 'User-supplied transcription · unreviewed'}</p>
    <p><a href={notice.url} rel="noreferrer">Open original notice</a></p>
    {notice.reviewed ? <p>Original comment deadline · {notice.deadline}. Historical notice. Check the authority for later updates.
      {notice.channel ? ' Channel: ' + notice.channel : ' No submission channel recorded here.'}</p> :
      <p>Dates and submission channels are withheld until the authority confirms this revision. Open the original notice to check.</p>}
    <p>Affected groups · {notice.groups || 'Not recorded'}</p>
    <h4>Referenced annexures</h4>
    {notice.annexures.length ? <ul>{notice.annexures.map(a => <li key={a}>{a}</li>)}</ul> : <p>None recorded.</p>}
    {previous && <details open>
      <summary>Change report from {previous.version}</summary>
      {delta.some(d => d.field === 'deadline') && <p role="status">Deadline changed in this transcription. Confirm the extension with the authority.</p>}
      {delta.length ? <ul>{delta.map(d => <li key={d.field}><strong>{d.field}</strong>
        {['deadline', 'channel'].includes(d.field) && !notice.reviewed
          ? <p>Changed in an unreviewed transcription. Check both original notices.</p>
          : <><p>Before · {JSON.stringify(d.before)}</p><p>After · {JSON.stringify(d.after)}</p></>}</li>)}</ul> : <p>No tracked changes.</p>}
    </details>}
    {notice.reviewed && <section>
      <h4>Suggested questions for your draft</h4>
      <p>These are editorial prompts. The notice invites general comments.</p>
      <ul>{notice.questions.map(q => <li key={q}>{q}</li>)}</ul>
      <a href={notice.url + '#page=1'} rel="noreferrer">Notice · paragraphs 3–5</a>
    </section>}
    <label>Source section
      <select value={section} onChange={e => { setSection(Number(e.target.value)); setConsent(false); setChecks([false, false, false]); }}>
        {notice.sections.map((s, i) => <option key={i} value={i}>{s.anchor}</option>)}
      </select>
    </label>
    <div className="consultation-columns">
      <section><h4>Original wording {notice.reviewed ? '· excerpt' : '· user transcription'}</h4>
        <blockquote>{current.original}</blockquote>
        <a href={notice.url + '#page=' + current.page} rel="noreferrer">{current.anchor} in original</a>
      </section>
      <section><h4>Plain-language explanation</h4>
        <p>{current.summary}</p>
        <p>Editorial summary · consult the original for authoritative wording.</p>
        <a href={notice.url + '#page=' + current.page} rel="noreferrer">Source · {current.anchor}</a>
      </section>
    </div>
    <details>
      <summary>Import a notice revision</summary>
      <p>Use a public official notice and a JSON transcription with the same consultation ID. Imported revisions remain unreviewed.</p>
      <form onSubmit={importRevision}>
        <label>Revision JSON<input type="file" accept=".json,application/json" required onChange={e => setFile(e.target.files[0])} /></label>
        <button className="btn btn-secondary">Compare revision</button>
      </form>
      <p>Required fields · id, version, type, authority, title, published, url, annexures, sections.
        Each section needs anchor, page, original and summary. Optional fields · deadline, channel, groups.</p>
    </details>
    <h3>Prepare a comment</h3>
    <p>Use an alias for attribution. Avoid personal details. Add public evidence links only.</p>
    <form onSubmit={attach}>
      <label>Evidence title<input value={evidenceTitle} maxLength={100} onChange={e => setEvidenceTitle(e.target.value)} /></label>
      <label>Public evidence URL<input type="url" value={evidenceUrl} onChange={e => setEvidenceUrl(e.target.value)} /></label>
      <button className="btn btn-secondary">Add evidence reference</button>
    </form>
    {evidence.map((item, i) => <p key={i}><a href={item.url} rel="noreferrer">{item.title}</a>
      <button onClick={() => { setEvidence(old => old.filter((_, index) => i !== index)); setConsent(false); setChecks([false, false, false]); }}>Remove</button></p>)}
    <form onSubmit={save}>
      <label>Contributor alias<input value={author} maxLength={80} required onChange={e => { setAuthor(e.target.value); setConsent(false); setChecks([false, false, false]); }} /></label>
      <label>Comment on {current.anchor}<textarea value={body} maxLength={1000} required onChange={e => { setBody(e.target.value); setConsent(false); setChecks([false, false, false]); }} /></label>
      <fieldset>
        <legend>Review before saving</legend>
        {['I checked the source section and any dates.',
          'I used clear language and described evidence links in words.',
          'I removed unnecessary personal details.'].map((label, index) =>
          <label key={label}><input type="checkbox" checked={checks[index]} onChange={e => {
            setChecks(old => old.map((value, i) => i === index ? e.target.checked : value));
            setConsent(false);
          }} /> {label}</label>)}
      </fieldset>
      <label><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
        I checked the source, accessibility and evidence, and removed private details.</label>
      <button className="btn btn-primary" disabled={!consent || !checks.every(Boolean)}>Save attributed revision</button>
    </form>
    <details>
      <summary>Import a collaborator’s draft bundle</summary>
      <p>Exchange exported files privately. The original notice versions must already be available here.
        Imported authorship is supplied by the file and is unverified.</p>
      <form onSubmit={importDrafts}>
        <label>Draft bundle<input name="draftBundle" type="file" accept=".json,application/json" required /></label>
        <button className="btn btn-secondary">Merge revisions locally</button>
      </form>
    </details>
    <h3>Draft revision history</h3>
    <ol>{history.map(r => <li key={r.revision}>Revision {r.revision} · {r.author} · {r.savedAt}
      <p>{r.body}</p><a href={r.anchor} rel="noreferrer">Source section</a>
      {r.evidence.map((item, i) => <p key={i}><a href={item.url} rel="noreferrer">{item.title}</a></p>)}
    </li>)}</ol>
    <button className="btn btn-secondary" disabled={!history.length} onClick={() => exportDraft({ schemaVersion: 1, notices: records, revisions: history })}>Export draft and sources</button>
    <button className="btn btn-secondary" onClick={() => {
      setHistory([]); setAuthor(''); setBody(''); setEvidence([]); setEvidenceTitle(''); setEvidenceUrl(''); setConsent(false); setChecks([false, false, false]);
      setMessage('Local draft cleared.');
    }}>Clear local drafts</button>
    <p role="status">{message}</p>
  </section>;
}
