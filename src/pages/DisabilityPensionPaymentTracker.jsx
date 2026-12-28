import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Search, ShieldCheck, CircleAlert, ClipboardCheck, Download, Trash2, Plus, CheckCircle2, Clock3, MapPin, BookOpen, Info } from 'lucide-react';
import './DisabilityPensionPaymentTracker.css';

const FEATURE = {
  "issue": 3712,
  "title": "Disability pension payment tracker and grievance assistant",
  "kind": "Private, user-controlled follow-up tracker",
  "description": "Track your own pension follow-up locally. This tool does not connect to government payment databases or verify a payment status.",
  "audience": "Pension applicants and beneficiaries",
  "authority": "Department of Empowerment of Persons with Disabilities / relevant State or UT social welfare department",
  "source": "https://depwd.gov.in/",
  "records": [
    {
      "id": "3712-0",
      "title": "Application submitted",
      "summary": "Keep your acknowledgement and submission date. The tracker cannot confirm that an authority has received or accepted an application.",
      "jurisdiction": "India — state/UT rules must be verified",
      "authority": "Department of Empowerment of Persons with Disabilities / relevant State or UT social welfare department",
      "sourceUrl": "https://depwd.gov.in/",
      "effectiveDate": null,
      "lastVerified": null,
      "status": "unverified"
    },
    {
      "id": "3712-1",
      "title": "Sanction and payment",
      "summary": "Record what an official notice or bank statement tells you; do not treat a user-entered status as a government-verified result.",
      "jurisdiction": "India — state/UT rules must be verified",
      "authority": "Department of Empowerment of Persons with Disabilities / relevant State or UT social welfare department",
      "sourceUrl": "https://depwd.gov.in/",
      "effectiveDate": null,
      "lastVerified": null,
      "status": "unverified"
    },
    {
      "id": "3712-2",
      "title": "Non-payment grievance",
      "summary": "Use only a grievance or treasury channel confirmed on the relevant state government's official website.",
      "jurisdiction": "India — state/UT rules must be verified",
      "authority": "Department of Empowerment of Persons with Disabilities / relevant State or UT social welfare department",
      "sourceUrl": "https://depwd.gov.in/",
      "effectiveDate": null,
      "lastVerified": null,
      "status": "unverified"
    }
  ]
};

const CHECKLIST = [
  'Record only the payment month and date you personally checked an official notice or bank statement.',
  'Keep acknowledgement references offline; never enter full bank or identity numbers.',
  'Open the official source and confirm that it is the current government or statutory authority website.',
  'Check the latest notification, scheme guidelines or provider recognition record.',
  'Confirm the applicable State/UT, district and applicant category.',
  'Record the exact publication/effective date and the date the source was checked.',
  'Save an acknowledgement or a copy of the official communication for personal follow-up.',
  'Re-check the source before relying on a deadline, amount, eligibility rule or contact detail.'
];

const STORAGE_KEY = 'civic-help-setu:issue-3712:checklist';
const isBrowser = typeof window !== 'undefined';

function readChecklist() {
  if (!isBrowser) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function statusLabel(status) {
  return ({ active: 'Active — verified', expired: 'Expired', paused: 'Paused', unavailable: 'Unavailable', unverified: 'Unverified — confirm first' })[status] || 'Unverified — confirm first';
}

function SourceLink({ url, children }) {
  return <a href={url} target="_blank" rel="noreferrer noopener">{children}<ExternalLink size={14} aria-hidden="true" /></a>;
}

function StatusPill({ status }) {
  return <span className={`issue-status issue-status--${status}`}>{statusLabel(status)}</span>;
}

function RecordCard({ record, onSave, saved }) {
  return (
    <article className="issue-record">
      <div className="issue-record__top">
        <div><span className="issue-kicker">{record.jurisdiction}</span><h3>{record.title}</h3></div>
        <StatusPill status={record.status} />
      </div>
      <p>{record.summary}</p>
      <dl className="issue-metadata">
        <div><dt>Authority</dt><dd>{record.authority}</dd></div>
        <div><dt>Effective / publication date</dt><dd>{record.effectiveDate || 'Not recorded — verify official notice'}</dd></div>
        <div><dt>Last verified</dt><dd>{record.lastVerified || 'Not yet verified'}</dd></div>
      </dl>
      <div className="issue-record__actions">
        <SourceLink url={record.sourceUrl}>Official source</SourceLink>
        <button type="button" className="issue-button issue-button--quiet" onClick={() => onSave(record.id)} aria-pressed={saved}>
          <ClipboardCheck size={16} /> {saved ? 'Saved to checklist' : 'Add to checklist'}
        </button>
      </div>
    </article>
  );
}

function Checklist({ checked, onToggle }) {
  return <ol className="issue-checklist">{CHECKLIST.map((item, index) => (
    <li key={item}>
      <label><input type="checkbox" checked={Boolean(checked[index])} onChange={() => onToggle(index)} /><span>{item}</span></label>
    </li>
  ))}</ol>;
}

export default function DisabilityPensionPaymentTracker() {
  const [query, setQuery] = useState('');
  const [jurisdiction, setJurisdiction] = useState('all');
  const [saved, setSaved] = useState(readChecklist);
  const [checked, setChecked] = useState({});
  const [notice, setNotice] = useState('');
  const [correction, setCorrection] = useState('');
  const [showChecklist, setShowChecklist] = useState(false);

  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved)); }
    catch { setNotice('Your browser could not save the checklist. You can still use this page without saving.'); }
  }, [saved]);

  const jurisdictions = useMemo(() => ['all', ...new Set(FEATURE.records.map((item) => item.jurisdiction))], []);
  const filtered = useMemo(() => FEATURE.records.filter((item) => {
    const text = [item.title, item.summary, item.authority, item.jurisdiction].join(' ').toLowerCase();
    return text.includes(query.toLowerCase()) && (jurisdiction === 'all' || item.jurisdiction === jurisdiction);
  }), [query, jurisdiction]);

  const toggleSaved = (id) => setSaved((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  const toggleCheck = (index) => setChecked((current) => ({ ...current, [index]: !current[index] }));

  const exportChecklist = () => {
    const payload = { feature: FEATURE.title, exportedAt: new Date().toISOString(), savedRecords: saved, checklist: CHECKLIST.map((label, index) => ({ label, complete: Boolean(checked[index]) })) };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'civic-help-setu-3712-checklist.json';
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice('Checklist export prepared on this device.');
  };

  const sendCorrection = (event) => {
    event.preventDefault();
    if (!correction.trim()) { setNotice('Please describe what should be checked.'); return; }
    setNotice('Correction note prepared locally. Please share it with the project maintainers; it has not been submitted to an authority.');
    setCorrection('');
  };

  const clearSaved = () => {
    setSaved([]);
    setChecked({});
    setNotice('Saved checklist data cleared from this browser.');
  };

  return (
    <main className="issue-workspace" aria-labelledby="issue-page-title">
      <header className="issue-hero">
        <div className="issue-hero__eyebrow"><span>NSOC26 · Issue #{FEATURE.issue}</span><span>{FEATURE.kind}</span></div>
        <h1 id="issue-page-title">{FEATURE.title}</h1>
        <p>{FEATURE.description}</p>
        <div className="issue-hero__meta"><span><BookOpen size={16} /> For: {FEATURE.audience}</span><span><ShieldCheck size={16} /> Source-first guidance</span></div>
      </header>

      <section className="issue-notice" aria-label="Important information">
        <Info size={19} />
        <div><strong>Verification notice</strong><p>Entries below are research starting points, not confirmed scheme listings or eligibility decisions. Each item remains marked unverified until a maintainer checks a current official notification and records its date.</p></div>
      </section>

      <section className="issue-controls" aria-label="Search and filter directory">
        <label className="issue-search"><Search size={18} /><span className="sr-only">Search records</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search topics, authorities or services" /></label>
        <label className="issue-filter">Jurisdiction
          <select value={jurisdiction} onChange={(event) => setJurisdiction(event.target.value)}>
            {jurisdictions.map((item) => <option key={item} value={item}>{item === 'all' ? 'All jurisdictions' : item}</option>)}
          </select>
        </label>
        <button type="button" className="issue-button" onClick={() => setShowChecklist((value) => !value)} aria-expanded={showChecklist}>
          <ClipboardCheck size={16} /> {showChecklist ? 'Hide checklist' : 'Open checklist'}
        </button>
      </section>

      <div className="issue-results" aria-live="polite">{filtered.length} guidance item{filtered.length === 1 ? '' : 's'} found · {FEATURE.records.filter((item) => item.status === 'unverified').length} unverified</div>
      <section className="issue-records" aria-label="Guidance records">
        {filtered.length ? filtered.map((record) => <RecordCard key={record.id} record={record} onSave={toggleSaved} saved={saved.includes(record.id)} />) : <div className="issue-empty"><Search size={24} /><h2>No matching records</h2><p>Try a broader search or reset the jurisdiction filter.</p><button className="issue-button" type="button" onClick={() => { setQuery(''); setJurisdiction('all'); }}>Reset filters</button></div>}
      </section>

      {showChecklist && <section className="issue-panel" aria-labelledby="issue-checklist-title">
        <div className="issue-panel__heading"><div><span className="issue-kicker">Personal preparation</span><h2 id="issue-checklist-title">Before you rely on a listing</h2></div><span>{Object.values(checked).filter(Boolean).length}/{CHECKLIST.length} complete</span></div>
        <Checklist checked={checked} onToggle={toggleCheck} />
        <div className="issue-panel__actions"><button type="button" className="issue-button" onClick={exportChecklist}><Download size={16} /> Export checklist</button><button type="button" className="issue-button issue-button--quiet" onClick={clearSaved}><Trash2 size={16} /> Clear saved data</button></div>
      </section>}

      <section className="issue-source-card">
        <div><span className="issue-kicker">Primary authority</span><h2>{FEATURE.authority}</h2><p>Use this official source to locate current circulars, guidelines and authorised contacts. A portal landing page alone does not verify an individual scheme or centre.</p></div>
        <SourceLink url={FEATURE.source}>Open official authority website</SourceLink>
      </section>

      <section className="issue-feedback" aria-labelledby="issue-feedback-title">
        <div><span className="issue-kicker">Data quality</span><h2 id="issue-feedback-title">Flag information that needs review</h2><p>Do not include Aadhaar numbers, bank details, medical records or other sensitive personal information in this note.</p></div>
        <form onSubmit={sendCorrection}>
          <label htmlFor="issue-correction">What should maintainers verify?</label>
          <textarea id="issue-correction" rows="3" value={correction} onChange={(event) => setCorrection(event.target.value)} placeholder="Describe the listing or official notice to review..." />
          <button type="submit" className="issue-button"><Plus size={16} /> Prepare correction note</button>
        </form>
      </section>
      {notice && <p className="issue-live" role="status">{notice}</p>}
      <footer className="issue-footer"><CircleAlert size={16} /><p>This guide is informational, not legal, medical or benefit advice. Confirm rules with the responsible authority before applying or travelling. Civic Help Setu does not determine eligibility or access government case databases.</p></footer>
    </main>
  );
}
