import { useMemo, useState } from 'react';
import { CalendarClock, ExternalLink, FileCheck2, FileText, GraduationCap, ShieldCheck, Workflow } from 'lucide-react';
import {
  BOARD_CORRECTION_BRANCHES,
  createChronologyExport,
  ESCALATION_GUIDANCE,
  getBoardCorrectionBranch,
  getCorrectionVsChangeNotice,
  getMinorPrivacyNotice,
  getNoUploadNotice,
  getRecordPathway,
  getSchoolAuthority,
  getSchoolAuthorityResponsibilities,
  getSchoolSourceFreshness,
  getTransferCertificateNotice,
  PARENT_PREPARATION_CHECKLIST,
  RECORD_PATHWAYS,
  SCHOOL_RECORD_AUTHORITIES,
  validateApplicationDraft,
  validateChronologyEntry,
} from './schoolRecordNavigatorService';
import './SchoolRecordNavigator.css';

function Panel({ eyebrow, title, children }) {
  return <section className="srn-panel"><div className="srn-panel-heading"><div><small>{eyebrow}</small><h2>{title}</h2></div></div>{children}</section>;
}

function Field({ label, children }) {
  return <label className="srn-field"><span>{label}</span>{children}</label>;
}

export default function SchoolRecordNavigator() {
  const [authorityId, setAuthorityId] = useState('government-school');
  const [pathwayId, setPathwayId] = useState('transfer-certificate');
  const [boardCorrectionType, setBoardCorrectionType] = useState('spelling-typographical');
  const [jurisdiction, setJurisdiction] = useState('');
  const [boardName, setBoardName] = useState('');
  const [requestedAction, setRequestedAction] = useState('');
  const [applicationDraft, setApplicationDraft] = useState(null);
  const [applicationErrors, setApplicationErrors] = useState([]);
  const [chronology, setChronology] = useState([]);
  const [chronologyForm, setChronologyForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    office: '',
    event: '',
    status: '',
    note: '',
  });
  const [chronologyErrors, setChronologyErrors] = useState([]);
  const pathway = getRecordPathway(pathwayId);
  const boardCorrection = getBoardCorrectionBranch(boardCorrectionType);
  const authority = getSchoolAuthority(authorityId);
  const responsibilities = useMemo(() => getSchoolAuthorityResponsibilities(authorityId, pathwayId), [authorityId, pathwayId]);

  const updateChronology = (key, value) => setChronologyForm((current) => ({ ...current, [key]: value }));

  const createDraft = (event) => {
    event.preventDefault();
    const result = validateApplicationDraft({ authorityId, pathwayId, jurisdiction, boardName, requestedAction });
    if (!result.ok) {
      setApplicationErrors(result.errors);
      setApplicationDraft(null);
      return;
    }
    setApplicationDraft(result.draft);
    setApplicationErrors([]);
  };

  const addChronology = (event) => {
    event.preventDefault();
    const result = validateChronologyEntry(chronologyForm);
    if (!result.ok) {
      setChronologyErrors(result.errors);
      return;
    }
    setChronology((current) => [...current, result.entry].sort((a, b) => a.date.localeCompare(b.date)));
    setChronologyErrors([]);
    setChronologyForm((current) => ({ ...current, office: '', event: '', status: '', note: '' }));
  };

  const downloadChronology = () => {
    const blob = new Blob([createChronologyExport(chronology)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'school-record-process-chronology.txt';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="srn-page">
      <header className="srn-hero">
        <div className="srn-kicker"><GraduationCap size={16}/> NSOC26 · School administration</div>
        <h1>Government-School Transfer-Certificate and Student-Record Correction Process Navigator</h1>
        <p>Understand the school, block / district office and board responsibilities for transfer certificates, duplicate certificates and record corrections. Keep a parent-held follow-up chronology without entering a child’s identity.</p>
        <div className="srn-privacy"><ShieldCheck size={19}/><p>{getMinorPrivacyNotice()}</p></div>
      </header>

      <Panel eyebrow="Step 1 · Choose the correct route" title="Separate the certificate and correction pathways">
        <div className="srn-pathway-grid">{RECORD_PATHWAYS.map((item) => <button type="button" key={item.id} className={pathwayId === item.id ? 'srn-pathway srn-pathway--active' : 'srn-pathway'} onClick={() => setPathwayId(item.id)} aria-pressed={pathwayId === item.id}>
          <strong>{item.title}</strong><span>{item.overview}</span>
        </button>)}</div>
        <div className="srn-notice"><Workflow size={18}/><p>{getCorrectionVsChangeNotice()}</p></div>
        {pathwayId === 'board-certificate-correction' && <div className="srn-board-branch">
          <Field label="Board certificate correction type"><select value={boardCorrectionType} onChange={(event) => setBoardCorrectionType(event.target.value)}>{BOARD_CORRECTION_BRANCHES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Field>
          <p>{boardCorrection?.guidance}</p><small>{boardCorrection?.caution}</small>
        </div>}
        <div className="srn-pathway-detail">
          <strong>Responsible authority</strong><p>{pathway.responsible}</p>
          <h3>Process steps</h3><ol>{pathway.steps.map((step) => <li key={step}>{step}</li>)}</ol>
          <h3>Evidence to ask about (do not upload here)</h3><ul>{pathway.evidence.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
      </Panel>

      <Panel eyebrow="Step 2 · Board and school responsibility" title="Identify the authority for your jurisdiction">
        <div className="srn-authority-grid">{SCHOOL_RECORD_AUTHORITIES.map((item) => <button type="button" key={item.id} className={authorityId === item.id ? 'srn-authority srn-authority--active' : 'srn-authority'} onClick={() => setAuthorityId(item.id)} aria-pressed={authorityId === item.id}>
          <strong>{item.name}</strong><span>{item.authorityType.replace(/-/g, ' ')}</span>
        </button>)}</div>
        <div className="srn-responsibility"><strong>{responsibilities?.authority}</strong><p>{responsibilities?.responsible}</p><small>{responsibilities?.caution}</small></div>
        {authority?.id === 'state-board' && <Field label="State / UT board name"><input value={boardName} onChange={(event) => setBoardName(event.target.value)} placeholder="Enter the official board name"/></Field>}
        <div className="srn-source-list">{authority?.sources.map((source) => {
          const freshness = getSchoolSourceFreshness(source);
          return <article key={source.title}>
            <div><strong>{source.title}</strong><p>{source.summary}</p><small>{freshness.label} · checked {source.checkedAt}</small></div>
            <a href={source.url} target="_blank" rel="noreferrer">Open official source <ExternalLink size={13}/></a>
          </article>;
        })}</div>
        <p className="srn-muted">{getTransferCertificateNotice()}</p>
      </Panel>

      <Panel eyebrow="Step 3 · Prepare a parent-held application" title="Draft the administrative request">
        <p className="srn-muted">The draft stores only authority, jurisdiction, pathway and a non-identifying description. Add child-specific information only on the school’s official form when required.</p>
        <form className="srn-form" onSubmit={createDraft}>
          <div className="srn-form-grid">
            <Field label="Authority type"><select value={authorityId} onChange={(event) => setAuthorityId(event.target.value)}>{SCHOOL_RECORD_AUTHORITIES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
            <Field label="Certificate / correction pathway"><select value={pathwayId} onChange={(event) => setPathwayId(event.target.value)}>{RECORD_PATHWAYS.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></Field>
            <Field label="State / UT or district jurisdiction"><input required maxLength={120} value={jurisdiction} onChange={(event) => setJurisdiction(event.target.value)} placeholder="e.g. district / state"/></Field>
            {authorityId === 'state-board' && <Field label="Official State / UT board"><input required value={boardName} onChange={(event) => setBoardName(event.target.value)}/></Field>}
          </div>
          <Field label="Requested administrative action (10–500 characters)"><textarea required rows={3} maxLength={500} value={requestedAction} onChange={(event) => setRequestedAction(event.target.value)} placeholder="Example: Request issue of an authenticated transfer certificate and written confirmation of the required clearance steps."/></Field>
          {applicationErrors.length > 0 && <ul className="srn-errors" role="alert">{applicationErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="srn-button"><FileText size={15}/> Prepare application draft</button>
        </form>
        {applicationDraft && <article className="srn-draft"><strong>{getRecordPathway(applicationDraft.pathwayId)?.title}</strong><p>{applicationDraft.jurisdiction} · {getSchoolAuthority(applicationDraft.authorityId)?.name}</p><p>{applicationDraft.requestedAction}</p><small>{applicationDraft.notice}</small></article>}
      </Panel>

      <Panel eyebrow="Step 4 · Follow-up record" title="Maintain a private application chronology">
        <p className="srn-muted">Record office visits, acknowledgements and follow-up dates without child names, dates of birth, admission numbers or certificate images. Entries stay in page memory and can be exported for the parent / guardian’s own use.</p>
        <form className="srn-form" onSubmit={addChronology}>
          <div className="srn-form-grid">
            <Field label="Date"><input type="date" required value={chronologyForm.date} onChange={(event) => updateChronology('date', event.target.value)}/></Field>
            <Field label="School / education office"><input required maxLength={120} value={chronologyForm.office} onChange={(event) => updateChronology('office', event.target.value)}/></Field>
            <Field label="Process event"><input required maxLength={160} value={chronologyForm.event} onChange={(event) => updateChronology('event', event.target.value)} placeholder="e.g. Submitted application"/></Field>
            <Field label="Outcome / follow-up status"><input required maxLength={120} value={chronologyForm.status} onChange={(event) => updateChronology('status', event.target.value)} placeholder="e.g. Acknowledgement received"/></Field>
          </div>
          <Field label="Non-identifying note (optional)"><textarea rows={2} maxLength={240} value={chronologyForm.note} onChange={(event) => updateChronology('note', event.target.value)} placeholder="Do not enter child identifiers or personal details."/></Field>
          {chronologyErrors.length > 0 && <ul className="srn-errors" role="alert">{chronologyErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="srn-button"><CalendarClock size={15}/> Add chronology entry</button>
        </form>
        <div className="srn-chronology-heading"><h3>Follow-up chronology ({chronology.length})</h3><button type="button" className="srn-button srn-button--quiet" disabled={!chronology.length} onClick={downloadChronology}><FileCheck2 size={15}/> Export chronology</button></div>
        {chronology.map((entry) => <article className="srn-chronology-entry" key={entry.id}><time dateTime={entry.date}>{entry.date}</time><div><strong>{entry.office}</strong><span>{entry.event} · {entry.status}</span>{entry.note && <p>{entry.note}</p>}</div><button type="button" className="srn-remove" onClick={() => setChronology((current) => current.filter((item) => item.id !== entry.id))}>Remove</button></article>)}
      </Panel>

      <Panel eyebrow="Step 5 · Escalation and safeguards" title="Follow up through the correct office">
        <div className="srn-guidance-grid">
          <article><h3>Parent / guardian preparation</h3><ul>{PARENT_PREPARATION_CHECKLIST.map((item) => <li key={item}>{item}</li>)}</ul></article>
          <article><h3>Escalation route</h3><ul>{ESCALATION_GUIDANCE.map((item) => <li key={item}>{item}</li>)}</ul></article>
        </div>
        <div className="srn-notice"><ShieldCheck size={18}/><p>{getNoUploadNotice()}</p></div>
      </Panel>

      <footer className="srn-footer"><p>Requirements, proof, fees and timelines vary by State / UT, school type, board, examination year and correction category. Confirm the current official instructions before submitting documents. This navigator does not provide a legal determination or guarantee an outcome.</p></footer>
    </main>
  );
}
