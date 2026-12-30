import { useMemo, useState } from 'react';
import { URBAN_ANIMAL_BIRTH_CONTROL_CONTRACT_TRANSPARENCY_SCENARIOS, buildDomainActionPlan, searchDomainScenarios } from './domain-scenarios.js';

export default function AnimalContractScenarioPanel() {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(URBAN_ANIMAL_BIRTH_CONTROL_CONTRACT_TRANSPARENCY_SCENARIOS[0]?.id || '');
  const [jurisdiction, setJurisdiction] = useState('');
  const matches = useMemo(() => searchDomainScenarios(query), [query]);
  const selected = matches.find((item) => item.id === selectedId) || matches[0] || null;
  const plan = useMemo(() => buildDomainActionPlan(selected, { jurisdiction }), [selected, jurisdiction]);
  return (
    <section className="civic-learn__panel" aria-labelledby="AnimalContractScenarioPanel-title">
      <span className="civic-learn__kicker">06 · Expanded topic navigator</span>
      <h2 id="AnimalContractScenarioPanel-title">Animal birth control contract scenario navigator</h2>
      <p className="civic-learn__muted">Search the expanded public-information scenarios. Each result is a preparation prompt, not an official finding or a substitute for local authority confirmation.</p>
      <div className="civic-learn__form">
        <label>Search topics<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a topic, evidence type or safe next step" /></label>
        <label>Jurisdiction to confirm<input value={jurisdiction} onChange={(event) => setJurisdiction(event.target.value)} placeholder="State / UT / district / local authority" /></label>
        <label className="civic-learn__wide">Scenario<select value={selected?.id || ''} onChange={(event) => setSelectedId(event.target.value)}>{matches.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
      </div>
      {!selected ? <div className="civic-learn__empty" role="status">No matching scenarios. Try a broader search term.</div> : (
        <div className="civic-learn__scenario-grid">
          <article><h3>{selected.title}</h3><p><strong>Signal:</strong> {selected.signal}</p><p><strong>Verify:</strong> {selected.verify}</p><p><strong>Suggested route:</strong> {selected.route}</p></article>
          <article><h3>Evidence and boundaries</h3><p>{selected.evidence}</p><p>{selected.boundary}</p><p><strong>Follow-up:</strong> {selected.followUp}</p></article>
        </div>
      )}
      {selected && <div className="civic-learn__brief"><h3>Action plan</h3><ol>{plan.map((step) => <li key={step}>{step}</li>)}</ol></div>}
      <p className="civic-learn__feedback" role="status">{matches.length} of URBAN_ANIMAL_BIRTH_CONTROL_CONTRACT_TRANSPARENCY_SCENARIOS.length topics match the current search.</p>
    </section>
  );
}
