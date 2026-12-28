import { useMemo, useState } from 'react';
import { AlertCircle, CalendarClock, ExternalLink, Info, ShieldCheck, Waves } from 'lucide-react';
import {
  createExistingWellNote,
  createGroundwaterRule,
  EXISTING_WELL_CHECKLIST,
  EXTRACTION_USES,
  findGroundwaterRuleConflicts,
  getGroundwaterDisclaimer,
  getGroundwaterRuleState,
  PUBLIC_OBJECTION_CHECKLIST,
  readGroundwaterWorkspace,
  RULE_STATUSES,
  writeGroundwaterWorkspace,
} from './groundwaterPermissionService';
import './GroundwaterPermissionNavigator.css';

function Field({ label, children }) {
  return <label className="gpn-field"><span>{label}</span>{children}</label>;
}

function RuleForm({ onSave, onCancel }) {
  const [jurisdiction, setJurisdiction] = useState('');
  const [useCategory, setUseCategory] = useState('domestic');
  const [status, setStatus] = useState('unknown');
  const [summary, setSummary] = useState('');
  const [exemptionText, setExemptionText] = useState('');
  const [authority, setAuthority] = useState('');
  const [url, setUrl] = useState('');
  const [publishedAt, setPublishedAt] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [effectiveTo, setEffectiveTo] = useState('');
  const [checkedAt, setCheckedAt] = useState('');
  const [error, setError] = useState('');
  const submit = (event) => {
    event.preventDefault();
    const result = createGroundwaterRule({
      jurisdiction, useCategory, status, summary, exemptionText,
      source: { authority, url, publishedAt, effectiveFrom, effectiveTo, checkedAt },
    });
    if (!result.ok) { setError(result.errors.join(' ')); return; }
    onSave(result.rule);
  };
  return (
    <form className="gpn-form" onSubmit={submit}>
      <div className="gpn-heading"><div><small>Jurisdiction-specific source record</small><h3>Add a groundwater rule / notification</h3></div><button type="button" className="gpn-secondary" onClick={onCancel}>Close</button></div>
      <p className="gpn-warning">Enter only what the current official notification states. Do not generalize a rule or exemption from one district or use category to another.</p>
      <div className="gpn-form-grid">
        <Field label="State / district / local jurisdiction"><input value={jurisdiction} onChange={(event) => setJurisdiction(event.target.value)} maxLength={120} required/></Field>
        <Field label="Extraction use category"><select value={useCategory} onChange={(event) => setUseCategory(event.target.value)}>{EXTRACTION_USES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field>
        <Field label="Rule status"><select value={status} onChange={(event) => setStatus(event.target.value)}>{RULE_STATUSES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field>
        <Field label="Rule summary (max 500 characters)"><textarea value={summary} onChange={(event) => setSummary(event.target.value)} maxLength={500} rows={2}/></Field>
        {status === 'exempt' && <Field label="Exemption wording from source (max 500 characters)"><textarea value={exemptionText} onChange={(event) => setExemptionText(event.target.value)} maxLength={500} rows={3} required/></Field>}
      </div>
      <h4>Official source and effective period</h4>
      <div className="gpn-form-grid">
        <Field label="Competent authority"><input value={authority} onChange={(event) => setAuthority(event.target.value)} maxLength={120} required/></Field>
        <Field label="Official rule / notification URL"><input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://" required/></Field>
        <Field label="Publication date"><input type="date" value={publishedAt} onChange={(event) => setPublishedAt(event.target.value)} required/></Field>
        <Field label="Effective from"><input type="date" value={effectiveFrom} onChange={(event) => setEffectiveFrom(event.target.value)} required/></Field>
        <Field label="Effective to (optional)"><input type="date" value={effectiveTo} onChange={(event) => setEffectiveTo(event.target.value)}/></Field>
        <Field label="Last checked"><input type="date" value={checkedAt} onChange={(event) => setCheckedAt(event.target.value)} required/></Field>
      </div>
      {error && <p className="gpn-error" role="alert">{error}</p>}
      <button type="submit">Save source record</button>
    </form>
  );
}

export default function GroundwaterPermissionNavigator() {
  const [workspace, setWorkspace] = useState(() => readGroundwaterWorkspace());
  const [jurisdiction, setJurisdiction] = useState('');
  const [useCategory, setUseCategory] = useState('domestic');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [panel, setPanel] = useState('');
  const [caseLabel, setCaseLabel] = useState('Existing borewell case A');
  const [registrationState, setRegistrationState] = useState('unknown');
  const [authorityReference, setAuthorityReference] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const conflicts = useMemo(() => findGroundwaterRuleConflicts(workspace.rules), [workspace.rules]);
  const matching = workspace.rules.filter((rule) => rule.useCategory === useCategory && (!jurisdiction || rule.jurisdiction.toLocaleLowerCase() === jurisdiction.toLocaleLowerCase()));
  const stateResults = matching.map((rule) => ({ rule, result: getGroundwaterRuleState(rule, selectedDate) }));

  const persist = (next, message) => {
    setWorkspace(next);
    const result = writeGroundwaterWorkspace(next);
    setError(result.ok ? '' : result.message);
    setNotice(message);
  };

  const saveRule = (rule) => {
    persist({ ...workspace, rules: [rule, ...workspace.rules] }, 'Groundwater rule saved locally as a community-entered source record pending review.');
    setPanel('');
  };

  const saveWellNote = (event) => {
    event.preventDefault();
    const result = createExistingWellNote({ caseLabel, useCategory, registrationState, authorityReference });
    if (!result.ok) { setError(result.error); return; }
    persist({ ...workspace, existingWells: [result.note, ...workspace.existingWells] }, 'Private existing-well note saved locally.');
    setCaseLabel('Existing borewell case A');
    setAuthorityReference('');
  };

  return (
    <main className="gpn-page">
      <header className="gpn-hero"><small>NSOC26 · Groundwater governance</small><h1>Groundwater Borewell Permission and Community Aquifer Rule Navigator</h1><p>Check source-backed groundwater abstraction requirements by jurisdiction and use category, and prepare records for existing borewells.</p><div className="gpn-warning"><AlertCircle size={18} aria-hidden="true"/><span>No central or State groundwater rule database is preloaded. Unknown rules and exemptions remain unknown until verified against a current official notification.</span></div></header>

      <section className="gpn-panel" aria-labelledby="gpn-rules-title"><div className="gpn-heading"><div><small>Jurisdiction and use sensitive</small><h2 id="gpn-rules-title">Check a groundwater rule</h2></div><Waves size={22} aria-hidden="true"/></div><div className="gpn-filters"><Field label="State / district / local jurisdiction"><input value={jurisdiction} onChange={(event) => setJurisdiction(event.target.value)} placeholder="Enter State and district"/></Field><Field label="Use category"><select value={useCategory} onChange={(event) => setUseCategory(event.target.value)}>{EXTRACTION_USES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field><Field label="Check rule for date"><input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)}/></Field></div><div className="gpn-results">{stateResults.length ? stateResults.map(({ rule, result }) => <article key={rule.id}><header><strong>{rule.jurisdiction} · {EXTRACTION_USES.find((item) => item.value === rule.useCategory)?.label}</strong><span className={`gpn-status gpn-status--${result.status}`}>{result.label}</span></header><p>{result.detail}</p>{result.exemptionText && <blockquote><strong>Source-stated exemption:</strong> {result.exemptionText}</blockquote>}<a href={rule.source.url} target="_blank" rel="noreferrer">{rule.source.authority} official source <ExternalLink size={13} aria-hidden="true"/></a><small>Effective {rule.source.effectiveFrom}{rule.source.effectiveTo ? ' to ' + rule.source.effectiveTo : ' onward'} · checked {rule.source.checkedAt}</small></article>) : <p className="gpn-empty">No rule record for this jurisdiction and use category. Confirm the requirement with the competent groundwater authority. Do not assume an exemption.</p>}</div>{conflicts.length > 0 && <p className="gpn-conflict" role="status"><AlertCircle size={16} aria-hidden="true"/> {conflicts.length} overlapping source conflict(s) detected for the same jurisdiction and use category. Verify which notification supersedes the other.</p>}<button type="button" onClick={() => setPanel('rule')}>Add official source record</button></section>

      {panel === 'rule' && <section className="gpn-panel"><RuleForm onSave={saveRule} onCancel={() => setPanel('')}/></section>}

      <section className="gpn-panel" aria-labelledby="gpn-existing-title"><div className="gpn-heading"><div><small>Existing borewell registration / renewal</small><h2 id="gpn-existing-title">Prepare an existing-well record</h2></div><CalendarClock size={22} aria-hidden="true"/></div><p className="gpn-muted">Use a private case label. Do not store the owner’s name, exact coordinates, borewell number or private address here.</p><form className="gpn-form" onSubmit={saveWellNote}><div className="gpn-form-grid"><Field label="Private case label"><input value={caseLabel} onChange={(event) => setCaseLabel(event.target.value)} maxLength={60} required/></Field><Field label="Use category"><select value={useCategory} onChange={(event) => setUseCategory(event.target.value)}>{EXTRACTION_USES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field><Field label="Registration status"><select value={registrationState} onChange={(event) => setRegistrationState(event.target.value)}><option value="unknown">Unknown</option><option value="registered">Registered / permission reference exists</option><option value="not-registered">Not registered / not found</option></select></Field><Field label="Authority reference (optional)"><input value={authorityReference} onChange={(event) => setAuthorityReference(event.target.value)} maxLength={80}/></Field></div><button type="submit">Save private existing-well note</button></form>{workspace.existingWells.map((item) => <article className="gpn-well-note" key={item.id}><strong>{item.caseLabel}</strong><p>{EXTRACTION_USES.find((entry) => entry.value === item.useCategory)?.label} · {item.registrationState.replaceAll('-', ' ')}</p></article>)}</section>

      <section className="gpn-panel" aria-labelledby="gpn-checklist-title"><div className="gpn-heading"><div><small>Existing borewell compliance</small><h2 id="gpn-checklist-title">Registration and renewal checklist</h2></div><ShieldCheck size={22} aria-hidden="true"/></div><ol>{EXISTING_WELL_CHECKLIST.map((item) => <li key={item}>{item}</li>)}</ol><h3>Public notice / objection route</h3><ol>{PUBLIC_OBJECTION_CHECKLIST.map((item) => <li key={item}>{item}</li>)}</ol><p className="gpn-warning"><Info size={16} aria-hidden="true"/> This checklist is preparatory only. It does not confirm that a public objection route exists in every jurisdiction.</p></section>

      {error && <p className="gpn-error" role="alert">{error}</p>}{notice && <p className="gpn-success" role="status">{notice}</p>}{workspace.error && <p className="gpn-error" role="alert">{workspace.error}</p>}
      <footer className="gpn-footer"><ShieldCheck size={18} aria-hidden="true"/><p>{getGroundwaterDisclaimer()} The guide is for existing-well compliance and rule discovery, not for planning new extraction.</p></footer>
    </main>
  );
}
