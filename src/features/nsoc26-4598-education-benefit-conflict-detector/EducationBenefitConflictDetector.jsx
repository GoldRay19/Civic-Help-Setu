import { useMemo, useRef, useState } from 'react';
import { AlertCircle, BookOpenCheck, ClipboardList, Download, FilePlus2, FileUp, History, ShieldCheck, Scale, ExternalLink } from 'lucide-react';
import {
  buildAuthorityQuestions,
  CATALOGUE_VERSION,
  CLAUSE_CATALOGUE,
  COMPARISON_DIMENSIONS,
  classifyComparison,
  createCorrectionEvent,
  createRuleRecord,
  DECISION_LABELS,
  exportCatalogue,
  getConfidenceLabel,
  getNoFraudNotice,
  getReviewNotice,
  getSilenceNotice,
  getSourceFreshness,
  getTypeLabel,
  importCatalogue,
  makeComparisonRecord,
  OFFICIAL_DISCOVERY_SOURCES,
  readWorkspace,
  RULE_CONFIDENCE,
  RULE_TYPES,
  summarizeCatalogue,
  validatePrivacySafeNote,
  writeWorkspace,
} from './educationBenefitConflictService';
import './EducationBenefitConflictDetector.css';

function Field({ label, hint, children }) {
  return <label className="ebcd-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

function StatusPill({ status }) {
  return <span className={'ebcd-status ebcd-status--' + status}>{DECISION_LABELS[status] || status.replace(/-/g, ' ')}</span>;
}

const emptyRule = {
  title: '',
  schemeA: '',
  schemeB: '',
  type: 'unclear',
  scope: 'same-academic-year',
  clauseText: '',
  interpretation: '',
  sourceTitle: '',
  sourceUrl: '',
  jurisdiction: 'India',
  effectiveFrom: '',
  effectiveTo: '',
  pageOrClause: '',
  verifiedBy: '',
  verifiedAt: '',
  confidence: 'draft',
  notes: '',
};

export default function EducationBenefitConflictDetector() {
  const [workspace, setWorkspace] = useState(() => readWorkspace());
  const [activeTab, setActiveTab] = useState('compare');
  const [ruleDraft, setRuleDraft] = useState(emptyRule);
  const [schemeA, setSchemeA] = useState('');
  const [schemeB, setSchemeB] = useState('');
  const [dimensions, setDimensions] = useState(['same-student', 'same-academic-year']);
  const [comparison, setComparison] = useState(null);
  const [formErrors, setFormErrors] = useState([]);
  const [message, setMessage] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [correctionActor, setCorrectionActor] = useState('');
  const [selectedRuleId, setSelectedRuleId] = useState('');
  const fileInput = useRef(null);
  const catalogue = useMemo(() => [...CLAUSE_CATALOGUE, ...workspace.rules], [workspace.rules]);
  const stats = summarizeCatalogue(catalogue);
  const selectedRule = catalogue.find((rule) => rule.id === selectedRuleId);

  const persist = (next, successMessage) => {
    setWorkspace(next);
    const result = writeWorkspace(next);
    setMessage(result.ok ? successMessage : result.message);
  };

  const updateRule = (key, value) => setRuleDraft((current) => ({ ...current, [key]: value }));

  const toggleDimension = (id) => setDimensions((current) => current.includes(id)
    ? current.filter((item) => item !== id)
    : [...current, id]);

  const runComparison = (event) => {
    event.preventDefault();
    const result = classifyComparison(catalogue, { schemeA, schemeB, dimensions });
    if (!result.ok) {
      setFormErrors(result.errors);
      setComparison(null);
      return;
    }
    setFormErrors([]);
    setComparison(result);
    const record = makeComparisonRecord({ schemeA, schemeB, dimensions }, result);
    persist({ ...workspace, comparisons: [record, ...workspace.comparisons].slice(0, 50) }, 'Comparison completed. It is a source-review aid, not an eligibility decision.');
  };

  const saveRule = (event) => {
    event.preventDefault();
    const privacy = validatePrivacySafeNote(ruleDraft.notes);
    if (!privacy.ok) {
      setFormErrors([privacy.message]);
      return;
    }
    const result = createRuleRecord(ruleDraft);
    if (!result.ok) {
      setFormErrors(result.errors);
      return;
    }
    persist({ ...workspace, rules: [result.record, ...workspace.rules] }, 'Rule added to your local catalogue. It contributes only after human review.');
    setSelectedRuleId(result.record.id);
    setRuleDraft(emptyRule);
    setFormErrors([]);
  };

  const saveCorrection = (event) => {
    event.preventDefault();
    const result = createCorrectionEvent(selectedRule, {
      reason: correctionReason,
      actor: correctionActor,
      event: 'correction-requested',
    });
    if (!result.ok) {
      setFormErrors(result.errors);
      return;
    }
    const applied = { ...selectedRule, confidence: 'draft', lineage: [...(selectedRule.lineage || []), result.event] };
    const nextRules = workspace.rules.map((rule) => rule.id === selectedRule.id ? applied : rule);
    persist({ ...workspace, rules: nextRules, corrections: [result.event, ...workspace.corrections] }, 'Correction recorded. The rule has been returned to draft status pending re-review.');
    setCorrectionReason('');
    setFormErrors([]);
  };

  const download = () => {
    const content = exportCatalogue(workspace.rules);
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'education-benefit-rule-catalogue.json';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const importFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const result = importCatalogue(await file.text());
      if (!result.ok) {
        setFormErrors(result.errors);
        return;
      }
      persist({ ...workspace, rules: [...result.records, ...workspace.rules] }, 'Catalogue imported. Review each source and version before using it.');
      setFormErrors([]);
    } catch {
      setFormErrors(['The selected file could not be read.']);
    } finally {
      event.target.value = '';
    }
  };

  const navItems = [
    { id: 'compare', label: 'Compare schemes', icon: Scale },
    { id: 'catalogue', label: 'Rule catalogue', icon: BookOpenCheck },
    { id: 'add', label: 'Add / review clause', icon: FilePlus2 },
    { id: 'history', label: 'Corrections & history', icon: History },
  ];

  return (
    <main className="ebcd-page">
      <header className="ebcd-hero">
        <div className="ebcd-kicker"><Scale size={16}/> NSOC26 · Education benefit policy transparency</div>
        <h1>Student Public Education Benefit Eligibility Rule Conflict Detector</h1>
        <p>Compare the exact published clauses for two education benefits. See what the catalogue says, what it does not say, which source needs review and what to ask the scheme authority before making a decision.</p>
        <div className="ebcd-safety"><ShieldCheck size={20}/><p>{getNoFraudNotice()}</p></div>
      </header>

      <section className="ebcd-stats" aria-label="Catalogue status">
        <article><strong>{stats.total}</strong><span>Catalogue records</span></article>
        <article><strong>{stats.currentReviewed}</strong><span>Reviewed and current</span></article>
        <article><strong>{stats.draftOrUnverified}</strong><span>Needs verification</span></article>
        <article><strong>{stats.superseded}</strong><span>Superseded</span></article>
      </section>

      <div className="ebcd-notices">
        <p><AlertCircle size={16}/>{getSilenceNotice()}</p>
        <p><ShieldCheck size={16}/>{getReviewNotice()}</p>
      </div>

      <nav className="ebcd-tabs" aria-label="Detector sections">
        {navItems.map(({ id, label, icon: Icon }) => <button key={id} type="button" className={activeTab === id ? 'is-active' : ''} onClick={() => { setActiveTab(id); setFormErrors([]); }}>
          <Icon size={16}/>{label}
        </button>)}
      </nav>

      {message && <p className="ebcd-message" role="status">{message}</p>}
      {formErrors.length > 0 && <ul className="ebcd-errors" role="alert">{formErrors.map((error) => <li key={error}>{error}</li>)}</ul>}

      {activeTab === 'compare' && <section className="ebcd-panel">
        <div className="ebcd-heading"><div><small>Comparison workspace</small><h2>Compare two public education benefits</h2></div><ClipboardList size={22}/></div>
        <form onSubmit={runComparison} className="ebcd-form">
          <div className="ebcd-grid">
            <Field label="First exact scheme name" hint="Use the title shown in the official guideline or sanction notice."><input value={schemeA} onChange={(event) => setSchemeA(event.target.value)} maxLength={180} required placeholder="e.g. Exact name of Scheme A"/></Field>
            <Field label="Second exact scheme name" hint="Avoid broad labels such as central scholarship or State benefit."><input value={schemeB} onChange={(event) => setSchemeB(event.target.value)} maxLength={180} required placeholder="e.g. Exact name of Scheme B"/></Field>
          </div>
          <fieldset className="ebcd-dimensions"><legend>What aspects should the comparison consider?</legend>
            {COMPARISON_DIMENSIONS.map((item) => <label key={item.id}><input type="checkbox" checked={dimensions.includes(item.id)} onChange={() => toggleDimension(item.id)}/><span><strong>{item.label}</strong><small>{item.description}</small></span></label>)}
          </fieldset>
          <button type="submit" className="ebcd-primary">Run clause comparison</button>
        </form>

        {comparison && <section className="ebcd-result" aria-live="polite">
          <div className="ebcd-result-heading"><div><small>Catalogue assessment · {comparison.checkedAt.slice(0, 10)}</small><h3>{comparison.schemeA} <span>↔</span> {comparison.schemeB}</h3></div><StatusPill status={comparison.status}/></div>
          <p>{comparison.explanation}</p>
          <h4>Matched source clauses ({comparison.currentRules.length} current, {comparison.pendingRules.length} pending review)</h4>
          {comparison.rules.length === 0 && <p className="ebcd-empty">No exact pair rule exists in this catalogue. This is not evidence that the combination is permitted or prohibited.</p>}
          {comparison.rules.map((rule) => <article className="ebcd-clause" key={rule.id}>
            <div><strong>{rule.title}</strong><StatusPill status={rule.type === 'combination-prohibited' || rule.type === 'non-stacking' ? 'conflict' : rule.type === 'combination-permitted' ? 'compatible' : rule.type}/></div>
            <p>{rule.clauseText}</p>
            <small>{rule.sourceTitle} · {rule.pageOrClause} · {getConfidenceLabel(rule.confidence)} · {getSourceFreshness(rule).label}</small>
            {rule.sourceUrl && <a href={rule.sourceUrl} target="_blank" rel="noreferrer">Open source <ExternalLink size={13}/></a>}
          </article>)}
          <h4>Questions to ask the scheme authority</h4>
          <ol>{buildAuthorityQuestions(comparison).map((question) => <li key={question}>{question}</li>)}</ol>
          <ul className="ebcd-limitations">{comparison.limitations.map((item) => <li key={item}>{item}</li>)}</ul>
        </section>}
      </section>}

      {activeTab === 'catalogue' && <section className="ebcd-panel">
        <div className="ebcd-heading"><div><small>Version {CATALOGUE_VERSION}</small><h2>Versioned clause catalogue</h2></div><BookOpenCheck size={22}/></div>
        <p className="ebcd-muted">The bundled examples are deliberately unverified workflow placeholders. Add exact clause text and official source details before marking a record reviewed.</p>
        <div className="ebcd-actions"><button type="button" onClick={download}><Download size={15}/> Export my catalogue</button><button type="button" onClick={() => fileInput.current?.click()}><FileUp size={15}/> Import catalogue</button><input ref={fileInput} type="file" accept="application/json,.json" onChange={importFile} hidden/></div>
        <div className="ebcd-rule-list">{catalogue.map((rule) => <article key={rule.id}>
          <div><strong>{rule.title}</strong><StatusPill status={rule.type === 'combination-prohibited' || rule.type === 'non-stacking' ? 'conflict' : rule.type === 'combination-permitted' ? 'compatible' : rule.type}/></div>
          <p>{rule.schemeA} ↔ {rule.schemeB}</p>
          <small>{getConfidenceLabel(rule.confidence)} · {getSourceFreshness(rule).label} · {rule.jurisdiction}</small>
          <button type="button" className="ebcd-text-button" onClick={() => { setSelectedRuleId(rule.id); setActiveTab('history'); }}>Review record and history</button>
        </article>)}</div>
      </section>}

      {activeTab === 'add' && <section className="ebcd-panel">
        <div className="ebcd-heading"><div><small>Human-validated source entry</small><h2>Add a rule from an official guideline</h2></div><FilePlus2 size={22}/></div>
        <p className="ebcd-muted">Copy the clause exactly, record the page / paragraph, and keep the source URL. A draft does not affect comparison results. Do not paste student names or identity details.</p>
        <form className="ebcd-form" onSubmit={saveRule}>
          <div className="ebcd-grid">
            <Field label="Rule title"><input value={ruleDraft.title} onChange={(event) => updateRule('title', event.target.value)} maxLength={180} required/></Field>
            <Field label="Jurisdiction"><input value={ruleDraft.jurisdiction} onChange={(event) => updateRule('jurisdiction', event.target.value)} maxLength={120} required/></Field>
            <Field label="First exact scheme name"><input value={ruleDraft.schemeA} onChange={(event) => updateRule('schemeA', event.target.value)} maxLength={180} required/></Field>
            <Field label="Second exact scheme name"><input value={ruleDraft.schemeB} onChange={(event) => updateRule('schemeB', event.target.value)} maxLength={180} required/></Field>
            <Field label="Clause classification"><select value={ruleDraft.type} onChange={(event) => updateRule('type', event.target.value)}>{RULE_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field>
            <Field label="Review state"><select value={ruleDraft.confidence} onChange={(event) => updateRule('confidence', event.target.value)}>{RULE_CONFIDENCE.filter((item) => item.value !== 'superseded').map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field>
            <Field label="Effective from"><input type="date" value={ruleDraft.effectiveFrom} onChange={(event) => updateRule('effectiveFrom', event.target.value)}/></Field>
            <Field label="Effective to"><input type="date" value={ruleDraft.effectiveTo} onChange={(event) => updateRule('effectiveTo', event.target.value)}/></Field>
            <Field label="Official source title"><input value={ruleDraft.sourceTitle} onChange={(event) => updateRule('sourceTitle', event.target.value)} maxLength={220} required/></Field>
            <Field label="Official source URL"><input type="url" value={ruleDraft.sourceUrl} onChange={(event) => updateRule('sourceUrl', event.target.value)} placeholder="https://" /></Field>
            <Field label="Page / paragraph / clause reference"><input value={ruleDraft.pageOrClause} onChange={(event) => updateRule('pageOrClause', event.target.value)} maxLength={100} required/></Field>
            <Field label="Human reviewer role / team"><input value={ruleDraft.verifiedBy} onChange={(event) => updateRule('verifiedBy', event.target.value)} maxLength={100}/></Field>
            <Field label="Last verified date"><input type="date" value={ruleDraft.verifiedAt} onChange={(event) => updateRule('verifiedAt', event.target.value)}/></Field>
          </div>
          <Field label="Exact official clause text"><textarea rows={5} value={ruleDraft.clauseText} onChange={(event) => updateRule('clauseText', event.target.value)} maxLength={4000} required/></Field>
          <Field label="Human interpretation (explain scope, do not overgeneralise)"><textarea rows={3} value={ruleDraft.interpretation} onChange={(event) => updateRule('interpretation', event.target.value)} maxLength={2000}/></Field>
          <Field label="Reviewer notes (non-identifying)"><textarea rows={2} value={ruleDraft.notes} onChange={(event) => updateRule('notes', event.target.value)} maxLength={1000}/></Field>
          <button type="submit" className="ebcd-primary">Save clause record</button>
        </form>
      </section>}

      {activeTab === 'history' && <section className="ebcd-panel">
        <div className="ebcd-heading"><div><small>Policy corrections and audit trail</small><h2>Review changes and source history</h2></div><History size={22}/></div>
        <Field label="Choose a rule"><select value={selectedRuleId} onChange={(event) => setSelectedRuleId(event.target.value)}><option value="">Select a catalogue record</option>{catalogue.map((rule) => <option key={rule.id} value={rule.id}>{rule.title}</option>)}</select></Field>
        {selectedRule && <div className="ebcd-review-card">
          <h3>{selectedRule.title}</h3>
          <p>{selectedRule.schemeA} ↔ {selectedRule.schemeB}</p>
          <StatusPill status={selectedRule.type}/>
          <p>{selectedRule.clauseText}</p>
          <small>{selectedRule.sourceTitle} · {selectedRule.pageOrClause}</small>
          <h4>Lineage</h4>
          <ol>{(selectedRule.lineage || []).map((event, index) => <li key={event.id || index}>{event.event} · {event.at} · {event.actor || 'reviewer'} {event.reason && '— ' + event.reason}</li>)}</ol>
          <form className="ebcd-form" onSubmit={saveCorrection}>
            <Field label="Correction reason"><textarea value={correctionReason} onChange={(event) => setCorrectionReason(event.target.value)} maxLength={1000} required rows={2}/></Field>
            <Field label="Reviewer role / team"><input value={correctionActor} onChange={(event) => setCorrectionActor(event.target.value)} maxLength={100} required/></Field>
            <button type="submit">Record correction and return to draft</button>
          </form>
        </div>}
        <h3>Correction log ({workspace.corrections.length})</h3>
        <ol className="ebcd-history">{workspace.corrections.map((event) => <li key={event.id}>{event.at} · {event.reason} · {event.actor}</li>)}</ol>
      </section>}

      <section className="ebcd-panel ebcd-sources">
        <div className="ebcd-heading"><div><small>Official discovery starting points</small><h2>Find the current scheme guideline</h2></div><BookOpenCheck size={22}/></div>
        <div className="ebcd-source-grid">{OFFICIAL_DISCOVERY_SOURCES.map((source) => <article key={source.id}>
          <strong>{source.title}</strong><small>{source.authority} · {source.jurisdiction}</small><p>{source.purpose}</p>
          <a href={source.url} target="_blank" rel="noreferrer">Open official source <ExternalLink size={13}/></a>
        </article>)}</div>
      </section>

      <footer className="ebcd-footer"><ShieldCheck size={18}/><p>Workspace data is saved locally in this browser. It is not sent to a scheme authority. Do not enter personal student details. Always verify the current official guideline and seek written clarification before accepting, declining, reporting or repaying any benefit.</p></footer>
    </main>
  );
}
