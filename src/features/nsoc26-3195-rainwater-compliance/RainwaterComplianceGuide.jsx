import { useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, ClipboardCheck, Droplets, Info, ShieldCheck, Wrench } from 'lucide-react';
import { BUILDING_CATEGORIES, createMaintenanceEntry, DEMO_JURISDICTION_RECORDS, findApplicableRule, maintenanceReminderState, readMaintenanceLog, RWH_COMPONENTS, safeGroundwaterStatement, saveMaintenanceLog, summarizeMaintenance } from './rainwaterComplianceService';
import './RainwaterComplianceGuide.css';

export default function RainwaterComplianceGuide() {
  const [jurisdiction, setJurisdiction] = useState('');
  const [category, setCategory] = useState('other');
  const [buildingId, setBuildingId] = useState('My building');
  const [componentId, setComponentId] = useState(RWH_COMPONENTS[0].id);
  const [outcome, setOutcome] = useState('clear');
  const [checkedAt, setCheckedAt] = useState(new Date().toISOString().slice(0, 10));
  const [reminderDate, setReminderDate] = useState('');
  const [notes, setNotes] = useState('');
  const [entries, setEntries] = useState(() => readMaintenanceLog());
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const rule = useMemo(() => findApplicableRule(DEMO_JURISDICTION_RECORDS, jurisdiction, category), [jurisdiction, category]);
  const summary = useMemo(() => summarizeMaintenance(entries), [entries]);

  const submit = (event) => {
    event.preventDefault();
    const result = createMaintenanceEntry({ buildingId, componentId, outcome, checkedAt, reminderDate, notes });
    if (!result.ok) { setError(result.error); return; }
    const next = [result.entry, ...entries];
    const saved = saveMaintenanceLog(next);
    setEntries(next);
    setNotes('');
    setError(saved.ok ? '' : saved.message);
    setNotice('Maintenance entry saved in this browser. It does not certify legal compliance or groundwater recharge.');
  };

  const exportLog = () => {
    const rows = [['Building label', 'Component', 'Checked at', 'Outcome', 'Notes', 'Reminder date'], ...entries.map((entry) => [entry.buildingId, RWH_COMPONENTS.find((item) => item.id === entry.componentId)?.label || entry.componentId, entry.checkedAt, entry.outcome, entry.notes, entry.reminderDate || ''])];
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'rainwater-maintenance-log.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return <main className="rwh-page">
    <header className="rwh-hero"><small>NSOC26 · Building water resilience</small><h1>Rainwater-Harvesting Compliance Inspection and Maintenance Guide</h1><p>Check what is documented for your jurisdiction, review routine system-care tasks and keep a local maintenance record.</p><div className="rwh-warning"><Info size={18} aria-hidden="true"/><span>No verified state or local-body bylaw records are connected in this demonstration. Building thresholds, exemptions and legal obligations remain unknown until an official, current source is supplied.</span></div></header>
    <section className="rwh-panel" aria-labelledby="rwh-rule-title"><div className="rwh-heading"><div><small>Jurisdiction and building type</small><h2 id="rwh-rule-title">Check applicable requirements</h2></div><ShieldCheck size={22} aria-hidden="true"/></div><div className="rwh-fields"><label>State / local body<input value={jurisdiction} onChange={(event) => setJurisdiction(event.target.value)} placeholder="Enter your municipality or local body"/></label><label>Building category<select value={category} onChange={(event) => setCategory(event.target.value)}>{BUILDING_CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label></div><div className="rwh-rule-state"><strong>{rule.label}</strong><p>{rule.detail}</p>{rule.threshold&&<p><b>Quoted threshold:</b> {rule.threshold}</p>}{rule.exemption&&<p><b>Exemption:</b> {rule.exemption}</p>}{rule.authority&&<p><b>Authority:</b> {rule.authority}</p>}{rule.source?.url&&<a href={rule.source.url} target="_blank" rel="noreferrer">{rule.source.name || rule.source.url}</a>}<p className="rwh-note">Do not rely on an exemption or threshold until it is checked against the current official bylaw and building approval record.</p></div></section>
    <section className="rwh-panel" aria-labelledby="rwh-maintenance-title"><div className="rwh-heading"><div><small>Routine system care</small><h2 id="rwh-maintenance-title">Inspection and maintenance checklist</h2></div><Wrench size={22} aria-hidden="true"/></div><div className="rwh-component-grid">{RWH_COMPONENTS.map((item,index)=><article key={item.id} className="rwh-component"><span className="rwh-number">{index+1}</span><div><h3>{item.label}</h3><p>{item.frequency}</p></div></article>)}</div><p className="rwh-note">Follow the approved design, equipment manufacturer's instructions and local technical guidance. Do not enter confined tanks, pits or recharge chambers without qualified personnel and required safety controls.</p></section>
    <section className="rwh-panel" aria-labelledby="rwh-process-title"><div className="rwh-heading"><div><small>Inspection / correction journey</small><h2 id="rwh-process-title">How to prepare for an authority inspection</h2></div><ClipboardCheck size={22} aria-hidden="true"/></div><ol className="rwh-steps"><li>Identify the local body or water department responsible for building approvals and rainwater-harvesting compliance.</li><li>Find the current bylaw, building approval condition or official notice for the correct building category.</li><li>Record the system design, installer or maintenance provider details and previous service dates where available.</li><li>Ask the authority which inspection, completion certificate or correction form applies to the property.</li><li>Keep copies of notices, inspection observations and repair receipts; submit corrections through the official channel.</li><li>Request written confirmation when an inspection or correction is closed.</li></ol><p className="rwh-note">The application route and inspection authority are jurisdiction-specific. This guide does not submit an application or represent that a building has passed inspection.</p></section>
    <section className="rwh-panel" aria-labelledby="rwh-log-title"><div className="rwh-heading"><div><small>Private browser record</small><h2 id="rwh-log-title">Maintenance log</h2></div><Droplets size={22} aria-hidden="true"/></div><div className="rwh-summary"><span>{summary.total} entries</span><span>{summary.repairNeeded} repair-needed</span><span>{summary.notChecked} not checked</span><span>Latest: {summary.latestDate ? new Date(summary.latestDate).toLocaleDateString() : 'None'}</span></div><form className="rwh-form" onSubmit={submit}><label>Private building label<input value={buildingId} onChange={(event) => setBuildingId(event.target.value)} maxLength={60}/></label><label>Component<select value={componentId} onChange={(event) => setComponentId(event.target.value)}>{RWH_COMPONENTS.map((item)=><option key={item.id} value={item.id}>{item.label}</option>)}</select></label><label>Inspection date<input type="date" value={checkedAt} onChange={(event)=>setCheckedAt(event.target.value)}/></label><label>Outcome<select value={outcome} onChange={(event)=>setOutcome(event.target.value)}><option value="clear">No issue observed</option><option value="cleaned">Cleaned / maintained</option><option value="repair-needed">Repair needed</option><option value="not-accessible">Could not safely access</option><option value="not-installed">Not installed</option><option value="not-checked">Not checked</option></select></label><label>Next reminder (optional)<input type="date" value={reminderDate} onChange={(event)=>setReminderDate(event.target.value)}/></label><label>Notes (optional, max 300 characters)<textarea rows={3} maxLength={300} value={notes} onChange={(event)=>setNotes(event.target.value)}/></label><button type="submit">Save maintenance entry</button><button type="button" className="rwh-secondary" onClick={exportLog} disabled={!entries.length}>Export CSV</button></form>{error&&<p className="rwh-error" role="alert">{error}</p>}{notice&&<p className="rwh-success" role="status">{notice}</p>}
      {entries.length>0&&<div className="rwh-entry-list"><h3>Saved entries</h3>{entries.map((entry)=><article key={entry.id}><div><strong>{RWH_COMPONENTS.find((item)=>item.id===entry.componentId)?.label || entry.componentId}</strong><p>{entry.buildingId} · {entry.checkedAt} · {entry.outcome}</p>{entry.notes&&<p>{entry.notes}</p>}</div><span className={`rwh-reminder rwh-reminder--${maintenanceReminderState(entry)}`}>{maintenanceReminderState(entry).replaceAll('-',' ')}</span></article>)}</div>}
    </section>
    <footer className="rwh-footer"><CheckCircle2 size={18} aria-hidden="true"/><p>{safeGroundwaterStatement()} Routine inspection records are not proof of statutory compliance.</p><CalendarDays size={18} aria-hidden="true"/></footer>
  </main>;
}
