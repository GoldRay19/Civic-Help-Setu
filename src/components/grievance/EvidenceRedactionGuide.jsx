import { createPortal, flushSync } from 'react-dom';
import { useOptionalAuth } from '../../context/AuthContext';
import AttachmentEditor from './attachment/AttachmentEditor';
import { history, reviewHistory } from './attachment/guidance';
import { useMemo, useState } from 'react';

const REDACTION_STEPS = [
  { id: 'identity', title: 'Remove unnecessary full identity numbers', detail: 'Mask full Aadhaar, PAN, passport, voter and other identity numbers unless the receiving authority specifically requires them.' },
  { id: 'bank', title: 'Remove unrelated bank and payment details', detail: 'Hide account numbers, card numbers, UPI IDs, balances and unrelated transaction information.' },
  { id: 'credentials', title: 'Remove passwords and authentication secrets', detail: 'Never attach passwords, OTPs, recovery codes, access tokens or QR codes that grant account access.' },
  { id: 'third-party', title: 'Review third-party personal information', detail: 'Remove unrelated names, phone numbers, addresses, faces and private correspondence.' },
  { id: 'relevance', title: 'Keep evidence relevant to the grievance', detail: 'Retain the dates, event description and reference details needed to understand the complaint.' },
  { id: 'integrity', title: 'Preserve an untouched original securely', detail: 'Keep the original file separately. Do not alter the original evidence or present an edited copy as an untouched original.' },
  { id: 'preview', title: 'Inspect the exported redacted copy', detail: 'Check that hidden text, document layers, metadata, thumbnails and OCR text do not expose removed information.' },
];

function Reference({ print = false }) {
  let sources;
  try { sources = reviewHistory(history); }
  catch { return <p role="alert">Official reference unavailable. Verify the destination with the receiving office.</p>; }
  return sources.map(source => <div key={source.version}>
    <a href={source.url} target="_blank" rel="noreferrer">{source.title} (external)</a>
    {print && <p>{source.url}</p>}
    <p>{source.authority} · {source.jurisdiction} · v{source.version}</p>
    <p>Updated {source.updated} · Checked {source.checked} · {source.label}</p>
    <p>Reviewer note · {source.note}</p>
  </div>);
}

export default function EvidenceRedactionGuide() {
  const auth = useOptionalAuth();
  return <Guide key={auth?.user?.id || 'guest'} />;
}

function Guide() {
  const [printing, setPrinting] = useState(false);
  const [events, setEvents] = useState([]);
  const record = action => setEvents(previous => action
    ? [...previous, { action, at: new Date().toISOString() }].slice(-20) : []);
  function printChecklist() {
    flushSync(() => setPrinting(true));
    document.body.classList.add('printing-redaction');
    try { window.print(); }
    finally { document.body.classList.remove('printing-redaction'); setPrinting(false); }
  }
  const [checked, setChecked] = useState({});
  const [expanded, setExpanded] = useState(true);
  const completed = useMemo(() => REDACTION_STEPS.filter((step) => checked[step.id]).length, [checked]);
  const toggle = (id) => setChecked((current) => ({ ...current, [id]: !current[id] }));
  const reset = () => setChecked({});
  return (
    <section aria-labelledby="evidence-redaction-title" style={{ margin: '1.25rem 0', padding: '1rem', border: '1px solid var(--border-main)', borderRadius: '0.8rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div><h2 id="evidence-redaction-title" style={{ marginBottom: '0.25rem' }}>Safe attachment and evidence redaction guide</h2><p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{completed} of {REDACTION_STEPS.length} preparation checks completed</p></div>
        <button type="button" className="btn btn-secondary" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>{expanded ? 'Collapse guide' : 'Expand guide'}</button>
      </div>
      <div role="progressbar" aria-label="Evidence safety checklist progress" aria-valuemin="0" aria-valuemax={REDACTION_STEPS.length} aria-valuenow={completed} style={{ height: '0.45rem', background: 'var(--border-light)', borderRadius: '99px', margin: '0.75rem 0', overflow: 'hidden' }}><div style={{ width: `${(completed / REDACTION_STEPS.length) * 100}%`, height: '100%', background: 'var(--accent-main)' }} /></div>
      <AttachmentEditor onHistory={record} />
      <p>Essential checks concern privacy, relevance and keeping the original. Supporting correspondence is optional for this review. The receiving authority sets submission requirements.</p>
      <details><summary>Official destination and my recent actions</summary>
        <Reference />
        <p>Unofficial activity on this device · last 20 actions</p>
        <ol>{events.map((e, i) => <li key={i}>{e.at} · {e.action}</li>)}</ol>
      </details>
      {printing && createPortal(<div className="redaction-summary">
        <h1>Grievance attachment checklist · unofficial</h1>
        <p>Keep the original and inspect the edited copy before sharing. No complaint has been submitted by this tool.</p>
        <ol>{REDACTION_STEPS.map(step => <li key={step.id}>{checked[step.id] ? '[x]' : '[ ]'} {step.title}</li>)}</ol>
        <h2>Recent actions</h2>
        {events.map((e, i) => <p key={i}>{e.at} · {e.action}</p>)}
        <Reference print />
      </div>, document.body)}
      {expanded && <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.6rem' }}>
        {REDACTION_STEPS.map((step) => <li key={step.id} style={{ padding: '0.7rem', border: '1px solid var(--border-light)', borderRadius: '0.55rem' }}><label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', cursor: 'pointer' }}><input type="checkbox" checked={Boolean(checked[step.id])} onChange={() => toggle(step.id)} /><span><strong>{step.title}</strong><span style={{ display: 'block', marginTop: '0.2rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{step.detail}</span></span></label></li>)}
      </ul>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', marginTop: '0.8rem' }}><button type="button" className="btn btn-secondary" onClick={reset}>Reset checklist</button><button type="button" className="btn btn-secondary" onClick={printChecklist}>Print redaction checklist</button></div>
      <p role="note" style={{ marginBottom: 0, marginTop: '0.8rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Redaction guidance is not a guarantee that a file is safe. Use a trusted offline tool, inspect the final file and follow the receiving authority’s current attachment rules. Never destroy or modify the only original evidence copy.</p>
    </section>
  );
}
