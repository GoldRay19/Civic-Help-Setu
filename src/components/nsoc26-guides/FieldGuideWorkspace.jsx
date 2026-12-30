import { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardList, Download, ExternalLink, Search, ShieldAlert } from 'lucide-react';
import './FieldGuideWorkspace.css';

function safeUrl(value) {
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password; }
  catch { return false; }
}
function parseSource(item) {
  const text = String(item || '');
  const split = text.lastIndexOf(': https://');
  if (split < 0) return { label: text, url: '' };
  return { label: text.slice(0, split).trim(), url: text.slice(split + 2).trim() };
}
function makePlan(guide, values, checked, notes) {
  return [
    guide.title, '', 'Location and enquiry details:',
    ...guide.workflow.fields.map((field) => field.label + ': ' + (values[field.name] || 'Not provided')),
    '', 'Preparation checklist:',
    ...guide.checklist.map((item) => (checked.includes(item.id) ? '[x] ' : '[ ] ') + item.label),
    '', 'Notes:', notes.trim() || 'None',
    '', 'Recommended next steps:', ...guide.workflow.nextSteps.map((step, index) => (index + 1) + '. ' + step),
    '', 'This is a locally prepared information note. It is not an application, complaint submission, eligibility decision or official status record.'
  ].join('\n');
}

export default function FieldGuideWorkspace({ guide }) {
  const items = Array.isArray(guide.checklist) ? guide.checklist : [];
  const fields = guide.workflow?.fields || [];
  const initial = useMemo(() => Object.fromEntries(fields.map((field) => [field.name, ''])), [fields]);
  const [checked, setChecked] = useState([]);
  const [filter, setFilter] = useState('');
  const [values, setValues] = useState(initial);
  const [notes, setNotes] = useState('');
  const [plan, setPlan] = useState('');
  const [message, setMessage] = useState('');
  const [scenario, setScenario] = useState('');
  const [showAllSteps, setShowAllSteps] = useState(false);
  const visibleItems = items.filter((item) => (item.label + ' ' + item.detail).toLowerCase().includes(filter.trim().toLowerCase()));
  const percent = Math.round((checked.length / Math.max(items.length, 1)) * 100);
  const sources = (guide.sourceHints || []).map(parseSource);
  const complete = fields.filter((field) => field.required).every((field) => String(values[field.name] || '').trim());
  const update = (name, value) => setValues((current) => ({ ...current, [name]: value }));

  function toggle(id) {
    setChecked((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }
  function prepare(event) {
    event.preventDefault();
    const missing = fields.filter((field) => field.required && !String(values[field.name] || '').trim());
    const invalidUrl = fields.filter((field) => field.type === 'url' && values[field.name] && !safeUrl(values[field.name]));
    if (missing.length || invalidUrl.length) {
      setMessage(missing.length ? 'Complete the required fields: ' + missing.map((field) => field.label).join(', ') : 'Enter a valid HTTP(S) source address without embedded credentials.');
      setPlan('');
      return;
    }
    setPlan(makePlan(guide, values, checked, notes));
    setMessage('Preparation note created in this browser session. It has not been submitted to an authority; review it before sharing.');
  }
  function download() {
    if (!plan) return;
    const blob = new Blob([plan], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'civic-service-preparation-note.txt';
    link.click();
    URL.revokeObjectURL(url);
    setMessage('Preparation note downloaded. It has not been submitted to an authority.');
  }
  async function copy() {
    if (!plan) return;
    try { await navigator.clipboard.writeText(plan); setMessage('Preparation note copied.'); }
    catch { setMessage('Clipboard access is unavailable; use Download note instead.'); }
  }

  return <main className="fgw-page" aria-labelledby="fgw-title">
    <header className="fgw-hero"><span className="fgw-eyebrow">Civic service preparation workspace</span><h1 id="fgw-title">{guide.title}</h1><p>{guide.summary}</p><div className="fgw-safety"><ShieldAlert size={18} aria-hidden="true" /><span>{guide.focus}</span></div></header>
    <section className="fgw-section" aria-labelledby="fgw-jurisdiction"><h2 id="fgw-jurisdiction">Who is responsible?</h2><p>{guide.jurisdictionNote}</p><div className="fgw-source-grid">{sources.map((source, index) => <div className="fgw-source" key={source.label + index}>{source.url && safeUrl(source.url) ? <a href={source.url} target="_blank" rel="noreferrer">{source.label} <ExternalLink size={13} aria-hidden="true" /></a> : <strong>{source.label}</strong>}<small>Confirm current jurisdiction and instructions on the authority's own website.</small></div>)}</div></section>
    <section className="fgw-section" aria-labelledby="fgw-checklist"><div className="fgw-heading"><div><span className="fgw-kicker">01 / Readiness</span><h2 id="fgw-checklist">Preparation checklist</h2></div><strong className="fgw-percent">{checked.length}/{items.length} · {percent}%</strong></div><div className="fgw-progress" role="progressbar" aria-label="Checklist completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow={percent}><span style={{ width: percent + '%' }} /></div><label className="fgw-search"><Search size={16} aria-hidden="true" /><span className="fgw-sr-only">Filter checklist</span><input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Find a checklist item…" /></label><div className="fgw-checklist">{visibleItems.map((item) => <label className={checked.includes(item.id) ? 'fgw-check fgw-check--done' : 'fgw-check'} key={item.id}><input type="checkbox" checked={checked.includes(item.id)} onChange={() => toggle(item.id)} /><span><strong>{item.label}</strong><small>{item.detail}</small></span><CheckCircle2 size={18} aria-hidden="true" /></label>)}</div>{visibleItems.length === 0 && <p className="fgw-empty">No checklist items match that search.</p>}<button type="button" className="fgw-text-button" onClick={() => setChecked([])}>Clear checklist progress</button></section>
    <section className="fgw-section" aria-labelledby="fgw-workflow"><span className="fgw-kicker">02 / Prepare locally</span><h2 id="fgw-workflow">{guide.workflow.heading}</h2><p>{guide.workflow.description}</p><form onSubmit={prepare}><div className="fgw-fields">{fields.map((field) => <label key={field.name}>{field.label}{field.required ? ' *' : ''}{field.type === 'select' ? <select required={Boolean(field.required)} value={values[field.name] || ''} onChange={(event) => update(field.name, event.target.value)}><option value="">Choose an option</option>{(field.options || []).map((option) => <option key={option}>{option}</option>)}</select> : field.type === 'textarea' ? <textarea required={Boolean(field.required)} maxLength={500} rows={3} value={values[field.name] || ''} onChange={(event) => update(field.name, event.target.value)} placeholder={field.placeholder || ''} /> : <input type={field.type === 'url' ? 'url' : field.type === 'date' ? 'date' : 'text'} required={Boolean(field.required)} maxLength={160} value={values[field.name] || ''} onChange={(event) => update(field.name, event.target.value)} placeholder={field.placeholder || ''} />}</label>)}</div><label className="fgw-notes">Additional notes (avoid sensitive personal information)<textarea rows={3} maxLength={800} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Optional: brief, non-sensitive context…" /></label><div className="fgw-actions"><button type="submit" disabled={!complete}><ClipboardList size={16} /> Prepare note</button><button type="button" className="fgw-secondary" onClick={() => { setValues(initial); setNotes(''); setPlan(''); setMessage('Form cleared.'); }}>Reset form</button></div></form><p className="fgw-feedback" role="status" aria-live="polite">{message || 'Session-only workspace. Do not enter passwords, OTPs, bank credentials, full identity numbers or confidential records.'}</p>{plan && <div className="fgw-plan"><h3>Review your preparation note</h3><pre>{plan}</pre><div className="fgw-actions"><button type="button" onClick={download}><Download size={16} /> Download note</button><button type="button" className="fgw-secondary" onClick={copy}>Copy note</button></div></div>}</section>
    <section className="fgw-section" aria-labelledby="fgw-steps"><div className="fgw-heading"><div><span className="fgw-kicker">03 / Follow-up</span><h2 id="fgw-steps">Recommended next steps</h2></div><button className="fgw-text-button" type="button" onClick={() => setShowAllSteps((value) => !value)}>{showAllSteps ? 'Show fewer' : 'Show all'}</button></div><ol className="fgw-steps">{(showAllSteps ? guide.steps : guide.steps.slice(0, 4)).map((step) => <li key={step.title}><strong>{step.title}</strong><p>{step.detail}</p></li>)}</ol>{guide.steps.length > 4 && !showAllSteps && <p className="fgw-muted">{guide.steps.length - 4} more guidance steps available.</p>}</section>
    {guide.scenarios?.length > 0 && <section className="fgw-section" aria-labelledby="fgw-scenarios"><span className="fgw-kicker">04 / Common situations</span><h2 id="fgw-scenarios">What if this happens?</h2><div className="fgw-scenarios">{guide.scenarios.map((item) => <details key={item.title}><summary>{item.title}</summary><p>{item.response}</p></details>)}</div></section>}
    <footer className="fgw-footer">This workspace provides general preparation information only. It does not submit a request, confirm eligibility, verify a complaint, or guarantee an authority's response.</footer>
  </main>;
}
