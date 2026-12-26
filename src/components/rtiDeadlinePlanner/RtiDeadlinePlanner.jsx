import { useState } from 'react';
import { INDIAN_STATES_AND_UTS } from '../../data/jurisdictions';
import {
  buildRecordRequest, formatRtiSummary, planRtiTimeline, RTI_APPEAL_CHECKS, RTI_DAY_RULES,
  restoreRtiSession, RTI_PLANNER_SOURCES, RTI_PLANNER_SUBJECTS, RTI_SESSION_KEY,
  serializeRtiSession, suggestRtiAuthority, validProofSuffix,
} from '../../services/rtiDeadlinePlanner';
import FirstAppealIndex from './FirstAppealIndex';
import './planner.css';

const initial = {
  scope: '', state: '', subject: '', recordRef: '', period: '', received: '',
  transfer: '', transferredReceived: '', feeSent: '', feePaid: '', reply: '',
  appeal: '', appealReceived: '', decision: '', viaAssistant: false, thirdParty: false, life: false,
  extended: false, outcome: 'pending', proof: '', ruleVerified: false, triggerVerified: false,
};
const dateLabels = {
  received: 'Date the request was received', transfer: 'Transfer date',
  transferredReceived: 'Receiving authority receipt date', feeSent: 'Fee notice dispatch date',
  feePaid: 'Fee payment date', reply: 'Reply received date', appeal: 'First appeal filed date',
  appealReceived: 'First appeal received date', decision: 'First appeal decision received date',
};

function downloadText(text, filename = 'private-rti-preparation.txt') {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function RtiDeadlinePlanner() {
  const [indexOpen, setIndexOpen] = useState(false);
  const [fields, setFields] = useState(initial);
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [checks, setChecks] = useState([]);
  const [includeProof, setIncludeProof] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [sessionConsent, setSessionConsent] = useState(false);
  const [sessionMessage, setSessionMessage] = useState('');
  const route = suggestRtiAuthority(fields);

  function update(key, value) {
    const changesRule = ['scope', 'state', 'subject'].includes(key);
    const changesTrigger = Object.hasOwn(dateLabels, key) ||
      ['outcome', 'viaAssistant', 'thirdParty', 'life', 'extended'].includes(key);
    setFields(old => ({ ...old, [key]: value, ...(key === 'scope' ? { state: '' } : {}),
      ...(key === 'transfer' && !value ? { transferredReceived: '' } : {}),
      ...(key === 'feeSent' && !value ? { feePaid: '' } : {}),
      ...(key === 'appeal' && !value ? { appealReceived: '', decision: '', extended: false } : {}),
      ...(key === 'outcome' && value === 'pending' ? { reply: '' } : {}),
      ...(changesRule ? { ruleVerified: false } : {}),
      ...(changesTrigger ? { triggerVerified: false } : {}) }));
    if (Object.hasOwn(dateLabels, key) || ['scope', 'state', 'subject', 'outcome', 'viaAssistant', 'thirdParty', 'life', 'extended', 'ruleVerified', 'triggerVerified'].includes(key)) setPlan(null);
    setError(''); setReviewed(false);
  }
  function dateField(key, required = false) {
    return <label key={key}>{dateLabels[key]}
      <input type="date" required={required} value={fields[key]} onChange={e => update(key, e.target.value)} />
    </label>;
  }
  function flag(key, label) {
    return <label className="rdp-check"><input type="checkbox" checked={fields[key]}
      onChange={e => update(key, e.target.checked)} /> {label}</label>;
  }
  function calculate(event) {
    event.preventDefault();
    if (!route) { setError('Choose the authority level, subject and state where applicable first.'); setPlan(null); return; }
    const result = planRtiTimeline(fields);
    if (!result.ok) { setError(result.error); setPlan(null); return; }
    setPlan(result); setError(''); setReviewed(false);
  }
  function prepareDraft(event) {
    event.preventDefault();
    const text = buildRecordRequest(fields);
    if (!text) { setError('Choose a subject and enter a specific public record reference and period.'); return; }
    if (draft && !window.confirm('Replace the current draft?')) return;
    setDraft(text); setError(''); setReviewed(false);
  }

  function saveSession() {
    if (!sessionConsent) return;
    const data = serializeRtiSession(fields, checks);
    if (!data) { setSessionMessage('Check the dates and masked suffix before saving.'); return; }
    try {
      sessionStorage.setItem(RTI_SESSION_KEY, JSON.stringify(data));
      setSessionMessage('Dates, selections and masked suffix saved for this browser tab.');
    } catch { setSessionMessage('Session storage is unavailable. Use a reviewed download instead.'); }
  }
  function loadSession() {
    try {
      const saved = restoreRtiSession(sessionStorage.getItem(RTI_SESSION_KEY));
      if (!saved) { setSessionMessage('No valid saved session was found.'); return; }
      if (!window.confirm('Replace current planner entries with the saved session?')) return;
      setFields({ ...initial, ...saved.fields }); setChecks(saved.checks); setDraft('');
      setPlan(null); setError(''); setReviewed(false); setIncludeProof(false);
      setSessionMessage('Saved dates and selections restored. Recalculate estimates for review.');
    } catch { setSessionMessage('Session storage is unavailable.'); }
  }
  function clearSession() {
    try {
      sessionStorage.removeItem(RTI_SESSION_KEY);
      setSessionMessage('Saved session removed.');
    } catch { setSessionMessage('Session storage could not be cleared. Check browser settings.'); }
    setSessionConsent(false);
  }

  const summary = formatRtiSummary({ plan, route, draft, recorded: plan ? fields : {}, checks,
    proof: includeProof && validProofSuffix(fields.proof) ? fields.proof : '' });
  const canExport = reviewed && validProofSuffix(fields.proof);
  return <div className="rti-deadline-planner">
    <h2>RTI deadline and appeal planner</h2>
    <p>Prepare a private working summary. Dates are calendar-day estimates for review.
      Confirm the applicable rules and receipt dates with the authority. This tool does not file requests or give legal advice.</p>
    <button type="button" aria-expanded={indexOpen} aria-controls="appeal-index"
      onClick={() => setIndexOpen(!indexOpen)}>
      {indexOpen ? 'Return to general planner' : 'Open first appeal record index'}
    </button>
    <div id="appeal-index" hidden={!indexOpen}>
      <FirstAppealIndex download={downloadText} />
    </div>
    <div hidden={indexOpen}>
    <section>
      <h3>Find the likely record holder</h3>
      <div className="rdp-fields">
        <label>Authority level<select value={fields.scope} onChange={e => update('scope', e.target.value)}>
          <option value="">Choose a level</option><option value="central">Central</option>
          <option value="state">State</option><option value="local">Local body</option>
        </select></label>
        {fields.scope && fields.scope !== 'central' && <label>State or Union Territory
          <select value={fields.state} onChange={e => update('state', e.target.value)}>
            <option value="">Choose a state or UT</option>
            {INDIAN_STATES_AND_UTS.map(s => <option key={s}>{s}</option>)}
          </select></label>}
        <label>Record subject<select value={fields.subject} onChange={e => update('subject', e.target.value)}>
          <option value="">Choose a subject</option>
          {Object.entries(RTI_PLANNER_SUBJECTS).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
        </select></label>
      </div>
      {route ? <p role="status"><strong>{route.label}</strong> · {route.note}
        {' '}<a href={RTI_PLANNER_SOURCES[route.source].url}>Official route information</a></p> :
        <p role="status">Choose the level, subject and state where applicable. The record holder needs confirmation.</p>}
      <p>Check the authority’s published RTI officer details before filing. The Central portal serves listed Central authorities only.</p>
    </section>
    <section>
      <h3>Prepare a focused record request</h3>
      <p>Use public project or record details only. Avoid names and personal identifiers. Ask for existing records.</p>
      <form onSubmit={prepareDraft} className="rdp-fields">
        <label>Public record or project reference<input required maxLength={100} value={fields.recordRef}
          onChange={e => update('recordRef', e.target.value)} /></label>
        <label>Relevant period<input required maxLength={80} value={fields.period} placeholder="e.g. April to June 2025"
          onChange={e => update('period', e.target.value)} /></label>
        <button type="submit">Generate record question</button>
      </form>
      {draft && <label className="rdp-draft">Editable draft<textarea rows={5} value={draft} maxLength={1500}
        onChange={e => { setDraft(e.target.value); setReviewed(false); }} /></label>}
      {draft && <p>Regenerate or edit the draft if the subject, reference or period changes.</p>}
    </section>
    <section>
      <h3>Track receipt, transfer and reply dates</h3>
      <form onSubmit={calculate}>
        <div className="rdp-fields">
          {dateField('received', true)}
          <label>Response status<select value={fields.outcome} onChange={e => update('outcome', e.target.value)}>
            <option value="pending">No response recorded</option><option value="partial">Partial response</option>
            <option value="refused">Refused</option><option value="full">Full response</option>
          </select></label>
          {fields.outcome !== 'pending' && dateField('reply', true)}
          {dateField('transfer')}{fields.transfer && dateField('transferredReceived')}
          {dateField('feeSent')}{fields.feeSent && dateField('feePaid')}
          {dateField('appeal')}{fields.appeal && dateField('appealReceived')}{fields.appeal && dateField('decision')}
        </div>
        {flag('viaAssistant', 'Given to an Assistant PIO')}
        {flag('thirdParty', 'Section 11 third-party consultation applies')}
        {flag('life', 'Life or liberty matter')}
        {fields.appeal && flag('extended', 'Written reasons for extended first-appeal disposal period recorded')}
        {flag('ruleVerified', 'I checked the applicable RTI rule and authority scope against an official source.')}
        {flag('triggerVerified', 'I checked the receipt, transfer and reply dates against my acknowledgement or records.')}
        <button type="submit">Calculate planning estimates</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {plan && <div className="rdp-result" role="status">
        <h4>Planning estimates</h4>
        <dl>
          <dt>Section 6(3) transfer window, if applicable</dt><dd>{plan.transferEstimate || 'Confirm'}</dd>
          <dt>Response estimate</dt><dd>{plan.responseDue || 'Confirm with authority'}</dd>
          <dt>First appeal window ends, if applicable</dt><dd>{plan.firstAppealBy || 'Not calculated'}</dd>
          <dt>First appeal disposal estimate</dt><dd>{plan.firstDecisionEstimate || 'Not recorded'}</dd>
          <dt>Extended disposal limit with written reasons</dt><dd>{plan.extendedEstimate || 'Not recorded'}</dd>
          <dt>Second appeal estimate</dt><dd>{plan.secondAppealBy || 'Not calculated'}</dd>
        </dl>
        <ul>{plan.notes.map(note => <li key={note}>{note}</li>)}</ul>
        <p>Section 19 permits late appeals on sufficient cause. Confirm the applicable trigger and any exceptions.
          Second-appeal estimates without a recorded decision use the selected disposal period.</p>
      </div>}
    </section>
    <section>
      <h3>First appeal preparation checklist</h3>
      {RTI_APPEAL_CHECKS.map((item, index) => <label className="rdp-check" key={item}>
        <input type="checkbox" checked={checks.includes(index)} onChange={e => {
          const selected = e.target.checked;
          setChecks(old => selected ? [...old, index] : old.filter(i => i !== index)); setReviewed(false);
        }} /> {item}
      </label>)}
      <label className="rdp-draft">Optional masked payment proof suffix, up to four letters or digits
        <input maxLength={4} value={fields.proof} onChange={e => update('proof', e.target.value)} />
      </label>
      {!validProofSuffix(fields.proof) && <p role="alert">Use only letters or digits for the masked suffix.</p>}
      <p>Keep receipts separately. Never enter bank details, card numbers, passwords or payment credentials.</p>
      {fields.proof && <label className="rdp-check"><input type="checkbox" checked={includeProof}
        onChange={e => { setIncludeProof(e.target.checked); setReviewed(false); }} /> Include masked suffix in export</label>}
    </section>
    <section>
      <h3>Procedural sources and cautions</h3>
      <ul>
        <li>Section 6(3) transfer · within {RTI_DAY_RULES.transfer} days of receipt.</li>
        <li>Section 7(1) ordinary response · {RTI_DAY_RULES.response} days. Life or liberty matters have a 48-hour provision.</li>
        <li>Section 5(2) Assistant PIO · {RTI_DAY_RULES.assistant} additional days for the response period.</li>
        <li>Section 11 consultation · a decision within {RTI_DAY_RULES.thirdParty} days where the provision applies.</li>
        <li>Section 19 · first appeal within {RTI_DAY_RULES.firstAppeal} days of the relevant trigger,
          disposal within {RTI_DAY_RULES.disposal} days or up to {RTI_DAY_RULES.extendedDisposal} with recorded reasons,
          and second appeal within {RTI_DAY_RULES.secondAppeal} days of the relevant trigger.</li>
      </ul>
      <p>Sections 8 and 9 describe possible exemptions and grounds for refusal. Section 10 concerns severability.
        Section 11 provides a consultation process for certain third-party information. An authority decides disclosure.</p>
      <p>First appeal goes to the senior officer designated under section 19(1). Second appeal goes to the relevant
        Central or State Information Commission under section 19(3).</p>
      <ul>{Object.values(RTI_PLANNER_SOURCES).map(source => <li key={source.url}>
        <a href={source.url}>{source.title}</a> · {source.issuingAuthority} · {source.jurisdiction}
        {source.enactmentDate ? ' · enacted ' + source.enactmentDate : ''}
        {source.effectiveDate ? ' · effective ' + source.effectiveDate : ''} · last verified (UTC) {source.lastVerifiedAt}
      </li>)}</ul>
    </section>
    <section>
      <h3>Optional session save</h3>
      <p>Save only dates, selections, checklist items and the masked suffix in this browser tab.
        Drafts and public record references are excluded. Avoid saving on a shared device.</p>
      <label className="rdp-check"><input type="checkbox" checked={sessionConsent}
        onChange={e => setSessionConsent(e.target.checked)} /> I consent to saving these fields for this tab.</label>
      <div className="rdp-actions">
        <button type="button" disabled={!sessionConsent} onClick={saveSession}>Save session</button>
        <button type="button" onClick={loadSession}>Resume saved session</button>
        <button type="button" onClick={clearSession}>Delete saved session</button>
      </div>
      <p role="status">{sessionMessage}</p>
    </section>
    <section>
      <h3>Export for review</h3>
      <p>Entries stay in this page’s memory. Review private details before downloading or printing.
        Browser PDF accessibility depends on the browser and PDF settings.</p>
      <label className="rdp-check"><input type="checkbox" checked={reviewed}
        onChange={e => setReviewed(e.target.checked)} /> I reviewed the summary and privacy choices.</label>
      <div className="rdp-actions">
        <button type="button" disabled={!canExport} onClick={() => downloadText(summary)}>Download text</button>
        <button type="button" disabled={!canExport} onClick={() => window.print()}>Print / save as PDF</button>
        <button type="button" onClick={() => {
          if (window.confirm('Clear all private planner entries?')) {
            setFields(initial); setPlan(null); setDraft(''); setChecks([]); setIncludeProof(false); setReviewed(false); setError('');
            clearSession();
          }
        }}>Clear planner</button>
      </div>
    </section>
    <section className="rdp-print"><h2>Private RTI preparation summary</h2>
      <p>Estimates for review. No request or appeal has been filed by this tool.</p>
      <pre>{summary}</pre>
      <h3>Official sources</h3><ul>{Object.values(RTI_PLANNER_SOURCES).map(s =>
        <li key={s.url}><a href={s.url}>{s.title}</a> · {s.url} · last verified (UTC) {s.lastVerifiedAt}</li>)}</ul>
    </section>
    </div>
  </div>;
}
