import { useMemo, useState } from 'react';
import { ClipboardCopy, ExternalLink, FileText, Globe2, HeartHandshake, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  buildConsularInquiryDraft,
  buildFuneralJourney,
  DISPOSITION_OPTIONS,
  filterFuneralSources,
  FUNERAL_DESTINATIONS,
  getFuneralAuthorityQuestions,
  getFuneralCostNotice,
  getFuneralDocumentChecklist,
  getFuneralPrivacyNotice,
  getFuneralSafetyNotice,
  getFuneralSourceFreshness,
} from './foreignFuneralGuideService';
import './ForeignFuneralBurialGuide.css';

function Field({ label, children }) {
  return <label className="ffbg-field"><span>{label}</span>{children}</label>;
}

export default function ForeignFuneralBurialGuide() {
  const [destinationId, setDestinationId] = useState('uk');
  const [disposition, setDisposition] = useState('undecided');
  const [relationshipRole, setRelationshipRole] = useState('next-of-kin');
  const [journey, setJourney] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [question, setQuestion] = useState('');
  const [inquiryDraft, setInquiryDraft] = useState('');
  const [showQuestions, setShowQuestions] = useState(false);

  const sources = useMemo(() => filterFuneralSources(destinationId), [destinationId]);

  const generateJourney = (event) => {
    event.preventDefault();
    const result = buildFuneralJourney({ destinationId, disposition, relationshipRole });
    if (!result.ok) {
      setFeedback(result.errors.join(' '));
      setJourney(null);
      return;
    }
    setJourney(result.journey);
    setFeedback('Preparation steps generated. Confirm every requirement with the local authority and Indian Mission.');
  };

  const prepareInquiry = () => {
    const result = buildConsularInquiryDraft({ destinationId, disposition, question });
    if (!result.ok) {
      setFeedback(result.errors.join(' '));
      setInquiryDraft('');
      return;
    }
    setInquiryDraft(result.draft);
    setFeedback('Draft prepared only. It has not been sent to the consular office.');
  };

  const copyInquiry = async () => {
    try {
      await navigator.clipboard.writeText(inquiryDraft);
      setFeedback('Inquiry draft copied. It has not been sent.');
    } catch {
      setFeedback('Copy is unavailable. Select and copy the draft manually.');
    }
  };

  return (
    <main className="ffbg-page">
      <header className="ffbg-hero">
        <div className="ffbg-kicker"><Globe2 size={16}/> NSOC26 · Consular and bereavement support</div>
        <h1>Foreign Funeral, Cremation and Local Burial Procedure Resource Guide</h1>
        <p>Understand the first steps after a death abroad, compare local burial, local cremation and repatriation options, and identify the official authorities and documents to confirm with the Indian Mission / Post.</p>
        <div className="ffbg-notice"><ShieldCheck size={18}/><p>{getFuneralPrivacyNotice()}</p></div>
        <div className="ffbg-safety"><ShieldAlert size={18}/><p>{getFuneralSafetyNotice()}</p></div>
      </header>

      <section className="ffbg-panel">
        <div className="ffbg-heading"><div><small>Choose the local jurisdiction</small><h2>Where did the death occur?</h2></div></div>
        <Field label="Country / jurisdiction"><select value={destinationId} onChange={(event) => { setDestinationId(event.target.value); setJourney(null); setInquiryDraft(''); }}>{FUNERAL_DESTINATIONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
        <div className="ffbg-authority-card"><strong>{FUNERAL_DESTINATIONS.find((item) => item.id === destinationId)?.jurisdiction}</strong><p>Identify the local registrar, police / medical authority, funeral director and the Indian Mission responsible for the exact city or region.</p><a href="https://www.mea.gov.in/indian-missions-abroad.htm" target="_blank" rel="noreferrer">Find the responsible Indian Mission / Post <ExternalLink size={13}/></a></div>
        <div className="ffbg-source-grid">{sources.map((source) => <article key={source.id}>
          <div className="ffbg-source-top"><strong>{source.title}</strong><span className={'ffbg-freshness ffbg-freshness--' + getFuneralSourceFreshness(source).state}>{getFuneralSourceFreshness(source).label}</span></div>
          <small>{source.authority} · Last reviewed {source.lastVerified}</small>
          <p>{source.officialScope}</p><p className="ffbg-source-note">{source.practicalNote}</p>
          <a href={source.url} target="_blank" rel="noreferrer">Open official source <ExternalLink size={13}/></a>
        </article>)}</div>
      </section>

      <section className="ffbg-panel">
        <div className="ffbg-heading"><div><small>Disposition decision support</small><h2>Choose the option being considered</h2></div><HeartHandshake size={22}/></div>
        <form className="ffbg-form" onSubmit={generateJourney}>
          <div className="ffbg-form-grid">
            <Field label="Family's current preference"><select value={disposition} onChange={(event) => setDisposition(event.target.value)}>{DISPOSITION_OPTIONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
            <Field label="Your coordination role"><select value={relationshipRole} onChange={(event) => setRelationshipRole(event.target.value)}><option value="next-of-kin">Next of kin / family representative</option><option value="legal-representative">Legally authorised representative</option><option value="friend-support">Friend / community support person</option><option value="other">Other support role</option></select></Field>
          </div>
          <button type="submit" className="ffbg-primary">Generate procedure checklist</button>
        </form>
        {journey && <div className="ffbg-journey" aria-live="polite">
          <div className="ffbg-journey-top"><div><small>Preparation route</small><h3>{journey.dispositionLabel}</h3></div><span className="ffbg-status">Preparation only</span></div>
          <p className="ffbg-muted">{journey.notice}</p>
          <ol className="ffbg-steps">{journey.steps.map((item) => <li key={item}>{item}</li>)}</ol>
          <h3>Documents to ask about</h3>
          <ul className="ffbg-steps">{getFuneralDocumentChecklist(disposition).map((item) => <li key={item}>{item}</li>)}</ul>
        </div>}
        <p className="ffbg-cost"><strong>Costs:</strong> {getFuneralCostNotice()}</p>
        {feedback && <p className="ffbg-feedback" role="status">{feedback}</p>}
      </section>

      <section className="ffbg-panel">
        <div className="ffbg-heading"><div><small>Questions for the consular office</small><h2>What to confirm before authorising arrangements</h2></div><FileText size={22}/></div>
        <button type="button" className="ffbg-secondary" onClick={() => setShowQuestions((value) => !value)}>{showQuestions ? 'Hide' : 'Show'} consular questions</button>
        {showQuestions && <ol className="ffbg-steps">{getFuneralAuthorityQuestions().map((item) => <li key={item}>{item}</li>)}</ol>}
        <Field label="Non-sensitive question for the Indian Mission / Post"><textarea value={question} onChange={(event) => setQuestion(event.target.value)} rows={2} maxLength={500} placeholder="e.g. Please confirm whether a Mission NOC is required for local cremation in this jurisdiction."/></Field>
        <button type="button" className="ffbg-primary" onClick={prepareInquiry}>Prepare consular inquiry draft</button>
        {inquiryDraft && <div className="ffbg-draft"><pre>{inquiryDraft}</pre><button type="button" onClick={copyInquiry}><ClipboardCopy size={15}/> Copy inquiry draft</button></div>}
      </section>

      <footer className="ffbg-footer"><ShieldCheck size={18}/><p>This guide does not register a death, authorise release of remains, select a funeral provider, arrange transport or pay costs. Local authorities, the Indian Mission / Post, insurer, funeral director, airline and Indian receiving authorities determine the actual process. For immediate emergencies, follow local emergency instructions.</p></footer>
    </main>
  );
}
