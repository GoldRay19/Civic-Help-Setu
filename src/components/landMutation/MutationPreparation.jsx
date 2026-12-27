import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { INDIAN_STATES_AND_UTS } from '../../data/jurisdictions';
import {
  addPreparationEvent, buildPreparation, dependencyRecords, CASE_TYPES, cleanPreparation, EVENT_TYPES,
  MUTATION_SOURCES, preparationText, sourceFreshness,
} from '../../services/landMutationPreparation';
import './mutationPreparation.css';

const STORAGE_KEY = 'civic-setu:land-preparation:v1';
const empty = () => ({ state: '', type: '', checked: [], events: [] });

function downloadText(text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'land-record-preparation.txt';
  link.click();
  URL.revokeObjectURL(url);
}

const loadIndex = async () => (await import('../../data/mutationDependencies')).default;

export default function MutationPreparation({ load = loadIndex }) {
  const [index, setIndex] = useState(null);
  const [attempt, retry] = useState(0);
  const [workspace, setWorkspace] = useState(empty);
  const [eventType, setEventType] = useState('');
  const [date, setDate] = useState('');
  const [consent, setConsent] = useState(false);
  const [message, setMessage] = useState('');
  const [draft, setDraft] = useState('');
  const [printing, setPrinting] = useState(false);
  const plan = buildPreparation(workspace.state, workspace.type);

  const selected = plan.status !== 'incomplete';
  useEffect(() => {
    if (!selected) return;
    let active = true;
    Promise.resolve().then(load).then(rows => {
      dependencyRecords(rows, '', '');
      if (active) setIndex(rows);
    }).catch(() => { if (active) setIndex(false); });
    return () => { active = false; };
  }, [selected, load, attempt]);

  const records = dependencyRecords(index || [], workspace.state, workspace.type);
  const receipt = workspace.events.find(event => event.type === 'receipt');
  const summary = preparationText(workspace, records);
  const hasLocalDetails = records.some(row => row.usable);

  function changeScope(field, value) {
    setWorkspace((current) => ({ ...empty(), state: current.state, type: current.type, [field]: value }));
    setDate('');
    setEventType('');
    setDraft('');
    setMessage('Selection changed. Checklist and event dates have been reset.');
  }

  function addEvent(event) {
    event.preventDefault();
    const result = addPreparationEvent(workspace.events, eventType, date);
    if (result.error) { setMessage(result.error); return; }
    setWorkspace((current) => ({ ...current, events: result.events }));
    setEventType('');
    setDate('');
    setMessage('Event added to the local timeline.');
  }

  function storageAction(action) {
    try {
      if (action === 'save') {
        if (!consent) return;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanPreparation(workspace)));
        setMessage('Worksheet saved on this device.');
      } else if (action === 'resume') {
        const raw = localStorage.getItem(STORAGE_KEY);
        const restored = raw && cleanPreparation(JSON.parse(raw));
        if (!restored) { setMessage('No saved worksheet is available.'); return; }
        setEventType('');
        setDate('');
        setWorkspace(restored);
        setDraft('');
        setMessage('Saved worksheet restored.');
      } else {
        localStorage.removeItem(STORAGE_KEY);
        setConsent(false);
        setMessage('Saved worksheet deleted from this device.');
      }
    } catch {
      setMessage('Device storage is unavailable or the saved worksheet could not be read.');
    }
  }

  function prepareDraft() {
    const request = CASE_TYPES[workspace.type]?.label || 'Land record';
    setDraft(`Please confirm the appropriate office and process for my ${request.toLowerCase()} request. If a request is already pending, please confirm its status and any next steps. I can provide the reference directly through the official channel if needed.`);
    setMessage('Draft prepared for your review. No request has been sent.');
  }

  function printWorksheet() {
    flushSync(() => setPrinting(true));
    document.body.classList.add('mutation-printing');
    try { window.print(); } finally {
      document.body.classList.remove('mutation-printing');
      setPrinting(false);
    }
  }

  return (<>
    <details className="mutation-preparation">
      <summary>Land record case preparation worksheet · mutation dependencies and discrepancies</summary>
      <div className="mutation-preparation-body">
        <p><strong>Mutation is not proof of title.</strong> This worksheet cannot decide ownership, calculate shares or submit a request.</p>
        <p>Choose a state and request type. Do not enter names, document numbers, credentials or private land records.</p>
        <div className="mutation-fields">
          <label>Worksheet state or territory
            <select value={workspace.state} onChange={(e) => changeScope('state', e.target.value)}>
              <option value="">Select a state or territory</option>
              {INDIAN_STATES_AND_UTS.map((state) => <option key={state}>{state}</option>)}
            </select>
          </label>
          <label>Worksheet request type
            <select value={workspace.type} onChange={(e) => changeScope('type', e.target.value)}>
              <option value="">Select a request type</option>
              {Object.entries(CASE_TYPES).map(([id, item]) => <option key={id} value={id}>{item.label}</option>)}
            </select>
          </label>
        </div>
        {plan.status === 'incomplete' ? <p>Select both fields to see the preparation path.</p> : <>
          <section>
            <h2>Check the record sequence</h2>
            <p>Registration records a document such as a sale deed. Mutation records a change in the revenue register. After an order, request a fresh record of rights and check what was actually entered.</p>
            <p>If a record is missing, leave it unchecked. Ask the holding office about a certified copy. For differences, bring both versions and ask which correction application applies.</p>
            {index === null ? <p role="status">Loading local sources…</p> : index === false ?
              <div role="alert">Local sources unavailable. Confirm with the revenue office.
                <button type="button" onClick={() => { setIndex(null); retry(attempt + 1); }}>Retry</button>
              </div> : !records.length ? <p>No additional local rules indexed. Check the references below.</p> :
              records.map(r => <article key={r.id + ':' + r.version}>
                <h3>{r.status === 'unavailable' ? r.title : <a href={r.url}>{r.title}</a>}</h3>
                <p>{r.citation}</p>
                <p>{r.guidance}</p>
              </article>)}
            {hasLocalDetails && !records.some(r => r.usable && r.cases[workspace.type]) &&
              <p role="note">No verified document list here for this request. Treat the checklist as preparation only.</p>}
            <p>Where case-specific instructions are missing, confirm the document list and any notice or objection procedure with the office. Keep the notice and receipt together.</p>
          </section>
          <section>
            <h2>Office and preparation path</h2>
            {!hasLocalDetails && plan.status === 'unverified' && <p role="note">Local routing is unverified for this jurisdiction.</p>}
            {(!hasLocalDetails || plan.status === 'referral') && <p>{plan.route}</p>}
            {plan.region && <p>Local terminology: {plan.region.terminology}</p>}
            {plan.review && <p>{plan.review} <a href={MUTATION_SOURCES.upLaw.url}>Read the Revenue Code</a></p>}
            <p>Official references</p>
            <ul>{plan.sources.map((id) => {
              const source = MUTATION_SOURCES[id];
              return <li key={id}><a href={source.url}>{source.title}</a> · {source.authority} · checked {source.verified}
                {sourceFreshness(source) !== 'current' && <strong> · Recheck source before relying on it</strong>}
              </li>;
            })}</ul>
          </section>
          {plan.items.length > 0 && <fieldset>
            <legend>Document index and preparation checklist</legend>
            <p>These are preparation suggestions. Confirm the actual documents with the responsible office.</p>
            {plan.items.map((item, i) => <label className="mutation-check" key={item}>
              <input type="checkbox" checked={workspace.checked.includes(i)} onChange={(e) => {
                const checked = e.target.checked;
                setWorkspace((current) => ({ ...current, checked: checked
                  ? [...current.checked, i] : current.checked.filter((index) => index !== i) }));
              }} />{item}
            </label>)}
          </fieldset>}
          <section>
            <h2>Case timeline</h2>
            <p>Your notes only. {receipt ? 'Acknowledgement dated ' + receipt.date + '. Check subsequent notices and retain a copy of any order.' : 'Add an application receipt using the acknowledgement date only. Leave it blank if missing.'}</p>
            <form className="mutation-fields" onSubmit={addEvent}>
              <label>Event type<select value={eventType} onChange={(e) => setEventType(e.target.value)} required>
                <option value="">Select an event</option>
                {Object.entries(EVENT_TYPES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select></label>
              <label>Event date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
              <button type="submit">Add event</button>
            </form>
            {workspace.events.length === 0 ? <p>No events recorded.</p> : <ol>
              {workspace.events.map((event, index) => <li key={`${event.type}-${event.date}`}>
                {event.date} · {EVENT_TYPES[event.type]}{' '}
                <button type="button" onClick={() => setWorkspace((current) => ({ ...current, events: current.events.filter((_, i) => i !== index) }))}>Remove</button>
              </li>)}
            </ol>}
          </section>
          <section>
            <h2>Follow-up draft</h2>
            <button type="button" onClick={prepareDraft}>Prepare neutral follow-up</button>
            {draft && <label>Review and edit before sharing
              <textarea rows={5} value={draft} onChange={(e) => setDraft(e.target.value)} />
            </label>}
          </section>
          <p>Printing and downloading include your draft and dates. Remove private details first.</p>
          <div className="mutation-actions">
            <button type="button" onClick={() => downloadText(`${summary}${draft ? `\n\nUser-reviewed draft\n${draft}` : ''}`)}>Download worksheet</button>
            <button type="button" onClick={printWorksheet}>Print worksheet</button>
          </div>
        </>}
        <fieldset>
          <legend>Optional device storage</legend>
          <p>Only the state, request type, checklist and event dates are saved. Draft text stays in memory. Use a private device and delete the saved copy when finished.</p>
          <label className="mutation-check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />I consent to saving this worksheet on this device</label>
          <div className="mutation-actions">
            <button type="button" disabled={!consent} onClick={() => storageAction('save')}>Save worksheet</button>
            <button type="button" onClick={() => storageAction('resume')}>Resume saved worksheet</button>
            <button type="button" onClick={() => storageAction('delete')}>Delete saved worksheet</button>
          </div>
        </fieldset>
        <p role="status" aria-live="polite">{message}</p>
      </div>
    </details>
    {printing && <div className="mutation-print-sheet" aria-hidden="true"><pre>{summary}{draft ? `\n\nUser-reviewed draft\n${draft}` : ''}</pre></div>}
  </>);
}
