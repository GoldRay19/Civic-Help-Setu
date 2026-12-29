import { useEffect, useState } from 'react';
import { checklistItems, jurisdictions, stages } from './catalog.js';
import { checklistExport, chooseJurisdiction, createWorkspace, enquiryText, filterSources, guidanceState,
  moveStep, safeNote, safeOfficialUrl, sourceHealth, updateFollowup } from './workspace.js';
import './workspace.css';

const loadCatalog = () => import('./sourceCatalog.js');
const categories = {
  inspection_guidance: 'Inspection guidance', inspection_update: 'Inspection update',
  grievance_channel: 'Grievance channel', corrective_notice: 'Notice / corrective action update',
};
const healthLabels = {
  reviewed: 'Reference reviewed', stale: 'Stale reference', missing: 'Missing information',
  conflicting: 'Conflicting information', unavailable: 'Source unavailable',
};
const followupLabels = {
  preparing: 'Preparing enquiry', sent_externally: 'Contacted externally',
  response_recorded: 'Response recorded by you', followup_needed: 'Follow-up needed',
};

export default function MarketSanitationWorkspace({ loadSources = loadCatalog }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState(createWorkspace);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [noteError, setNoteError] = useState(false);
  const [dateInput, setDateInput] = useState('');
  const data = result?.attempt === attempt ? result.data : null;
  const error = result?.attempt === attempt && result.error;
  useEffect(() => {
    let active = true;
    Promise.resolve().then(loadSources).then((module) => {
      if (!Array.isArray(module.sources)) throw new Error('Invalid source catalog');
      if (active) setResult({ attempt, data: module.sources, error: false });
    }).catch(() => { if (active) setResult({ attempt, data: null, error: true }); });
    return () => { active = false; };
  }, [loadSources, attempt]);

  const jurisdiction = jurisdictions.find((j) => j.id === state.jurisdiction);
  const guidance = guidanceState(state.jurisdiction);
  const visible = data ? filterSources(data, state.jurisdiction, query, category) : [];
  const escalation = data?.find((s) => s.id === jurisdiction?.escalationSourceId && sourceHealth(s, data) === 'reviewed');
  const selected = (id) => setState((old) => ({ ...old, selected: old.selected.includes(id)
    ? old.selected.filter((value) => value !== id) : [...old.selected, id] }));
  const toggleCheck = (id) => setState((old) => ({ ...old, checked: old.checked.includes(id)
    ? old.checked.filter((value) => value !== id) : [...old.checked, id] }));
  const go = (step) => setState((old) => moveStep(old, step));
  const changeFollowup = (next) => setState((old) => updateFollowup(old, next, dateInput));
  const exportChecklist = () => {
    const blob = new Blob([JSON.stringify(checklistExport(state, data ?? []), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'market-sanitation-checklist.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const renderSources = (noticeOnly = false) => {
    if (error) return <p role="alert">Source catalog could not be loaded. <button onClick={() => setAttempt(attempt + 1)}>Retry</button></p>;
    if (!data) return <p role="status">Loading source catalog…</p>;
    const list = noticeOnly ? visible.filter((s) => s.category === 'corrective_notice' || s.category === 'inspection_update') : visible;
    return <>
      <p>References were reviewed from indexed official pages. Live availability is unconfirmed.</p>
      <p role="status">{list.length} matching references</p>
      {!list.length && <p>No matching published references are indexed. Ask the authority for the relevant records.</p>}
      <ul className="market-source-list">{list.map((source) => {
        const health = sourceHealth(source, data);
        return <li key={source.id}>
          <strong>{source.title}</strong> · {categories[source.category] ?? 'Other reference'}
          <p>{source.scope} · {source.jurisdiction} · Guidance version {source.version}</p>
          <p>{source.summary}</p>
          <p>Published {source.publishedOn ?? 'unknown'} · Effective {source.effectiveOn ?? 'unknown'} · Reference reviewed {source.verifiedOn ?? 'unknown'}</p>
          <p>{healthLabels[health]}</p>
          {safeOfficialUrl(source.url) && health !== 'missing' && health !== 'unavailable'
            ? <a href={source.url} target="_blank" rel="noreferrer">Open official source: {source.title}</a>
            : <p>Official source link unavailable for use.</p>}
          <label><input type="checkbox" checked={state.selected.includes(source.id)} onChange={() => selected(source.id)} /> Add to private source list</label>
        </li>;
      })}</ul>
    </>;
  };
  return <main className="market-sanitation">
    <h1>Municipal Market Sanitation Transparency Portal</h1>
    <p>Explore published inspection information and prepare a private enquiry. This workspace does not inspect markets, determine violations or submit complaints.</p>
    <nav aria-label="Workspace steps"><ol className="market-steps">{stages.map((stage, index) =>
      <li key={stage.id}><button type="button" aria-current={state.step === index ? 'step' : undefined}
        disabled={index > 0 && !jurisdiction} onClick={() => go(index)}>{index + 1}. {stage.title}</button></li>)}</ol></nav>
    <section aria-labelledby="step-heading" className="market-step-content">
      <h2 id="step-heading">{stages[state.step].title}</h2>
      <p>Responsible authority: {stages[state.step].authority}</p>
      <p>Document category: {stages[state.step].documents}</p>
      {stages[state.step].dependsOn.length > 0 && <p>Preparation depends on {stages[state.step].dependsOn.map((id) => stages.find((stage) => stage.id === id)?.title).join(', ')}.</p>}
      {state.step === 0 && <>
        <label>Municipal jurisdiction <select value={state.jurisdiction} onChange={(e) => {
          setState((old) => chooseJurisdiction(old, e.target.value)); setQuery(''); setCategory(''); setNoteError(false); setDateInput('');
        }}><option value="">Choose a jurisdiction</option>{jurisdictions.map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}</select></label>
        {jurisdiction && <>
          <p>{guidance.status === 'reviewed' ? guidance.current.guidance + ' Workspace guidance version ' + guidance.current.version + '.' : 'Guidance is missing or conflicting. Check the authority directly.'}</p>
          <details><summary>Guidance history</summary><ul>{guidance.entries.map((entry, index) =>
            <li key={index}>Version {entry.version} · Effective {entry.effectiveOn ?? 'unknown'} · {entry.guidance}</li>)}</ul></details>
        </>}
      </>}
      {(state.step === 1 || state.step === 2) && <>
        <div className="market-filters">
          <label>Search references <input value={query} onChange={(e) => setQuery(e.target.value)} /></label>
          <label>Document category <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>{Object.entries(categories).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select></label>
        </div>
        {state.step === 2 && <p>A notice or update describes the issuing authority's record. A response depends on the authority and may not be published.</p>}
        {renderSources(state.step === 2)}
        {state.step === 2 && <fieldset>
          <legend>Private observations and notes</legend>
          <p>These stay in this session and are excluded from exports. Avoid names, credentials and identity numbers.</p>
          <label>Observation category <select value={state.observation} onChange={(e) => setState({ ...state, observation: e.target.value })}>
            <option value="">None</option><option value="cleanliness">Cleanliness question</option>
            <option value="drainage">Drainage question</option><option value="water">Water access question</option>
            <option value="notice">Notice availability question</option>
          </select></label>
          <label>Private note <textarea maxLength={300} value={state.note} aria-describedby="note-help" onChange={(e) => {
            const value = e.target.value;
            if (!safeNote(value)) { setNoteError(true); return; }
            setNoteError(false); setState({ ...state, note: value });
          }} /></label>
          <p id="note-help">Use brief factual questions. Do not include passwords, OTPs, identity or financial details.</p>
          {noteError && <p role="alert">Remove sensitive information before adding this note.</p>}
        </fieldset>}
      </>}
      {state.step === 3 && <>
        <p>Review this draft before copying it to the authority's published channel. Nothing is sent here.</p>
        <label>Enquiry draft <textarea readOnly rows={9} value={enquiryText(state, data ?? [])} /></label>
        {escalation ? <p><a href={escalation.url} target="_blank" rel="noreferrer">Published grievance information</a></p>
          : <p>No current reviewed escalation route is indexed for this jurisdiction. Check the authority's official website.</p>}
        <fieldset><legend>Preparation checklist</legend>{checklistItems.map((item) =>
          <label key={item.id}><input type="checkbox" checked={state.checked.includes(item.id)} onChange={() => toggleCheck(item.id)} /> {item.label}</label>)}</fieldset>
      </>}
      {state.step === 4 && <>
        <p>Status is self-reported. Record a response only after receiving it from the authority.</p>
        <p role="status">{followupLabels[state.followup]}</p>
        {state.followup === 'preparing' && <button onClick={() => changeFollowup('sent_externally')}>Mark contacted externally</button>}
        {state.followup !== 'preparing' && <>
          <label>Response date <input type="date" max={new Date().toISOString().slice(0, 10)} value={dateInput} onChange={(e) => setDateInput(e.target.value)} /></label>
          <button disabled={!dateInput || state.followup === 'response_recorded'} onClick={() => changeFollowup('response_recorded')}>Record response received</button>
          {['sent_externally', 'response_recorded'].includes(state.followup) && <button onClick={() => changeFollowup('followup_needed')}>Mark follow-up needed</button>}
          {state.followup === 'followup_needed' && <button onClick={() => changeFollowup('sent_externally')}>Mark contacted again</button>}
        </>}
        <h3>Self-reported follow-up history</h3>
        <ol>{state.history.map((entry, index) => <li key={index}>{entry.date} · {followupLabels[entry.status]}</li>)}</ol>
      </>}
    </section>
    {jurisdiction && <section aria-labelledby="export-heading" className="market-actions">
      <h2 id="export-heading">Checklist and navigation</h2>
      <button onClick={() => go(state.step - 1)} disabled={state.step === 0}>Previous</button>
      <button onClick={() => go(state.step + 1)} disabled={state.step === 4}>Next</button>
      <button onClick={exportChecklist}>Export checklist</button>
      <button onClick={() => window.print()}>Print checklist</button>
    </section>}
    {jurisdiction && <section className="market-print" aria-hidden="true">
      <h2>Market sanitation checklist — {jurisdiction.name}</h2>
      <ul>{checklistExport(state, data ?? []).checklist.map((item) => <li key={item.label}>{item.checked ? '[x]' : '[ ]'} {item.label}</li>)}</ul>
      <ul>{checklistExport(state, data ?? []).sources.map((s) => <li key={s.url}>{s.title} — {s.url} ({s.state})</li>)}</ul>
      <p>Private preparation checklist. Progress is self-reported.</p>
    </section>}
  </main>;
}
