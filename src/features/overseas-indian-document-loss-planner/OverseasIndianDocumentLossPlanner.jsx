import { useMemo, useState } from 'react';
import { AlertTriangle, ClipboardCopy, ExternalLink, FileSearch, Globe2, ShieldCheck } from 'lucide-react';
import {
  buildAuthorityInquiryDraft,
  buildDocumentLossJourney,
  DOCUMENT_COUNTRIES,
  getDocumentCountry,
  getDocumentErrorStates,
  getDocumentEvidenceChecklist,
  getDocumentPrivacyNotice,
  getDocumentScopeNotice,
  getDocumentSourceFreshness,
  getDocumentSources,
  getDocumentUrgencyNotice,
  getJurisdictionState,
  LOSS_SITUATIONS,
  LOST_DOCUMENT_TYPES,
} from './overseasDocumentLossService';
import './OverseasIndianDocumentLossPlanner.css';

function Field({ label, children }) {
  return <label className="oidlp-field"><span>{label}</span>{children}</label>;
}

export default function OverseasIndianDocumentLossPlanner() {
  const [countryId, setCountryId] = useState('uk');
  const [documentType, setDocumentType] = useState('indian-passport');
  const [situation, setSituation] = useState('lost');
  const [journey, setJourney] = useState(null);
  const [question, setQuestion] = useState('');
  const [draft, setDraft] = useState('');
  const [feedback, setFeedback] = useState('');
  const [showEvidence, setShowEvidence] = useState(false);
  const [showStates, setShowStates] = useState(false);

  const sources = useMemo(() => getDocumentSources(countryId, documentType), [countryId, documentType]);
  const jurisdiction = getJurisdictionState(countryId, documentType);
  const country = getDocumentCountry(countryId);

  const generateJourney = (event) => {
    event.preventDefault();
    const result = buildDocumentLossJourney({ countryId, documentType, situation });
    if (!result.ok) {
      setFeedback(result.errors.join(' '));
      setJourney(null);
      return;
    }
    setJourney(result.journey);
    setFeedback('Action checklist prepared. No police report or replacement application has been submitted.');
  };

  const prepareDraft = () => {
    const result = buildAuthorityInquiryDraft({ countryId, documentType, question });
    if (!result.ok) {
      setFeedback(result.errors.join(' '));
      setDraft('');
      return;
    }
    setDraft(result.draft);
    setFeedback('Inquiry wording prepared only. It has not been sent to any authority.');
  };

  const copyDraft = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      setFeedback('Inquiry draft copied. It has not been sent.');
    } catch {
      setFeedback('Copy is unavailable. Select and copy the draft manually.');
    }
  };

  return (
    <main className="oidlp-page">
      <header className="oidlp-hero">
        <div className="oidlp-kicker"><Globe2 size={16}/> NSOC26 · Overseas Indian document support</div>
        <h1>Overseas Indian Document Loss and Replacement Action Planner</h1>
        <p>Plan the first steps after losing an Indian passport, foreign visa, residence permit, OCI card or local identity document abroad. Identify the Indian Mission and destination authority, check the correct replacement route and prepare questions without exposing private document details.</p>
        <div className="oidlp-notice"><ShieldCheck size={18}/><p>{getDocumentPrivacyNotice()}</p></div>
        <div className="oidlp-scope"><AlertTriangle size={17}/><p>{getDocumentScopeNotice()}</p></div>
      </header>

      <section className="oidlp-panel">
        <div className="oidlp-heading"><div><small>Describe the loss without identity numbers</small><h2>Choose country, document and situation</h2></div></div>
        <form className="oidlp-form" onSubmit={generateJourney}>
          <div className="oidlp-form-grid">
            <Field label="Country where the document was lost"><select value={countryId} onChange={(event) => { setCountryId(event.target.value); setJourney(null); setDraft(''); }}>{DOCUMENT_COUNTRIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
            <Field label="Document type"><select value={documentType} onChange={(event) => { setDocumentType(event.target.value); setJourney(null); }}>{LOST_DOCUMENT_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
            <Field label="What happened?"><select value={situation} onChange={(event) => { setSituation(event.target.value); setJourney(null); }}>{LOSS_SITUATIONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
          </div>
          <button type="submit" className="oidlp-primary">Generate action plan</button>
        </form>
        <div className={'oidlp-jurisdiction oidlp-jurisdiction--' + jurisdiction.state}>
          <strong>{jurisdiction.label}</strong><p>{jurisdiction.message}</p>
          {country && <small>Routing context: {country.jurisdiction}</small>}
        </div>
        {journey && <div className="oidlp-journey" aria-live="polite">
          <div className="oidlp-journey-top"><div><small>Recommended first actions</small><h3>{journey.documentType} · {journey.situation}</h3></div><span>{journey.urgency === 'priority-contact' ? 'Priority contact' : 'Routine replacement'}</span></div>
          <p className="oidlp-muted">{getDocumentUrgencyNotice(situation, documentType)}</p>
          <ol className="oidlp-steps">{journey.steps.map((item) => <li key={item}>{item}</li>)}</ol>
          <p className="oidlp-muted">{journey.notice}</p>
        </div>}
        {feedback && <p className="oidlp-feedback" role="status">{feedback}</p>}
      </section>

      <section className="oidlp-panel">
        <div className="oidlp-heading"><div><small>Official authority references</small><h2>Indian Mission and destination sources</h2></div><FileSearch size={22}/></div>
        <a className="oidlp-mission-link" href="https://www.mea.gov.in/indian-missions-abroad.htm" target="_blank" rel="noreferrer">Find the responsible Indian Embassy / High Commission / Consulate <ExternalLink size={13}/></a>
        <div className="oidlp-source-grid">{sources.map((source) => <article key={source.id}>
          <div className="oidlp-source-top"><strong>{source.title}</strong><span className={'oidlp-freshness oidlp-freshness--' + getDocumentSourceFreshness(source).state}>{getDocumentSourceFreshness(source).label}</span></div>
          <small>{source.authority} · {source.sourceType}</small>
          <p>{source.summary}</p>
          <ul>{source.guidance.map((item) => <li key={item}>{item}</li>)}</ul>
          <div className="oidlp-source-meta"><span>Effective: {source.effectiveFrom}</span><span>Verified: {source.lastVerified}</span><span>Version: {source.version}</span></div>
          <small>Review note: {source.reviewerRole}</small>
          {source.timeSensitive && <p className="oidlp-time-sensitive"><AlertTriangle size={14}/>{source.timeSensitiveReason}</p>}
          <a href={source.url} target="_blank" rel="noreferrer">Open official source <ExternalLink size={13}/></a>
        </article>)}</div>
        {sources.length === 0 && <p className="oidlp-muted">No source is listed for this selection. Use the official Indian Mission directory and confirm the issuing authority directly.</p>}
      </section>

      <section className="oidlp-panel">
        <div className="oidlp-heading"><div><small>Replacement evidence</small><h2>What the authority may ask you to prepare</h2></div></div>
        <button type="button" className="oidlp-secondary" onClick={() => setShowEvidence((value) => !value)}>{showEvidence ? 'Hide' : 'Show'} document checklist</button>
        {showEvidence && <ul className="oidlp-steps">{getDocumentEvidenceChecklist(documentType).map((item) => <li key={item}>{item}</li>)}</ul>}
      </section>

      <section className="oidlp-panel">
        <div className="oidlp-heading"><div><small>Contact the authority</small><h2>Prepare a non-sensitive inquiry</h2></div></div>
        <Field label="Question for the Indian Mission or destination authority"><textarea rows={2} maxLength={400} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="e.g. Please confirm whether an Emergency Certificate or full passport reissue is appropriate for my circumstances."/></Field>
        <button type="button" className="oidlp-primary" onClick={prepareDraft}>Prepare inquiry wording</button>
        {draft && <div className="oidlp-draft"><pre>{draft}</pre><button type="button" onClick={copyDraft}><ClipboardCopy size={15}/> Copy inquiry</button></div>}
      </section>

      <section className="oidlp-panel">
        <div className="oidlp-heading"><div><small>Unclear or conflicting instructions</small><h2>Offline, unsupported and stale-source guidance</h2></div></div>
        <button type="button" className="oidlp-secondary" onClick={() => setShowStates((value) => !value)}>{showStates ? 'Hide' : 'Show'} error and conflict states</button>
        {showStates && <div className="oidlp-error-grid">{Object.entries(getDocumentErrorStates()).map(([key, value]) => <article key={key}><strong>{key.replace(/-/g, ' ')}</strong><p>{value}</p></article>)}</div>}
      </section>

      <footer className="oidlp-footer"><ShieldCheck size={18}/><p>This planner does not replace a passport, visa, residence permit or identity document, and it does not determine immigration status or permission to travel. Confirm the exact procedure with the Indian Mission / Post, issuing authority, destination immigration authority and carrier before making travel plans.</p></footer>
    </main>
  );
}
