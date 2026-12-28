import { useMemo, useState } from 'react';
import { AlertCircle, Clock3, ExternalLink, FileText, Info, ShieldCheck, VolumeX } from 'lucide-react';
import {
  buildNeutralNoiseReportChecklist,
  checkPermissionWindow,
  createNoiseObservation,
  createPermissionRecord,
  createStateNightExemptionRecord,
  findPermissionSourceConflicts,
  getAudioPrivacyNotice,
  getAmbientNoiseStandard,
  getNoiseAuthorityGuidance,
  getNoiseAuthorityRoleNotice,
  getNoisePeriod,
  getNoisePermissionBoundaryNotice,
  getNoiseSourceFreshness,
  evaluateNightLoudspeakerUse,
  NOISE_AMBIENT_STANDARDS,
  NOISE_RULES_SOURCES,
  NOISE_RULES_SUMMARY,
  NOISE_STATES_AND_UTS,
  NOISE_SOURCE_CATEGORIES,
  PERMISSION_TYPES,
  readNoiseWorkspace,
  writeNoiseWorkspace,
} from './noisePermissionGuideService';
import './NoisePermissionGuide.css';

function Field({ label, children }) {
  return <label className="npg-field"><span>{label}</span>{children}</label>;
}

function PermissionForm({ onSave, onCancel }) {
  const [jurisdiction, setJurisdiction] = useState('');
  const [sourceCategory, setSourceCategory] = useState('loudspeaker-pa');
  const [permissionType, setPermissionType] = useState('general-rule');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [conditions, setConditions] = useState('');
  const [authority, setAuthority] = useState('');
  const [url, setUrl] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [effectiveTo, setEffectiveTo] = useState('');
  const [checkedAt, setCheckedAt] = useState('');
  const [error, setError] = useState('');
  const submit = (event) => {
    event.preventDefault();
    const result = createPermissionRecord({
      jurisdiction, sourceCategory, permissionType, startTime, endTime, conditions,
      source: { authority, url, effectiveFrom, effectiveTo, checkedAt },
    });
    if (!result.ok) { setError(result.errors.join(' ')); return; }
    onSave(result.record);
  };
  return (
    <form className="npg-form" onSubmit={submit}>
      <div className="npg-heading"><div><small>Source-backed permission record</small><h3>Add published rule / permission</h3></div><button type="button" className="npg-secondary" onClick={onCancel}>Close</button></div>
      <p className="npg-warning">Enter only conditions stated in an official source. A general rule is not the same as an event-specific permission or exemption.</p>
      <div className="npg-form-grid">
        <Field label="State / district / local jurisdiction"><input value={jurisdiction} onChange={(event) => setJurisdiction(event.target.value)} maxLength={120} required/></Field>
        <Field label="Noise source category"><select value={sourceCategory} onChange={(event) => setSourceCategory(event.target.value)}>{NOISE_SOURCE_CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field>
        <Field label="Rule / permission type"><select value={permissionType} onChange={(event) => setPermissionType(event.target.value)}>{PERMISSION_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field>
        <Field label="Permitted window start (local time)"><input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)}/></Field>
        <Field label="Permitted window end (local time)"><input type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)}/></Field>
        <Field label="Conditions (max 500 characters)"><textarea value={conditions} onChange={(event) => setConditions(event.target.value)} maxLength={500} rows={2}/></Field>
      </div>
      <h4>Official source provenance</h4>
      <div className="npg-form-grid">
        <Field label="Issuing authority"><input value={authority} onChange={(event) => setAuthority(event.target.value)} maxLength={120} required/></Field>
        <Field label="Official source URL"><input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://" required/></Field>
        <Field label="Effective from"><input type="date" value={effectiveFrom} onChange={(event) => setEffectiveFrom(event.target.value)} required/></Field>
        <Field label="Effective to (optional)"><input type="date" value={effectiveTo} onChange={(event) => setEffectiveTo(event.target.value)}/></Field>
        <Field label="Last checked"><input type="date" value={checkedAt} onChange={(event) => setCheckedAt(event.target.value)} required/></Field>
      </div>
      {error && <p className="npg-error" role="alert">{error}</p>}
      <button type="submit">Save source record</button>
    </form>
  );
}

function StateExemptionForm({ onSave, onCancel }) {
  const [state, setState] = useState('Uttar Pradesh');
  const [authority, setAuthority] = useState('');
  const [eventDates, setEventDates] = useState('');
  const [startTime, setStartTime] = useState('22:00');
  const [endTime, setEndTime] = useState('24:00');
  const [conditions, setConditions] = useState('');
  const [url, setUrl] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [effectiveTo, setEffectiveTo] = useState('');
  const [checkedAt, setCheckedAt] = useState('');
  const [error, setError] = useState('');
  const submit = (event) => {
    event.preventDefault();
    const dates = eventDates.split(',').map((item) => item.trim()).filter(Boolean);
    const result = createStateNightExemptionRecord({
      state,
      authority,
      eventDates: dates,
      startTime,
      endTime,
      conditions,
      source: { authority, url, effectiveFrom, effectiveTo, checkedAt },
    });
    if (!result.ok) { setError(result.errors.join(' ')); return; }
    onSave(result.record);
  };
  return (
    <form className="npg-form" onSubmit={submit}>
      <div className="npg-heading"><div><small>Rule 5(3) · Official State order</small><h3>Add a State-notified festival exemption</h3></div><button type="button" className="npg-secondary" onClick={onCancel}>Close</button></div>
      <p className="npg-warning">Only enter dates published in an official State Government / authorised District Authority order. This form checks a single order record, not the cumulative 15-day State allowance across all orders.</p>
      <div className="npg-form-grid">
        <Field label="State / Union Territory"><select value={state} onChange={(event) => setState(event.target.value)}>{NOISE_STATES_AND_UTS.map((item) => <option key={item}>{item}</option>)}</select></Field>
        <Field label="Issuing State Government / authorised District Authority"><input value={authority} onChange={(event) => setAuthority(event.target.value)} maxLength={160} required/></Field>
        <Field label="Officially specified event dates (comma-separated YYYY-MM-DD; max 15)"><textarea value={eventDates} onChange={(event) => setEventDates(event.target.value)} rows={2} placeholder="2026-10-20, 2026-10-21" required/></Field>
        <Field label="Permitted start"><input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} required/></Field>
        <Field label="Permitted end (use 24:00 for midnight)"><input type="text" value={endTime} onChange={(event) => setEndTime(event.target.value)} placeholder="24:00" required/></Field>
        <Field label="Conditions (max 500 characters)"><textarea value={conditions} onChange={(event) => setConditions(event.target.value)} maxLength={500} rows={2}/></Field>
        <Field label="Official order URL"><input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://" required/></Field>
        <Field label="Effective from"><input type="date" value={effectiveFrom} onChange={(event) => setEffectiveFrom(event.target.value)} required/></Field>
        <Field label="Effective to (optional)"><input type="date" value={effectiveTo} onChange={(event) => setEffectiveTo(event.target.value)}/></Field>
        <Field label="Last checked"><input type="date" value={checkedAt} onChange={(event) => setCheckedAt(event.target.value)} required/></Field>
      </div>
      {error && <p className="npg-error" role="alert">{error}</p>}
      <button type="submit">Save State exemption source</button>
    </form>
  );
}

export default function NoisePermissionGuide() {
  const [workspace, setWorkspace] = useState(() => readNoiseWorkspace());
  const [panel, setPanel] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const [time, setTime] = useState('23:30');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [sourceCategory, setSourceCategory] = useState('loudspeaker-pa');
  const [details, setDetails] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedState, setSelectedState] = useState('Uttar Pradesh');
  const [selectedZone, setSelectedZone] = useState('residential');
  const [ruleExceptionType, setRuleExceptionType] = useState('none');
  const [error, setError] = useState('');
  const conflicts = useMemo(() => findPermissionSourceConflicts(workspace.permissions), [workspace.permissions]);
  const period = getNoisePeriod(time);
  const ambient = getAmbientNoiseStandard(selectedZone, period.period);
  const selectedExemption = (workspace.exemptions || []).find((item) => item.state === selectedState && item.eventDates.includes(date));
  const centralRuleCheck = evaluateNightLoudspeakerUse({ time, date, exceptionType: ruleExceptionType === 'none' ? '' : ruleExceptionType, stateExemption: selectedExemption });
  const selected = workspace.permissions.find((item) => item.id === selectedId) || null;
  const matching = workspace.permissions.filter((item) => item.sourceCategory === sourceCategory && (!jurisdiction || item.jurisdiction.toLocaleLowerCase() === jurisdiction.toLocaleLowerCase()));
  const check = selected ? checkPermissionWindow(selected, time) : null;

  const persist = (next, message) => {
    setWorkspace(next);
    const result = writeNoiseWorkspace(next);
    setError(result.ok ? '' : result.message);
    setNotice(message);
  };

  const saveExemption = (record) => {
    persist({ ...workspace, exemptions: [record, ...(workspace.exemptions || [])] }, 'State exemption source saved locally as pending independent review.');
    setPanel('');
  };

  const savePermission = (record) => {
    persist({ ...workspace, permissions: [record, ...workspace.permissions] }, 'Permission record saved locally as pending review.');
    setPanel('');
  };

  const saveObservation = (event) => {
    event.preventDefault();
    const result = createNoiseObservation({ date, time, jurisdiction, sourceCategory, details });
    if (!result.ok) { setError(result.error); return; }
    persist({ ...workspace, observations: [result.observation, ...workspace.observations] }, 'Non-identifying noise observation saved locally. Submit it through the responsible authority channel.');
    setDetails('');
  };

  const printChecklist = () => {
    const text = buildNeutralNoiseReportChecklist().map((item) => '[ ] ' + item).join('\n');
    const safe = text.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character]);
    const popup = window.open('', '_blank', 'noopener,noreferrer');
    if (!popup) { setError('The print window was blocked. Use the browser print command instead.'); return; }
    popup.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Noise report checklist</title><style>body{font:16px system-ui;max-width:760px;margin:3rem auto;padding:0 1rem;line-height:1.6}</style></head><body><h1>Noise report checklist</h1><pre>' + safe + '</pre><script>window.print()<\/script></body></html>');
    popup.document.close();
  };

  return (
    <main className="npg-page">
      <header className="npg-hero"><small>NSOC26 · Environmental compliance</small><h1>Noise-Pollution Permission Conditions and Time-Window Compliance Guide</h1><p>Distinguish general noise rules from event-specific permissions and prepare a neutral, source-linked observation.</p><div className="npg-warning"><AlertCircle size={18} aria-hidden="true"/><span>Central Noise Rules and ambient standards are summarised below. State festival exemptions and local permission conditions are not assumed; they must be linked to a current official order. This tool does not measure decibels.</span></div></header>

      <section className="npg-panel" aria-labelledby="npg-central-rules-title">
        <div className="npg-heading"><div><small>Central legal baseline · Rules 2000 / 2017 amendment</small><h2 id="npg-central-rules-title">National noise limits and time restrictions</h2></div><Info size={22} aria-hidden="true"/></div>
        <p className="npg-warning">{getNoisePermissionBoundaryNotice()}</p>
        <div className="npg-standard-tools">
          <Field label="Area / zone category"><select value={selectedZone} onChange={(event) => setSelectedZone(event.target.value)}>{NOISE_AMBIENT_STANDARDS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
          <div className="npg-standard-current"><small>Selected local time</small><strong>{time || '—'} · {period.label}</strong><span>{ambient ? ambient.limitDbA + ' dB(A) Leq ambient limit' : 'Select a valid time to show the applicable day / night limit.'}</span></div>
        </div>
        <div className="npg-standard-grid">{NOISE_AMBIENT_STANDARDS.map((item) => <article key={item.id}>
          <strong>{item.label}</strong><span>Day: {item.day} dB(A) Leq</span><span>Night: {item.night} dB(A) Leq</span>
        </article>)}</div>
        <div className="npg-rule-grid">
          <article><strong>Day / night periods</strong><p>Day: 06:00–22:00. Night: 22:00–06:00.</p></article>
          <article><strong>Loudspeaker / PA permission</strong><p>{NOISE_RULES_SUMMARY.loudspeakerPermission}</p></article>
          <article><strong>Night restriction</strong><p>{NOISE_RULES_SUMMARY.nightRestriction}</p></article>
          <article><strong>Festival exception</strong><p>{NOISE_RULES_SUMMARY.festivalException}</p></article>
          <article><strong>Silence zones</strong><p>{NOISE_RULES_SUMMARY.silenceZone}</p></article>
          <article><strong>Construction, horns and firecrackers</strong><p>{NOISE_RULES_SUMMARY.constructionRestriction} {NOISE_RULES_SUMMARY.hornRestriction} {NOISE_RULES_SUMMARY.firecrackerRestriction}</p></article>
          <article><strong>Complaint threshold</strong><p>{NOISE_RULES_SUMMARY.complaintThreshold}</p></article>
          <article><strong>Boundary limits</strong><p>{NOISE_RULES_SUMMARY.publicPlaceBoundary} {NOISE_RULES_SUMMARY.privatePlaceBoundary}</p></article>
        </div>
        <h3>Official central sources</h3>
        <div className="npg-source-grid">{NOISE_RULES_SOURCES.map((source) => {
          const freshness = getNoiseSourceFreshness(source);
          return <article key={source.id}><strong>{source.title}</strong><small>{source.sections}</small><p>{source.authority} · {freshness.label}</p><a href={source.url} target="_blank" rel="noreferrer">Open official source <ExternalLink size={12}/></a></article>;
        })}</div>
      </section>

      <section className="npg-panel" aria-labelledby="npg-authority-title">
        <div className="npg-heading"><div><small>State / UT jurisdiction</small><h2 id="npg-authority-title">Find the designated enforcement authority</h2></div><ShieldCheck size={22} aria-hidden="true"/></div>
        <Field label="State / Union Territory"><select value={selectedState} onChange={(event) => setSelectedState(event.target.value)}>{NOISE_STATES_AND_UTS.map((item) => <option key={item}>{item}</option>)}</select></Field>
        <p className="npg-authority-guidance">{getNoiseAuthorityGuidance(selectedState)}</p>
        <p className="npg-warning">{getNoiseAuthorityRoleNotice()}</p>
        <div className="npg-authority-links"><a href="https://cpcb.nic.in/openpdffile.php?id=UHVibGljYXRpb25GaWxlLzQ1NDNfMTcwOTAzODQ4OF9tZWRpYWhvdG8xMDU2MC5wZGY%3D" target="_blank" rel="noreferrer">CPCB State Pollution Board / PCC directory <ExternalLink size={12}/></a><a href="https://igod.gov.in/" target="_blank" rel="noreferrer">Find State Government / District Magistrate / Police office <ExternalLink size={12}/></a></div>
        <button type="button" onClick={() => setPanel('exemption')}>Add official State festival exemption</button>
        <p className="npg-muted">The State Government or its authorised District Authority must publish the applicable festival dates in advance. Do not treat a general holiday, festival or local custom as an exemption without the official order.</p>
      </section>

      <section className="npg-panel" aria-labelledby="npg-rules-title"><div className="npg-heading"><div><small>Official source workspace</small><h2 id="npg-rules-title">Published rules and permissions</h2></div><button type="button" onClick={() => setPanel('add')}>Add source record</button></div><div className="npg-filters"><Field label="Jurisdiction"><input value={jurisdiction} onChange={(event) => setJurisdiction(event.target.value)} placeholder="State / district / local body"/></Field><Field label="Source category"><select value={sourceCategory} onChange={(event) => setSourceCategory(event.target.value)}>{NOISE_SOURCE_CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field><Field label="Observed local time"><input type="time" value={time} onChange={(event) => setTime(event.target.value)}/></Field></div>{matching.length ? <div className="npg-record-list">{matching.map((record) => <button type="button" key={record.id} className={selectedId === record.id ? 'is-selected' : ''} onClick={() => setSelectedId(record.id)}><strong>{record.jurisdiction}</strong><span>{PERMISSION_TYPES.find((item) => item.value === record.permissionType)?.label}</span><small>{record.startTime || 'Time unknown'} – {record.endTime || 'Time unknown'}</small></button>)}</div> : <p className="npg-empty">No source record for this jurisdiction and source category. Do not infer a permitted time window.</p>}{selected && <div className="npg-window-result"><strong>{check.label}</strong><p>{check.detail}</p><p>Entered window: {selected.startTime || 'Unknown'} – {selected.endTime || 'Unknown'} (local time)</p><p>{selected.conditions || 'No additional conditions entered.'}</p><a href={selected.source.url} target="_blank" rel="noreferrer">{selected.source.authority} official source <ExternalLink size={13} aria-hidden="true"/></a></div>}{conflicts.length > 0 && <p className="npg-conflict" role="status"><AlertCircle size={16} aria-hidden="true"/> {conflicts.length} overlapping source record conflict(s) found. Check the effective dates and issuing authority before relying on either window.</p>}</section>

      {panel === 'add' && <section className="npg-panel"><PermissionForm onSave={savePermission} onCancel={() => setPanel('')}/></section>}
      {panel === 'exemption' && <section className="npg-panel"><StateExemptionForm onSave={saveExemption} onCancel={() => setPanel('')}/></section>}

      <section className="npg-panel" aria-labelledby="npg-live-check-title">
        <div className="npg-heading"><div><small>Rule-based time check</small><h2 id="npg-live-check-title">Check loudspeaker use at a date and time</h2></div><Clock3 size={22} aria-hidden="true"/></div>
        <div className="npg-form-grid">
          <Field label="Event date"><input type="date" value={date} onChange={(event) => setDate(event.target.value)}/></Field>
          <Field label="Local time (24-hour)"><input type="time" value={time} onChange={(event) => setTime(event.target.value)}/></Field>
          <Field label="Possible exception context"><select value={ruleExceptionType} onChange={(event) => setRuleExceptionType(event.target.value)}><option value="none">No exception claimed</option><option value="closed-premises">Communication within closed premises</option><option value="public-emergency">Public emergency</option></select></Field>
        </div>
        <div className="npg-live-result"><strong>{centralRuleCheck.label}</strong><p>{centralRuleCheck.detail}</p><p>Jurisdiction: {selectedState}. State exemption source: {selectedExemption ? selectedExemption.authority + ' · pending independent review' : 'No matching State order record saved.'}</p></div>
        <p className="npg-warning">This is an informational rule check, not a permit, legal finding or sound measurement. Daytime loudspeaker / PA use still requires written permission. Verify the current order and venue conditions with the designated authority.</p>
      </section>

      {(workspace.exemptions || []).length > 0 && <section className="npg-panel" aria-labelledby="npg-exemption-list-title">
        <div className="npg-heading"><div><small>Locally saved official-order records</small><h2 id="npg-exemption-list-title">State festival exemption records</h2></div></div>
        {(workspace.exemptions || []).map((record) => {
          const sourceState = getNoiseSourceFreshness(record.source);
          return <article className="npg-observation" key={record.id}>
            <strong>{record.state} · {record.eventDates.length} specified date(s)</strong>
            <p>{record.authority} · {record.startTime}–{record.endTime}</p>
            <p>{record.eventDates.join(', ')}</p>
            <p>{sourceState.label} · {record.reviewStatus}</p>
            <a href={record.source.url} target="_blank" rel="noreferrer">Open official order <ExternalLink size={12}/></a>
          </article>;
        })}
      </section>}

      <section className="npg-panel" aria-labelledby="npg-observation-title"><div className="npg-heading"><div><small>Non-identifying observation</small><h2 id="npg-observation-title">Record time and broad locality</h2></div><Clock3 size={22} aria-hidden="true"/></div><p className="npg-warning"><VolumeX size={17} aria-hidden="true"/>{getAudioPrivacyNotice()}</p><form className="npg-form" onSubmit={saveObservation}><div className="npg-form-grid"><Field label="Date"><input type="date" value={date} onChange={(event) => setDate(event.target.value)}/></Field><Field label="Local time"><input type="time" value={time} onChange={(event) => setTime(event.target.value)}/></Field><Field label="Broad locality / jurisdiction"><input value={jurisdiction} onChange={(event) => setJurisdiction(event.target.value)} maxLength={120} required placeholder="Ward / public locality"/></Field><Field label="Observed source category"><select value={sourceCategory} onChange={(event) => setSourceCategory(event.target.value)}>{NOISE_SOURCE_CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field></div><Field label="Factual details (max 300 characters)"><textarea value={details} onChange={(event) => setDetails(event.target.value)} maxLength={300} rows={2} placeholder="Describe the source and impact without naming people."/></Field><button type="submit">Save private observation</button></form></section>

      <section className="npg-panel"><div className="npg-heading"><div><small>Neutral report preparation</small><h2>Official report checklist</h2></div><FileText size={22} aria-hidden="true"/></div><ol className="npg-steps">{buildNeutralNoiseReportChecklist().map((item) => <li key={item}>{item}</li>)}</ol><button type="button" className="npg-secondary" onClick={printChecklist}>Print report checklist</button></section>

      {workspace.observations.length > 0 && <section className="npg-panel"><h2>Private observations</h2>{workspace.observations.map((item) => <article className="npg-observation" key={item.id}><strong>{item.date.slice(0, 10)} · {item.time}</strong><p>{item.jurisdiction} · {item.sourceCategory}</p><p>{item.details || 'No additional details'}</p></article>)}</section>}
      {error && <p className="npg-error" role="alert">{error}</p>}{notice && <p className="npg-success" role="status">{notice}</p>}{workspace.error && <p className="npg-error" role="alert">{workspace.error}</p>}
      <footer className="npg-footer"><ShieldCheck size={18} aria-hidden="true"/><p>Permission records are community-entered source notes pending review. Confirm effective dates, exemptions and conditions with the issuing authority. No audio is recorded or uploaded.</p></footer>
    </main>
  );
}
