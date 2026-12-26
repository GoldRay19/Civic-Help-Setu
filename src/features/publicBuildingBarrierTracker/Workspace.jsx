import { useEffect, useState } from 'react';
import { addCommitment, addObservation, addSource, advanceCommitment, AUTHORITY_LEVELS, BARRIERS, createWorkspace, DOCUMENTS, exportSummary, JURISDICTION_REFERENCES, NATIONAL_REFERENCE, RECORD_TYPES, safeText, SOURCE_STATUSES, SOURCE_TYPES, sourceAge, STAGES, STATES } from './model';
import { clearWorkspace, readWorkspace, saveWorkspace } from './storage';
import './workspace.css';

const today = () => new Date().toISOString().slice(0, 10);
const getStorage = () => { try { return window.localStorage; } catch { return null; } };
const readForm = (form) => Object.fromEntries(new FormData(form).entries());

function Field({ label, name, options, optional = false, type = 'text', maxLength, children }) {
  return <label className="bpt-field">{label}{optional ? ' (optional)' : ''}
    {options ? <select name={name} required={!optional} defaultValue="">
      <option value="">{optional ? 'None selected' : 'Choose an option'}</option>
      {options.map((option) => typeof option === 'string' ? <option key={option} value={option}>{option}</option> : <option key={option.id} value={option.id}>{option.title || option.action}</option>)}
    </select> : children || <input name={name} type={type} required={!optional} maxLength={maxLength} />}
  </label>;
}

function EntryForm({ title, children, onAdd }) {
  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (onAdd(readForm(form))) form.reset();
  }
  return <form className="bpt-form" onSubmit={submit}>
    <fieldset><legend>{title}</legend><div className="bpt-grid">{children}</div></fieldset>
    <button type="submit">Add {title.toLowerCase()}</button>
  </form>;
}

function download(content) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'public-building-accessibility-summary.txt';
  link.click();
  URL.revokeObjectURL(url);
}

export default function Workspace() {
  const [initial] = useState(() => readWorkspace(getStorage(), today()));
  const [data, setData] = useState(initial.data);
  const [message, setMessage] = useState(initial.error);
  const [error, setError] = useState(Boolean(initial.error));
  const [query, setQuery] = useState('');
  const [sourceQuery, setSourceQuery] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [draft, setDraft] = useState(initial.data?.draft || '');
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  function apply(result, success) {
    setError(Boolean(result.error));
    setMessage(result.error || success);
    if (result.error) return false;
    setData(result.data);
    setReviewed(false);
    return true;
  }
  function start(event) {
    event.preventDefault();
    const input = readForm(event.currentTarget);
    apply(createWorkspace(input.state, input.district, input.building), 'Workspace created in this page.');
  }
  function storageAction(action) {
    const problem = action === 'save' && !safeText(draft, 1200) ? 'Remove sensitive details from the enquiry draft before saving.'
      : action === 'save' ? saveWorkspace(getStorage(), { ...data, draft }) : clearWorkspace(getStorage());
    setError(Boolean(problem));
    setMessage(problem || (action === 'save' ? 'Saved on this device. Changes made later need another save.' : 'Browser copy cleared.'));
  }
  const matches = (value) => JSON.stringify(value).toLowerCase().includes(query.trim().toLowerCase());
  const sources = data?.sources || [];
  const visibleSources = sources.filter((s) => [s.title, s.authority, s.type, s.level].join(' ').toLowerCase().includes(sourceQuery.trim().toLowerCase()));
  return <section className="bpt" aria-label="Public building barrier workspace">
    <p>Organise access observations and follow up on reported remediation commitments. The responsible authority decides what action is appropriate. This workspace cannot certify accessibility or file a complaint.</p>
    <p className="bpt-notice">Keep descriptions functional. Avoid names, diagnoses, identity numbers, contact details and private documents. Entries stay in this page until you choose to save them on this device.</p>
    {!online && <p role="status" className="bpt-notice">Offline. You can continue preparing locally. Open official links when connected.</p>}
    {message && <p role={error ? 'alert' : 'status'}>{message}</p>}
    <details><summary>National accessibility reference</summary>
      <p><a href={NATIONAL_REFERENCE.url} target="_blank" rel="noreferrer">{NATIONAL_REFERENCE.title}</a></p>
      <p>{NATIONAL_REFERENCE.authority} · {NATIONAL_REFERENCE.jurisdiction}. Page checked {NATIONAL_REFERENCE.checked} · {sourceAge(NATIONAL_REFERENCE, today())}. Publication and effective dates are not recorded here. Check the current local rules and the original document.</p>
    </details>
    {!data ? <form className="bpt-form" onSubmit={start}>
      <fieldset><legend>Start a building workspace</legend><div className="bpt-grid">
        <Field label="State or Union Territory" name="state" options={STATES} />
        <Field label="District" name="district" maxLength={80} />
        <Field label="Public building label" name="building" maxLength={100} />
      </div></fieldset><button type="submit">Start workspace</button>
      <button type="button" onClick={() => storageAction('clear')}>Clear saved browser copy</button>
    </form> : <>
      <h2>{data.building}</h2><p>{data.district}, {data.state}</p>
      <p>Local authority responsibility varies by building and jurisdiction. Record the office and source from the building authority's published information.</p>
      <div className="bpt-actions">
        <button type="button" onClick={() => storageAction('save')}>Save on this device</button>
        <button type="button" onClick={() => storageAction('clear')}>Clear browser copy</button>
        <button type="button" onClick={() => { setData(null); setDraft(''); setReviewed(false); setMessage('Page workspace cleared.'); setError(false); }}>Clear page workspace</button>
      </div>
      <h2>Public sources and reporting routes</h2>
      {JURISDICTION_REFERENCES[data.state]?.length ? <ul>{JURISDICTION_REFERENCES[data.state].map((ref) => <li key={ref.url}>
        <a href={ref.url} target="_blank" rel="noreferrer">{ref.title}</a> · {ref.purpose}
        <small>{ref.authority} · {ref.jurisdiction} · page checked {ref.checked} · {sourceAge(ref, today())}. Publication and effective dates unknown.</small>
      </li>)}</ul> : <p>No state reporting route is listed for this jurisdiction. Check the building operator's published information.</p>}
      <p>Enter the public notice or route published by the responsible office for this district. Links and dates entered here remain user supplied and require independent confirmation.</p>
      <EntryForm title="Source reference" onAdd={(input) => apply(addSource(data, input, today()), 'Source reference added.')}>
        <Field label="Source title" name="title" maxLength={120} />
        <Field label="Issuing authority" name="authority" maxLength={100} />
        <Field label="Authority level" name="level" options={AUTHORITY_LEVELS} />
        <Field label="Source type" name="type" options={SOURCE_TYPES} />
        <Field label="Source status you observed" name="status" options={SOURCE_STATUSES} />
        <Field label="Public government HTTPS URL" name="url" type="url" maxLength={500} />
        <Field label="Publication date" name="publication" type="date" optional />
        <Field label="Effective date" name="effective" type="date" optional />
        <Field label="Date you checked the source" name="checked" type="date" />
      </EntryForm>
      {sources.length > 0 && <label className="bpt-field">Search recorded sources<input type="search" value={sourceQuery} onChange={(e) => setSourceQuery(e.target.value)} /></label>}
      {sources.length ? (visibleSources.length ? <ul>{visibleSources.map((s) => <li key={s.id}>
        <a href={s.url} target="_blank" rel="noreferrer">{s.title}</a> · {s.authority} · {s.level} · {s.type}
        <small> {data.district}, {data.state} · published {s.publication || 'unknown'} · effective {s.effective || 'unknown'} · checked {s.checked} · {sourceAge(s, today())}</small>
        {['Reporting route', 'Escalation route'].includes(s.type) && <small> Confirm the route with the issuing authority before contacting it.</small>}
      </li>)}</ul> : <p role="status">No sources match. Clear the search to see all recorded sources.</p>) : <p>No local source recorded. Find the building operator or local authority's published route before following up.</p>}
      <h2>Barrier observations</h2>
      <EntryForm title="Observation" onAdd={(input) => apply(addObservation(data, input, today()), 'Observation added as labelled.')}>
        <Field label="Record type" name="type" options={RECORD_TYPES} />
        <Field label="Barrier category" name="barrier" options={BARRIERS} />
        <Field label="Observation date" name="date" type="date" />
        <Field label="Related source" name="sourceId" options={sources} optional />
        <Field label="Functional description" name="note"><textarea name="note" required maxLength={400} /></Field>
      </EntryForm>
      <h2>Remediation commitments</h2>
      <p>Record an action and responsible office role. A published commitment needs a source. Targets remain unconfirmed until the office confirms them.</p>
      <EntryForm title="Commitment" onAdd={(input) => apply(addCommitment(data, input), 'Commitment added.')}>
        <Field label="Action" name="action" maxLength={240} />
        <Field label="Responsible office role" name="owner" maxLength={100} />
        <Field label="Commitment origin" name="reported" options={['User proposed', 'Published commitment']} />
        <Field label="Target date" name="target" type="date" optional />
        <Field label="Source reference" name="sourceId" options={sources} optional />
        <Field label="Depends on earlier action" name="dependsOn" options={data.commitments} optional />
      </EntryForm>
      <h2>Records and status history</h2>
      <label className="bpt-field">Search observations and commitments<input type="search" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      <p role="status">{data.observations.filter(matches).length + data.commitments.filter(matches).length} matching records</p>
      <ul>{data.observations.filter(matches).map((o) => <li key={o.id}>{o.date} · {o.type} · {o.barrier} · {o.note} · {o.sourceId || 'No source'}</li>)}</ul>
      {data.commitments.filter(matches).map((c) => <article className="bpt-record" key={c.id}>
        <h3>{c.action}</h3><p>{c.owner} · {c.reported} · target {c.target || 'unknown'} · {c.sourceId || 'no source'}</p>
        <p><strong>{STAGES[c.stage]}</strong>{c.dependsOn && ' · Depends on ' + c.dependsOn}</p>
        <ol>{data.history.filter((h) => h.commitmentId === c.id).map((h, i) => <li key={i}>{h.date} · {STAGES[h.stage]} · {h.note}</li>)}</ol>
        {c.stage < STAGES.length - 1 && <EntryForm title="Status update" onAdd={(input) => apply(input.date > today() ? { error: 'Use a past or current update date.' } : advanceCommitment(data, c.id, input.date, input.note, STAGES.indexOf(input.stage)), 'User-reported status updated.')}>
          <Field label="Reported status" name="stage" options={STAGES.slice(c.stage + 1)} />
          <Field label="Update date" name="date" type="date" />
          <Field label="Acknowledgement or response note" name="note" maxLength={240} />
        </EntryForm>}
      </article>)}
      <h2>Preparation checklist</h2>
      {DOCUMENTS.map((item) => <label className="bpt-check" key={item}><input type="checkbox" checked={data.checks.includes(item)} onChange={(e) => {
        setData({ ...data, checks: e.target.checked ? [...data.checks, item] : data.checks.filter((c) => c !== item) }); setReviewed(false);
      }} />{item}</label>)}
      <h2>Prepare an enquiry or follow-up</h2>
      <p>Use the published reporting route for the responsible office. Review this draft and add only the details needed for the enquiry.</p>
      <div className="bpt-actions">
        {[
          ['enquiry', 'Please confirm the office responsible for reviewing the access barrier and any published remediation update.'],
          ['correction', 'Please review the recorded accessibility information and confirm whether a correction is appropriate.'],
          ['follow-up', 'Please provide an update on the earlier enquiry and any published remediation commitment.'],
        ].map(([kind, wording]) => <button type="button" key={kind} onClick={() => {
          setDraft('Regarding ' + data.building + ' in ' + data.district + ', ' + data.state + ': ' + wording);
          setReviewed(false);
        }}>Create {kind} draft</button>)}
      </div>
      <label className="bpt-field">Editable enquiry draft<textarea maxLength={1200} value={draft} onChange={(e) => { setDraft(e.target.value); setReviewed(false); }} /></label>
      {!safeText(draft, 1200) && <p role="alert">Remove personal or sensitive details before saving or exporting.</p>}
      <h2>Review and export</h2>
      <p>Review the summary before sharing. It contains the building label, source references, observations, commitments and status history. No request is sent automatically.</p>
      <pre className="bpt-preview">{exportSummary({ ...data, draft })}</pre>
      <label className="bpt-check"><input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} />I reviewed the summary and understand it may contain sensitive information.</label>
      <button type="button" disabled={!reviewed || !safeText(draft, 1200)} onClick={() => download(exportSummary({ ...data, draft }))}>Download text summary</button>
    </>}
  </section>;
}
