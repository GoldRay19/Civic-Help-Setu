import { useMemo, useState } from 'react';
import {
  CONTRACT_STATUSES,
  FEE_TYPES,
  buildClarificationDraft,
  compareFeeNotice,
  contractStatus,
  filterContracts,
  sourceFreshness,
  summarizeContracts,
  validateContract,
} from './model.js';
import { PARKING_REVIEW_SCENARIOS, buildScenarioChecklist, buildScenarioRequest, findReviewScenarios, getReviewScenario } from './review-workflows.js';
import { EVIDENCE_TYPES, EVIDENCE_REVIEW_STEPS, buildEvidenceSummary, createEvidenceIndex, evidenceGaps } from './evidence-register.js';
import { BILLING_UNITS, calculateIndicativeCharge, compareScheduleAndReceipt, validateFeeSchedule } from './fee-schedule-review.js';
import './parking-transparency.css';

const emptyContract = {
  municipality: '', region: '', location: '', operator: '', contractReference: '',
  startDate: '', endDate: '', sourceUrl: '', lastVerified: '', notes: '',
};

const statusLabel = {
  current: 'Current dates entered',
  expiring: 'Ending within 90 days',
  expired: 'Expired',
  undated: 'No end date',
  unverified: 'Needs verification',
};

function Metric({ label, value, tone = 'neutral' }) {
  return <div className={`pt-metric pt-${tone}`}><strong>{value}</strong><span>{label}</span></div>;
}

function SourceBadge({ source }) {
  const status = sourceFreshness(source);
  return <span className={`pt-source pt-source-${status}`}>{status.replace('-', ' ')}</span>;
}

export default function ParkingTransparencyExplorer() {
  const [records, setRecords] = useState([]);
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState('');
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyContract);
  const [formErrors, setFormErrors] = useState([]);
  const [fee, setFee] = useState({ municipality: '', location: '', feeType: FEE_TYPES[0], publishedFee: '', displayedFee: '', contractReference: '', date: '', evidence: '' });
  const [draft, setDraft] = useState('');
  const [scenarioQuery, setScenarioQuery] = useState('');
  const [scenarioCategory, setScenarioCategory] = useState('');
  const [activeScenario, setActiveScenario] = useState('fee-board-mismatch');
  const [scenarioDraft, setScenarioDraft] = useState('');
  const [evidenceEntries, setEvidenceEntries] = useState([]);
  const [evidenceForm, setEvidenceForm] = useState({ type: EVIDENCE_TYPES[0].id, title: '', source: '', observedOn: '', publishedOn: '', applicability: '', redacted: false });
  const [evidenceGapsList, setEvidenceGapsList] = useState([]);
  const [reviewChecks, setReviewChecks] = useState({});
  const [schedule, setSchedule] = useState({ scheduleReference: '', effectiveFrom: '', effectiveTo: '', vehicleClass: 'Four-wheeler', billingUnit: 'per-hour', baseAmount: '30', graceMinutes: '0', maximumAmount: '', issuingAuthority: '', sourceUrl: '', location: '' });
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [receiptAmount, setReceiptAmount] = useState('');
  const [scheduleErrors, setScheduleErrors] = useState([]);
  const scheduleEstimate = useMemo(() => calculateIndicativeCharge(schedule, { minutes: durationMinutes }), [schedule, durationMinutes]);
  const scheduleComparison = useMemo(() => compareScheduleAndReceipt(schedule, { minutes: durationMinutes, amount: receiptAmount }), [schedule, durationMinutes, receiptAmount]);

  const scenarioResults = useMemo(() => findReviewScenarios(scenarioQuery, scenarioCategory), [scenarioQuery, scenarioCategory]);
  const selectedScenario = useMemo(() => getReviewScenario(activeScenario), [activeScenario]);
  const scenarioChecklist = useMemo(() => buildScenarioChecklist(selectedScenario), [selectedScenario]);
  const evidenceIndex = useMemo(() => createEvidenceIndex(evidenceEntries), [evidenceEntries]);


  const filtered = useMemo(() => filterContracts(records, { query, region, status }), [records, query, region, status]);
  const summary = useMemo(() => summarizeContracts(records), [records]);
  const regions = useMemo(() => [...new Set(records.map((item) => item.region).filter(Boolean))].sort(), [records]);
  const comparison = useMemo(() => compareFeeNotice({ ...fee }), [fee]);

  function addContract(event) {
    event.preventDefault();
    const errors = validateContract(form);
    setFormErrors(errors);
    if (errors.length) return;
    const record = {
      ...form,
      id: `parking-${Date.now()}`,
      sourceState: form.sourceUrl ? 'unverified' : 'unavailable',
      createdAt: new Date().toISOString(),
    };
    setRecords((current) => [record, ...current]);
    setSelected(record.id);
    setForm(emptyContract);
    setShowForm(false);
    setFormErrors([]);
  }

  function makeDraft(event) {
    event.preventDefault();
    setDraft(buildClarificationDraft(fee));
  }

  function updateFee(key, value) {
    setFee((current) => ({ ...current, [key]: value }));
  }

  return (
    <main className="pt-page">
      <header className="pt-hero">
        <div className="pt-eyebrow">CIVIC TRANSPARENCY TOOL</div>
        <h1>Municipal parking contracts &amp; fee explorer</h1>
        <p>Organise publicly disclosed contract details, compare a fee notice with a published schedule, and prepare a factual request for clarification.</p>
        <div className="pt-notice" role="note">
          <strong>Important:</strong> This workspace does not certify a contract, decide whether a fee is lawful, or verify a municipal record. Entries you add stay in this browser session and are marked unverified until checked against the issuing authority.
        </div>
      </header>

      <section className="pt-metrics" aria-label="Contract record summary">
        <Metric label="Records in this session" value={summary.total} />
        <Metric label="Current dates entered" value={summary.current} tone="good" />
        <Metric label="Ending soon" value={summary.expiring} tone="warn" />
        <Metric label="Expired references" value={summary.expired} tone="danger" />
        <Metric label="Need verification" value={summary.undated + summary.unverified} />
      </section>

      <section className="pt-panel">
        <div className="pt-section-heading">
          <div><span className="pt-kicker">01 / CONTRACT REGISTER</span><h2>Disclosed contract records</h2></div>
          <button type="button" className="pt-primary" onClick={() => setShowForm((value) => !value)}>{showForm ? 'Close form' : 'Add a record'}</button>
        </div>
        {showForm && <form className="pt-form" onSubmit={addContract} noValidate>
          <p className="pt-muted">Enter details from a public tender, contract, council disclosure or official fee notice. Do not enter personal or payment-card information.</p>
          <div className="pt-grid">
            <label>Municipality / local body<input value={form.municipality} onChange={(e) => setForm({ ...form, municipality: e.target.value })} /></label>
            <label>State / region<input value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} /></label>
            <label>Parking location / zone<input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></label>
            <label>Operator name<input value={form.operator} onChange={(e) => setForm({ ...form, operator: e.target.value })} placeholder="Or enter Not disclosed" /></label>
            <label>Contract / tender reference<input value={form.contractReference} onChange={(e) => setForm({ ...form, contractReference: e.target.value })} /></label>
            <label>Official source URL<input type="url" value={form.sourceUrl} onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })} placeholder="https://" /></label>
            <label>Contract start date<input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></label>
            <label>Contract end date<input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></label>
            <label>Last checked date<input type="date" value={form.lastVerified} onChange={(e) => setForm({ ...form, lastVerified: e.target.value })} /></label>
            <label className="pt-wide">Notes<textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows="2" placeholder="Record document title, page number, fee schedule version, or what remains unclear." /></label>
          </div>
          {formErrors.length > 0 && <ul className="pt-errors" role="alert">{formErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button className="pt-primary" type="submit">Save session record</button>
        </form>}

        <div className="pt-filters">
          <label>Search records<input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Municipality, zone, operator or tender reference" /></label>
          <label>Region<select value={region} onChange={(e) => setRegion(e.target.value)}><option value="">All regions</option>{regions.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label>Contract status<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{Object.entries(statusLabel).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        </div>
        {filtered.length === 0 ? <div className="pt-empty"><strong>No contract records yet</strong><p>Add a public record above. This explorer deliberately does not invent municipal contracts, operators or fee amounts.</p></div> : (
          <div className="pt-record-list">{filtered.map((record) => {
            const recordStatus = contractStatus(record);
            return <article className="pt-record" key={record.id}>
              <div className="pt-record-main"><div className="pt-record-top"><span className={`pt-status pt-status-${recordStatus}`}>{statusLabel[recordStatus]}</span><span className="pt-muted">{record.region || 'Region not stated'}</span></div>
                <h3>{record.location}</h3><p>{record.municipality} · Operator: {record.operator}</p>
                <small>Reference: {record.contractReference} · Period: {record.startDate || 'Unknown'} to {record.endDate || 'No end date entered'}</small>
              </div>
              <button type="button" className="pt-secondary" onClick={() => setSelected(selected === record.id ? null : record.id)}>{selected === record.id ? 'Hide details' : 'View details'}</button>
              {selected === record.id && <div className="pt-record-detail"><p>{record.notes || 'No additional notes entered.'}</p><p>Source: {record.sourceUrl || 'No source URL recorded'}</p><p>Last checked: {record.lastVerified || 'Not recorded'} · <SourceBadge source={{ lastVerified: record.lastVerified, state: record.sourceState }} /></p></div>}
            </article>;
          })}</div>
        )}
      </section>

      <section className="pt-panel">
        <span className="pt-kicker">02 / FEE NOTICE REVIEW</span><h2>Compare two fee amounts</h2>
        <p className="pt-muted">Compare only like-for-like categories, vehicle classes, time bands and effective dates. A difference is a prompt to ask for clarification, not proof of overcharging.</p>
        <form className="pt-form" onSubmit={makeDraft}>
          <div className="pt-grid">
            <label>Municipality / authority<input value={fee.municipality} onChange={(e) => updateFee('municipality', e.target.value)} /></label>
            <label>Parking location<input value={fee.location} onChange={(e) => updateFee('location', e.target.value)} /></label>
            <label>Fee category<select value={fee.feeType} onChange={(e) => updateFee('feeType', e.target.value)}>{FEE_TYPES.map((type) => <option key={type}>{type}</option>)}</select></label>
            <label>Observation date<input type="date" value={fee.date} onChange={(e) => updateFee('date', e.target.value)} /></label>
            <label>Published fee (₹)<input inputMode="decimal" value={fee.publishedFee} onChange={(e) => updateFee('publishedFee', e.target.value)} placeholder="e.g. 20" /></label>
            <label>Displayed / collected fee (₹)<input inputMode="decimal" value={fee.displayedFee} onChange={(e) => updateFee('displayedFee', e.target.value)} placeholder="e.g. 30" /></label>
            <label>Contract reference<input value={fee.contractReference} onChange={(e) => updateFee('contractReference', e.target.value)} /></label>
            <label>Evidence available<input value={fee.evidence} onChange={(e) => updateFee('evidence', e.target.value)} placeholder="Dated sign, receipt, notice photo" /></label>
          </div>
          <div className={`pt-comparison pt-comparison-${comparison.result}`} aria-live="polite">
            <strong>{comparison.result === 'match' ? 'Amounts match' : comparison.result === 'difference' ? 'Fee difference entered' : 'Comparison incomplete'}</strong>
            <p>{comparison.message}</p>
            {comparison.difference !== null && <span>Difference: ₹{Math.abs(comparison.difference).toFixed(2)} {comparison.difference > 0 ? 'higher' : comparison.difference < 0 ? 'lower' : ''}</span>}
          </div>
          <button type="submit" className="pt-primary">Prepare clarification draft</button>
        </form>
        {draft && <div className="pt-draft"><div className="pt-section-heading"><h3>Draft request</h3><button type="button" className="pt-secondary" onClick={() => setDraft('')}>Clear draft</button></div><textarea value={draft} readOnly rows="17" aria-label="Clarification request draft" /><p className="pt-muted">Review and personalise this draft. Attach copies of records yourself; redact personal identifiers and payment details.</p></div>}
      </section>

      <section className="pt-panel pt-guidance">
        <span className="pt-kicker">03 / EVIDENCE &amp; ESCALATION</span><h2>What to check before disputing a charge</h2>
        <div className="pt-check-grid">
          <div><h3>Confirm the source</h3><ul><li>Municipal tender / contract and amendments</li><li>Fee schedule with order number and effective date</li><li>Operator name and contract period</li><li>Location, vehicle class and time band</li></ul></div>
          <div><h3>Preserve useful evidence</h3><ul><li>Dated photograph of the fee board, where lawful</li><li>Receipt or digital payment confirmation with sensitive details redacted</li><li>Exact location, date and time of observation</li><li>Earlier and revised notices, if both are available</li></ul></div>
          <div><h3>Route the request</h3><ul><li>Start with the municipal parking / transport department</li><li>Ask for the public contract and current fee order</li><li>Use the authority's official grievance channel</li><li>For records, check the applicable RTI process and exemptions</li></ul></div>
        </div>
        <p className="pt-notice">Do not confront parking staff or obstruct vehicles. If a vehicle is being towed or an immediate safety issue exists, use the locally published official assistance channel. This tool does not provide legal advice or emergency response.</p>
      </section>
      <section className="pt-panel">
        <span className="pt-kicker">04 / ISSUE TRIAGE LIBRARY</span>
        <h2>Choose a parking contract review scenario</h2>
        <p className="pt-muted">Use a scenario to structure questions and evidence. These are preparation prompts, not findings about any particular municipality or operator.</p>
        <div className="pt-filters">
          <label>Search review scenarios<input value={scenarioQuery} onChange={(event) => setScenarioQuery(event.target.value)} placeholder="Search fees, contract, operator, access..." /></label>
          <label>Scenario category<select value={scenarioCategory} onChange={(event) => setScenarioCategory(event.target.value)}><option value="">All categories</option>{[...new Set(PARKING_REVIEW_SCENARIOS.map((item) => item.category))].sort().map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
          <label>Selected scenario<select value={activeScenario} onChange={(event) => { setActiveScenario(event.target.value); setScenarioDraft(''); }}>{scenarioResults.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
        </div>
        {selectedScenario ? <div className="pt-scenario-detail">
          <div className="pt-record-top"><span className="pt-status">{selectedScenario.category}</span><span className={selectedScenario.urgency === 'high' ? 'pt-status pt-status-expiring' : 'pt-status'}>{selectedScenario.urgency} priority prompt</span></div>
          <h3>{selectedScenario.title}</h3>
          <p>{selectedScenario.trigger}</p>
          <div className="pt-check-grid">
            <div><h3>First verification step</h3><p>{selectedScenario.firstCheck}</p></div>
            <div><h3>Evidence to consider</h3><ul>{selectedScenario.evidence.map((item) => <li key={item}>{item}</li>)}</ul></div>
            <div><h3>Questions to ask</h3><ul>{selectedScenario.ask.map((item) => <li key={item}>{item}</li>)}</ul></div>
          </div>
          <p className="pt-notice"><strong>Important boundary:</strong> {selectedScenario.avoid}</p>
          <h3>Scenario readiness checklist</h3>
          <div className="pt-checklist">{scenarioChecklist.map((item) => <label className="pt-check-row" key={item.id}><input type="checkbox" checked={Boolean(reviewChecks[item.id])} onChange={(event) => setReviewChecks((current) => ({ ...current, [item.id]: event.target.checked }))} /><span><strong>{item.label}</strong><small>{item.detail}</small></span></label>)}</div>
          <button type="button" className="pt-primary" onClick={() => setScenarioDraft(buildScenarioRequest(selectedScenario, { municipality: fee.municipality, location: fee.location, date: fee.date, evidence: fee.evidence }))}>Build scenario request</button>
          {scenarioDraft && <div className="pt-draft"><textarea rows="14" readOnly value={scenarioDraft} aria-label="Scenario request draft" /></div>}
        </div> : <div className="pt-empty">No scenario matches those filters. Clear the search or choose another category.</div>}
      </section>

      <section className="pt-panel">
        <span className="pt-kicker">05 / EVIDENCE REGISTER</span>
        <h2>Index evidence without storing sensitive documents</h2>
        <p className="pt-muted">This register stores short descriptions only. It does not upload files, retain images, authenticate records or submit evidence to an authority.</p>
        <form className="pt-form" onSubmit={(event) => {
          event.preventDefault();
          if (!evidenceForm.title.trim() || !evidenceForm.source.trim()) return;
          setEvidenceEntries((current) => [...current, { ...evidenceForm }]);
          setEvidenceForm({ type: EVIDENCE_TYPES[0].id, title: '', source: '', observedOn: '', publishedOn: '', applicability: '', redacted: false });
        }}>
          <div className="pt-grid">
            <label>Evidence type<select value={evidenceForm.type} onChange={(event) => setEvidenceForm((current) => ({ ...current, type: event.target.value }))}>{EVIDENCE_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
            <label>Short title<input value={evidenceForm.title} onChange={(event) => setEvidenceForm((current) => ({ ...current, title: event.target.value }))} required maxLength="160" /></label>
            <label>Public source / origin<input value={evidenceForm.source} onChange={(event) => setEvidenceForm((current) => ({ ...current, source: event.target.value }))} required maxLength="500" /></label>
            <label>Observed date<input type="date" value={evidenceForm.observedOn} onChange={(event) => setEvidenceForm((current) => ({ ...current, observedOn: event.target.value }))} /></label>
            <label>Publication date<input type="date" value={evidenceForm.publishedOn} onChange={(event) => setEvidenceForm((current) => ({ ...current, publishedOn: event.target.value }))} /></label>
            <label>Applicability notes<input value={evidenceForm.applicability} onChange={(event) => setEvidenceForm((current) => ({ ...current, applicability: event.target.value }))} maxLength="500" /></label>
          </div>
          <label className="pt-check-row"><input type="checkbox" checked={evidenceForm.redacted} onChange={(event) => setEvidenceForm((current) => ({ ...current, redacted: event.target.checked }))} /><span><strong>Unnecessary personal information has been redacted</strong><small>Confirm only after checking the source copy.</small></span></label>
          <button type="submit" className="pt-primary">Add evidence index entry</button>
        </form>
        <div className="pt-record-list">{evidenceIndex.map((entry) => <article className="pt-record" key={entry.reference}><div><strong>{entry.reference} · {entry.title}</strong><p>{entry.type} · {entry.observedOn || entry.publishedOn || 'Date not recorded'}</p><small>{entry.source}</small></div><span className={entry.redacted ? 'pt-source pt-source-verified' : 'pt-source pt-source-stale'}>{entry.redacted ? 'Redaction confirmed' : 'Redaction not confirmed'}</span></article>)}</div>
        <div className="pt-comparison"><strong>Evidence coverage check</strong><p>Choose the evidence types relevant to the scenario, then check which have an index entry.</p>
          <div className="pt-check-grid">{EVIDENCE_TYPES.map((item) => <label className="pt-check-row" key={item.id}><input type="checkbox" checked={evidenceGapsList.includes(item.id)} onChange={(event) => setEvidenceGapsList((current) => event.target.checked ? [...current, item.id] : current.filter((value) => value !== item.id))} /><span>{item.label}</span></label>)}</div>
          <p>{evidenceGaps(evidenceGapsList, evidenceIndex).length} selected evidence type(s) still have no index entry.</p>
          <textarea rows="5" readOnly value={buildEvidenceSummary(evidenceIndex)} aria-label="Evidence index summary" />
        </div>
      </section>

      <section className="pt-panel pt-guidance">
        <span className="pt-kicker">06 / QUALITY CONTROL</span>
        <h2>Evidence review before sending</h2>
        <div className="pt-check-grid">{EVIDENCE_REVIEW_STEPS.map((step) => <label className="pt-check-row" key={step.id}><input type="checkbox" checked={Boolean(reviewChecks[`evidence-${step.id}`])} onChange={(event) => setReviewChecks((current) => ({ ...current, [`evidence-${step.id}`]: event.target.checked }))} /><span><strong>{step.label}</strong><small>{step.hint}</small></span></label>)}</div>
        <p className="pt-notice">A completed checklist is a preparation aid, not proof that a source is genuine, that a fee is unlawful, or that an authority has accepted a complaint.</p>
      </section>

      <section className="pt-panel">
        <span className="pt-kicker">07 / SCHEDULE CALCULATOR</span>
        <h2>Check a fee schedule calculation</h2>
        <p className="pt-muted">Enter values copied from an applicable published schedule. This is an indicative arithmetic helper only; it does not decide which schedule is legally in force.</p>
        <form className="pt-form" onSubmit={(event) => { event.preventDefault(); setScheduleErrors(validateFeeSchedule(schedule)); }}>
          <div className="pt-grid">
            <label>Schedule reference<input value={schedule.scheduleReference} onChange={(event) => setSchedule((current) => ({ ...current, scheduleReference: event.target.value }))} /></label>
            <label>Issuing authority<input value={schedule.issuingAuthority} onChange={(event) => setSchedule((current) => ({ ...current, issuingAuthority: event.target.value }))} /></label>
            <label>Effective from<input type="date" value={schedule.effectiveFrom} onChange={(event) => setSchedule((current) => ({ ...current, effectiveFrom: event.target.value }))} /></label>
            <label>Effective to<input type="date" value={schedule.effectiveTo} onChange={(event) => setSchedule((current) => ({ ...current, effectiveTo: event.target.value }))} /></label>
            <label>Vehicle class<input value={schedule.vehicleClass} onChange={(event) => setSchedule((current) => ({ ...current, vehicleClass: event.target.value }))} /></label>
            <label>Billing unit<select value={schedule.billingUnit} onChange={(event) => setSchedule((current) => ({ ...current, billingUnit: event.target.value }))}>{BILLING_UNITS.map((unit) => <option key={unit.id} value={unit.id}>{unit.label}</option>)}</select></label>
            <label>Base amount (₹)<input inputMode="decimal" value={schedule.baseAmount} onChange={(event) => setSchedule((current) => ({ ...current, baseAmount: event.target.value }))} /></label>
            <label>Grace minutes<input inputMode="numeric" value={schedule.graceMinutes} onChange={(event) => setSchedule((current) => ({ ...current, graceMinutes: event.target.value }))} /></label>
            <label>Maximum amount (₹)<input inputMode="decimal" value={schedule.maximumAmount} onChange={(event) => setSchedule((current) => ({ ...current, maximumAmount: event.target.value }))} /></label>
            <label>Public source URL<input type="url" value={schedule.sourceUrl} onChange={(event) => setSchedule((current) => ({ ...current, sourceUrl: event.target.value }))} /></label>
          </div>
          <button className="pt-secondary" type="submit">Validate schedule fields</button>
          {scheduleErrors.length > 0 && <ul className="pt-errors" role="alert">{scheduleErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
        </form>
        <div className="pt-grid pt-schedule-calc">
          <label>Parking duration (minutes)<input inputMode="numeric" value={durationMinutes} onChange={(event) => setDurationMinutes(event.target.value)} /></label>
          <label>Receipt amount (₹)<input inputMode="decimal" value={receiptAmount} onChange={(event) => setReceiptAmount(event.target.value)} /></label>
        </div>
        <div className="pt-comparison" aria-live="polite">
          <strong>Indicative amount: {scheduleEstimate.valid ? `₹${scheduleEstimate.amount.toFixed(2)}` : 'Not available'}</strong>
          <p>{scheduleEstimate.reason}</p>
          {receiptAmount !== '' && <p>{scheduleComparison.explanation}</p>}
        </div>
        <p className="pt-muted">Before relying on a result, confirm the location, vehicle class, effective date, concessions, taxes, maximum charge, rounding rule and any amendments in the official schedule.</p>
      </section>

      <footer className="pt-footer">Civic Help Setu · Independent information tool · Verify every record with the issuing local authority before relying on it.</footer>
    </main>
  );
}
