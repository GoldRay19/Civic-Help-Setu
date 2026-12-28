import { useMemo, useState } from 'react';
import { ExternalLink, FileCheck2, HandHeart, Search, ShieldAlert, ShieldCheck, UserRoundCheck } from 'lucide-react';
import {
  DOMESTIC_WORKER_OFFICIAL_SOURCES,
  DOMESTIC_WORKER_STATES,
  filterDomesticWorkerStates,
  getDomesticWorkerState,
  getEshramBoundaryNotice,
  getRegistrationPrivacyNotice,
  getStateSchemeBoundaryNotice,
  getStateStatusSummary,
  getWorkerSafetyNotice,
  validateNonIdentifyingLabourQuery,
  WELFARE_BENEFIT_CATEGORIES,
  WORK_AGREEMENT_CHECKLIST,
  WORKER_REGISTRATION_PREPARATION,
} from './domesticWorkerWelfareService';
import './DomesticWorkerWelfareGuide.css';

function Panel({ eyebrow, title, children }) {
  return <section className="dww-panel"><div className="dww-panel-heading"><div><small>{eyebrow}</small><h2>{title}</h2></div></div>{children}</section>;
}

function Field({ label, children }) {
  return <label className="dww-field"><span>{label}</span>{children}</label>;
}

export default function DomesticWorkerWelfareGuide() {
  const [selectedState, setSelectedState] = useState('maharashtra');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [queryForm, setQueryForm] = useState({ stateId: 'maharashtra', issueType: 'registration', date: new Date().toISOString().slice(0, 10), details: '' });
  const [queryErrors, setQueryErrors] = useState([]);
  const [queryDraft, setQueryDraft] = useState(null);
  const [checkedSteps, setCheckedSteps] = useState([]);
  const states = useMemo(() => filterDomesticWorkerStates(query, statusFilter), [query, statusFilter]);
  const state = getDomesticWorkerState(selectedState);
  const summary = getStateStatusSummary();

  const createQueryDraft = (event) => {
    event.preventDefault();
    const result = validateNonIdentifyingLabourQuery(queryForm);
    if (!result.ok) {
      setQueryErrors(result.errors);
      setQueryDraft(null);
      return;
    }
    setQueryDraft(result.draft);
    setQueryErrors([]);
  };

  const toggleStep = (index, checked) => {
    setCheckedSteps((current) => checked ? [...new Set([...current, index])] : current.filter((item) => item !== index));
  };

  const downloadChecklist = () => {
    const lines = [
      'Domestic worker registration and welfare access preparation checklist',
      'State / UT: ' + state.name,
      '',
      ...WORKER_REGISTRATION_PREPARATION.map((item, index) => (checkedSteps.includes(index) ? '[x] ' : '[ ] ') + item),
      '',
      'Do not store Aadhaar, bank details, UAN, mobile number or identity documents in this guide.',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'domestic-worker-registration-checklist.txt';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="dww-page">
      <header className="dww-hero">
        <div className="dww-kicker"><HandHeart size={16}/> NSOC26 · Worker welfare and social security</div>
        <h1>Domestic Worker Registration and State Welfare-Service Access Guide</h1>
        <p>Find the central e-Shram registration route, check State / UT domestic-worker welfare-board coverage, prepare for registration and understand how to contact the Labour Department without sharing private identity or bank details here.</p>
        <div className="dww-privacy"><ShieldCheck size={19}/><p>{getRegistrationPrivacyNotice()}</p></div>
      </header>

      <Panel eyebrow="Central registration route" title="e-Shram includes domestic workers in the unorganised-worker database">
        <div className="dww-central-card">
          <div><strong>e-Shram — National Database of Unorganised Workers</strong><p>Central registration and UAN identification for eligible unorganised workers, including domestic workers. Use the official portal or assisted CSC / SSK route.</p></div>
          <a href="https://eshram.gov.in/" target="_blank" rel="noreferrer">Open e-Shram <ExternalLink size={13}/></a>
        </div>
        <div className="dww-notice"><ShieldAlert size={18}/><p>{getEshramBoundaryNotice()}</p></div>
        <div className="dww-eligibility-grid">
          <article><strong>Age</strong><span>16 years or older, subject to the current e-Shram eligibility rules.</span></article>
          <article><strong>Coverage</strong><span>Unorganised worker, including domestic work, not covered by the specified organised-sector social-security schemes.</span></article>
          <article><strong>Registration fee</strong><span>e-Shram registration is published as free. Do not pay an agent for a UAN.</span></article>
          <article><strong>Documents</strong><span>Official portal lists Aadhaar, Aadhaar-linked mobile and bank details. Enter them only on the official portal / authorised CSC.</span></article>
        </div>
        <div className="dww-caveat">e-Shram registration is not the same as State welfare-board membership and does not itself guarantee a cash benefit. Check each scheme's separate eligibility and enrolment process.</div>
      </Panel>

      <Panel eyebrow="State-by-state coverage" title="Select your State / UT and verify the current registration route">
        <p className="dww-muted">{getStateSchemeBoundaryNotice()}</p>
        <div className="dww-coverage-summary">
          <div><strong>{DOMESTIC_WORKER_STATES.length}</strong><span>States and UTs listed</span></div>
          <div><strong>{summary['registration-portal-published'] || 0}</strong><span>Dedicated registration portal published</span></div>
          <div><strong>{summary['welfare-schemes-listed'] || 0}</strong><span>Welfare schemes listed; route needs confirmation</span></div>
          <div><strong>{summary['not-verified'] || 0}</strong><span>Not verified by this guide</span></div>
        </div>
        <div className="dww-state-tools">
          <Field label="Search State / UT"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by state name"/></Field>
          <Field label="Coverage status"><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">All statuses</option><option value="registration-portal-published">Registration portal published</option><option value="welfare-schemes-listed">Welfare schemes listed</option><option value="no-dedicated-route-verified">No dedicated route verified</option><option value="not-verified">Not verified</option></select></Field>
        </div>
        <div className="dww-state-list">
          {states.map((item) => <button type="button" key={item.id} className={selectedState === item.id ? 'dww-state dww-state--active' : 'dww-state'} onClick={() => {
            setSelectedState(item.id);
            setQueryForm((current) => ({ ...current, stateId: item.id }));
          }} aria-pressed={selectedState === item.id}>
            <strong>{item.name}</strong><span className={'dww-status dww-status--' + item.status}>{item.statusLabel}</span>
          </button>)}
        </div>
        {state && <article className="dww-state-detail">
          <div className="dww-state-detail-heading"><div><small>Selected jurisdiction</small><h3>{state.name}</h3></div><span className={'dww-status dww-status--' + state.status}>{state.statusLabel}</span></div>
          <p>{state.summary}</p>
          <p className="dww-caution">{state.caution}</p>
          <a className="dww-state-primary-link" href={state.registrationUrl} target="_blank" rel="noreferrer">Open official registration / department route <ExternalLink size={13}/></a>
          <div className="dww-source-list">{state.sources.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.title} <ExternalLink size={12}/></a>)}</div>
        </article>}
      </Panel>

      <Panel eyebrow="Registration preparation" title="Prepare safely before using the official portal">
        <div className="dww-checklist-heading"><p className="dww-muted">Tick items as you confirm them. The checklist is stored in page memory and can be downloaded for offline reference.</p><button type="button" className="dww-button dww-button--quiet" onClick={downloadChecklist}><FileCheck2 size={15}/> Download checklist</button></div>
        <div className="dww-checklist">{WORKER_REGISTRATION_PREPARATION.map((item, index) => <label key={index} className="dww-check-item"><input type="checkbox" checked={checkedSteps.includes(index)} onChange={(event) => toggleStep(index, event.target.checked)}/><span>{item}</span></label>)}</div>
        <div className="dww-warning">Never give an intermediary your Aadhaar OTP, bank PIN, UAN password or original documents. Complete registration only through the official portal or authorised service centre.</div>
      </Panel>

      <Panel eyebrow="Welfare service categories" title="Benefits vary by State board and current scheme">
        <div className="dww-benefit-grid">{WELFARE_BENEFIT_CATEGORIES.map((item) => <article key={item.id}><strong>{item.title}</strong><p>{item.description}</p></article>)}</div>
        <p className="dww-muted">These are categories found in some State welfare-board schemes, not a list of guaranteed nationwide benefits. Confirm the exact scheme, contribution, waiting period, age, income, renewal and claim evidence with the selected State board.</p>
      </Panel>

      <Panel eyebrow="Employment terms and safety" title="Keep a clear record of agreed work conditions">
        <div className="dww-guidance-grid">
          <article><h3>Work terms checklist</h3><ul>{WORK_AGREEMENT_CHECKLIST.map((item) => <li key={item}>{item}</li>)}</ul></article>
          <article><h3>Worker safety and dignity</h3><p>{getWorkerSafetyNotice()}</p><ul><li>Keep copies of any written agreement and wage records.</li><li>Do not accept forced unpaid work or deductions that were not agreed.</li><li>Seek support from the District Labour Office, worker support organisation or legal-aid service if a dispute cannot be resolved safely.</li></ul></article>
        </div>
      </Panel>

      <Panel eyebrow="Contact and grievance preparation" title="Prepare a non-identifying query for the Labour Department">
        <p className="dww-muted">This form creates a local draft only. Do not enter a worker name, employer name, phone, Aadhaar, UAN, bank details or home address.</p>
        <form className="dww-form" onSubmit={createQueryDraft}>
          <div className="dww-form-grid">
            <Field label="State / UT"><select value={queryForm.stateId} onChange={(event) => setQueryForm((current) => ({ ...current, stateId: event.target.value }))}>{DOMESTIC_WORKER_STATES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
            <Field label="Query type"><select value={queryForm.issueType} onChange={(event) => setQueryForm((current) => ({ ...current, issueType: event.target.value }))}><option value="registration">Registration</option><option value="renewal">Renewal</option><option value="benefit-claim">Welfare benefit claim</option><option value="delayed-payment">Delayed benefit payment</option><option value="workplace-safety">Workplace safety / dignity</option><option value="wage-dispute">Wage / payment dispute</option><option value="other">Other</option></select></Field>
            <Field label="Date"><input type="date" required value={queryForm.date} onChange={(event) => setQueryForm((current) => ({ ...current, date: event.target.value }))}/></Field>
          </div>
          <Field label="Describe the issue without personal identifiers (10–500 characters)"><textarea rows={3} maxLength={500} value={queryForm.details} onChange={(event) => setQueryForm((current) => ({ ...current, details: event.target.value }))} placeholder="Example: Please confirm whether new domestic-worker welfare-board registrations are currently being accepted in this district."/></Field>
          {queryErrors.length > 0 && <ul className="dww-errors" role="alert">{queryErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="dww-button"><Search size={15}/> Prepare labour-service query</button>
        </form>
        {queryDraft && <article className="dww-query-draft"><strong>{getDomesticWorkerState(queryDraft.stateId)?.name} · {queryDraft.issueType}</strong><p>{queryDraft.details}</p><small>{queryDraft.notice}</small></article>}
        <div className="dww-contact-links">{DOMESTIC_WORKER_OFFICIAL_SOURCES.map((source) => <a key={source.id} href={source.url} target="_blank" rel="noreferrer"><strong>{source.title}</strong><span>{source.summary}</span><small>Open official source <ExternalLink size={12}/></small></a>)}</div>
      </Panel>

      <footer className="dww-footer"><UserRoundCheck size={18}/><p>State welfare schemes, registration status, fees, renewal, and benefit conditions change. Verify current instructions with the State Labour Department / District Labour Officer before applying or paying. This guide does not submit registrations or benefit claims.</p></footer>
    </main>
  );
}
