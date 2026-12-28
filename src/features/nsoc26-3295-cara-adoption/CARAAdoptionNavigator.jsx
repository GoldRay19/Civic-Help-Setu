import { useMemo, useState } from 'react';
import { AlertTriangle, CalendarClock, CheckCircle2, ExternalLink, FileCheck2, HeartHandshake, ShieldCheck, Users } from 'lucide-react';
import {
  ADOPTION_DOCUMENT_PREPARATION,
  ADOPTION_PATHWAYS,
  AGENCY_SAFEGUARDS,
  CARA_SOURCE_VERIFIED_AT,
  CHILD_PRIVACY_RULES,
  createProgressState,
  getAdoptionEligibilityNotice,
  getAdoptionPathway,
  getAdoptionPrivacyNotice,
  getAntiTraffickingNotice,
  getFollowUpChecklist,
  getNoMatchingNotice,
  getPostAdoptionFollowUpSchedule,
  getProgressSummary,
  getSourceFreshness,
  getSourcesForPathway,
  OFFICIAL_CARA_SOURCES,
  POST_ADOPTION_SUPPORT_CHECKLIST,
  saveProgressNote,
  updateProgressStage,
} from './caraAdoptionNavigatorService';
import './CARAAdoptionNavigator.css';

function Section({ eyebrow, title, children }) {
  return <section className="cara-panel"><div className="cara-heading"><div><small>{eyebrow}</small><h2>{title}</h2></div></div>{children}</section>;
}

export default function CARAAdoptionNavigator() {
  const [pathwayId, setPathwayId] = useState('in-country');
  const [progress, setProgress] = useState(() => createProgressState('in-country').progress);
  const [noteStage, setNoteStage] = useState(0);
  const [note, setNote] = useState('');
  const [noteNotice, setNoteNotice] = useState('');
  const [residence, setResidence] = useState('resident-in-india');
  const [placementDate, setPlacementDate] = useState('');
  const [schedule, setSchedule] = useState(null);
  const [scheduleError, setScheduleError] = useState('');
  const [notice, setNotice] = useState('');
  const pathway = getAdoptionPathway(pathwayId);
  const sources = useMemo(() => getSourcesForPathway(pathwayId), [pathwayId]);
  const summary = getProgressSummary(progress);

  const selectPathway = (nextPathway) => {
    setPathwayId(nextPathway);
    const result = createProgressState(nextPathway);
    setProgress(result.progress);
    setNoteStage(0);
    setNote('');
    setSchedule(null);
    setNotice('Pathway changed. A fresh in-memory checklist has been started.');
  };

  const toggleStage = (index, completed) => {
    const result = updateProgressStage(progress, index, completed);
    if (result.ok) setProgress(result.progress);
  };

  const saveNote = () => {
    const result = saveProgressNote(progress, noteStage, note);
    if (!result.ok) {
      setNoteNotice(result.error);
      return;
    }
    setProgress(result.progress);
    setNote('');
    setNoteNotice('Non-identifying progress note saved in page memory only.');
  };

  const buildSchedule = (event) => {
    event.preventDefault();
    const result = getPostAdoptionFollowUpSchedule(pathwayId, residence, placementDate);
    if (!result.ok) {
      setScheduleError(result.error);
      setSchedule(null);
      return;
    }
    setSchedule(result);
    setScheduleError('');
  };

  const downloadProgress = () => {
    const rows = [
      'CARA adoption pathway preparation checklist',
      'Pathway: ' + pathway.title,
      'Completed: ' + summary.completed + ' of ' + summary.total,
      '',
      ...pathway.stages.map((stage, index) => (progress.completedStages.includes(index) ? '[x] ' : '[ ] ') + stage),
      '',
      'This export contains no child identity, health or case details.',
      'Confirm current requirements with CARA and the authorised agency.',
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'cara-adoption-preparation-checklist.txt';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="cara-page">
      <header className="cara-hero">
        <small>NSOC26 · Child protection and regulated adoption</small>
        <h1>CARA Adoption Eligibility, Referral and Post-Adoption Follow-Up Navigator</h1>
        <p>Understand the official pathway, prepare a document checklist, verify authorised agencies and plan follow-up tasks without entering a child’s identity or confidential case details.</p>
        <div className="cara-critical"><AlertTriangle size={19} aria-hidden="true"/><span>This guide is not an eligibility decision, legal opinion, referral system or child-matching service. Do not share child profiles, photos or private documents here.</span></div>
      </header>

      <Section eyebrow="Step 1 · Select the regulated route" title="Choose an adoption pathway">
        <div className="cara-pathway-grid">
          {ADOPTION_PATHWAYS.map((item) => <button
            type="button"
            key={item.id}
            className={pathwayId === item.id ? 'cara-pathway cara-pathway--active' : 'cara-pathway'}
            onClick={() => selectPathway(item.id)}
            aria-pressed={pathwayId === item.id}
          >
            <strong>{item.title}</strong>
            <span>{item.description}</span>
          </button>)}
        </div>
        <div className="cara-pathway-summary">
          <strong>Registration route</strong><p>{pathway.registrationRoute}</p>
          <strong>Competent authorities</strong><p>{pathway.authorityRoute}</p>
        </div>
      </Section>

      <Section eyebrow="Step 2 · Eligibility and document preparation" title="Prepare with the current official rules">
        <div className="cara-warning"><AlertTriangle size={18} aria-hidden="true"/><p>{getAdoptionEligibilityNotice()}</p></div>
        <div className="cara-source-grid">
          {OFFICIAL_CARA_SOURCES.filter((item) => ['cara-regulations', 'carings-portal', 'cara-faq', 'wcd-cara'].includes(item.id)).map((source) => <article className="cara-source-card" key={source.id}>
            <strong>{source.title}</strong><p>{source.summary}</p><span>Last link check: {source.verifiedAt}</span><a href={source.url} target="_blank" rel="noreferrer">Open official source <ExternalLink size={13} aria-hidden="true"/></a>
          </article>)}
        </div>
        <div className="cara-documents">
          <h3>Document preparation checklist</h3>
          <ul>{ADOPTION_DOCUMENT_PREPARATION.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
        <div className="cara-reference-grid">
          {[
            { title: 'Section 57 — eligibility reference', url: 'https://cara.wcd.gov.in/PDF/JJ%20Amendment%20Act%20-2021_27.pdf' },
            { title: 'Regulation 5 and Schedule VI — Adoption Regulations, 2022', url: 'https://cara.wcd.gov.in/PDF/adoption_regulations_2022_2709.pdf' },
          ].map((item) => <a key={item.title} href={item.url} target="_blank" rel="noreferrer">{item.title} <ExternalLink size={13} aria-hidden="true"/></a>)}
        </div>
      </Section>

      <Section eyebrow="Step 3 · Referral and authorised agency safeguards" title="Use only the official CARA / CARINGS process">
        <div className="cara-no-match"><Users size={20} aria-hidden="true"/><p>{getNoMatchingNotice()}</p></div>
        <div className="cara-steps">
          {pathway.stages.map((stage, index) => <article className="cara-step" key={stage}>
            <span>{index + 1}</span><p>{stage}</p>
          </article>)}
        </div>
        <div className="cara-safeguards">
          <h3>Agency and anti-trafficking checks</h3>
          <ul>{AGENCY_SAFEGUARDS.map((item) => <li key={item}>{item}</li>)}</ul>
          <p className="cara-danger-note">{getAntiTraffickingNotice()}</p>
        </div>
        {sources.filter((source) => source.id.includes('protocol')).map((source) => <article className="cara-source-card" key={source.id}>
          <strong>{source.title}</strong><p>{source.summary}</p><a href={source.url} target="_blank" rel="noreferrer">Open protocol <ExternalLink size={13} aria-hidden="true"/></a>
        </article>)}
      </Section>

      <Section eyebrow="Step 4 · Private preparation tracker" title="Track process stages without child information">
        <div className="cara-progress-header">
          <div><strong>{summary.percent}%</strong><span>{summary.label}</span></div>
          <button type="button" className="cara-secondary" onClick={downloadProgress}><FileCheck2 size={15} aria-hidden="true"/> Export checklist</button>
        </div>
        <div className="cara-progress-track" role="progressbar" aria-label="Adoption preparation checklist progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={summary.percent}><span style={{ width: summary.percent + '%' }}/></div>
        <div className="cara-stage-list">
          {pathway.stages.map((stage, index) => <label className="cara-stage" key={stage}>
            <input type="checkbox" checked={progress.completedStages.includes(index)} onChange={(event) => toggleStage(index, event.target.checked)}/>
            <span><strong>Stage {index + 1}</strong>{stage}</span>
          </label>)}
        </div>
        <div className="cara-note-editor">
          <h3>Optional non-identifying note</h3>
          <label className="cara-field">Process stage<select value={noteStage} onChange={(event) => setNoteStage(Number(event.target.value))}>{pathway.stages.map((stage, index) => <option key={stage} value={index}>Stage {index + 1}</option>)}</select></label>
          <label className="cara-field">Short progress note (240 characters max, no child or family identifiers)<textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={240} rows={2} placeholder="Example: Asked the authorised agency to confirm the next document review step."/></label>
          <button type="button" className="cara-secondary" onClick={saveNote}>Save note in this session</button>
          {noteNotice && <p role="status">{noteNotice}</p>}
          {Object.entries(progress.stageNotes || {}).map(([index, value]) => <p className="cara-saved-note" key={index}>Stage {Number(index) + 1}: {value}</p>)}
        </div>
      </Section>

      <Section eyebrow="Step 5 · Follow-up planning" title="Plan post-adoption follow-up reminders">
        <p className="cara-muted">The official follow-up schedule depends on the pathway and residence. This planner creates reminders only; the authorised agency or CARA must confirm the exact reporting schedule and submission channel.</p>
        <form className="cara-followup-form" onSubmit={buildSchedule}>
          <label className="cara-field">Adoptive parents’ residence<select value={residence} onChange={(event) => setResidence(event.target.value)}><option value="resident-in-india">Resident in India</option><option value="habitually-abroad">Habitually residing abroad</option></select></label>
          <label className="cara-field">Pre-adoption foster placement date<input type="date" value={placementDate} onChange={(event) => setPlacementDate(event.target.value)} required/></label>
          <button type="submit"><CalendarClock size={15} aria-hidden="true"/> Calculate planning reminders</button>
        </form>
        {scheduleError && <p className="cara-error" role="alert">{scheduleError}</p>}
        {schedule && <div className="cara-schedule">
          <h3>Planning reminders — {schedule.residence === 'habitually-abroad' ? 'habitually abroad' : 'resident in India'}</h3>
          <p className="cara-muted">Regulatory reference: {schedule.source}</p>
          <ol>{schedule.milestones.map((item) => <li key={item.sequence}><time dateTime={item.dueDate}>{item.dueDate}</time><span>{item.label}</span><small>Reminder only · confirm with authorised agency</small></li>)}</ol>
          <p className="cara-warning-text">{schedule.notice}</p>
        </div>}
        <h3>Follow-up preparation checklist</h3>
        <ul>{getFollowUpChecklist().map((item) => <li key={item}>{item}</li>)}</ul>
        <h3>Post-adoption support</h3>
        <ul>{POST_ADOPTION_SUPPORT_CHECKLIST.map((item) => <li key={item}>{item}</li>)}</ul>
      </Section>

      <Section eyebrow="Source currency and privacy" title="Verify, protect and seek authorised support">
        <div className="cara-source-grid">{sources.map((source) => {
          const freshness = getSourceFreshness(source);
          return <article className="cara-source-card" key={source.id}>
            <strong>{source.title}</strong><p>{source.summary}</p><span>{freshness.label} · checked {source.verifiedAt}</span><a href={source.url} target="_blank" rel="noreferrer">Open source <ExternalLink size={13} aria-hidden="true"/></a>
          </article>;
        })}</div>
        <div className="cara-privacy">
          <ShieldCheck size={19} aria-hidden="true"/>
          <div><strong>Child privacy by design</strong><p>{getAdoptionPrivacyNotice()}</p><ul>{CHILD_PRIVACY_RULES.map((item) => <li key={item}>{item}</li>)}</ul></div>
        </div>
        <p className="cara-muted">Official links were checked on {CARA_SOURCE_VERIFIED_AT}. CARA may update regulations, protocols and portal instructions; always confirm the latest official version before acting.</p>
      </Section>

      {notice && <p className="cara-success" role="status">{notice}</p>}
      <footer className="cara-footer"><HeartHandshake size={19} aria-hidden="true"/><p>This navigator is an informational preparation aid. It does not replace CARA, a recognised adoption agency, a child-protection authority, legal advice or the competent District Magistrate.</p></footer>
    </main>
  );
}
