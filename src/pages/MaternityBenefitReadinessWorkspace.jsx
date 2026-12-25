import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  EMPLOYMENT_CATEGORIES,
  MATERNITY_CHECKLISTS,
  MATERNITY_JOURNEY_VERIFIED_AT,
  MATERNITY_SOURCES,
  MATERNITY_STATES_AND_UTS
} from '../data/maternityBenefitJourneyData';
import {
  buildEmployerCommunicationTemplate,
  buildMaternityJourneyExport,
  getMaternityJourney,
  getSourceFreshness,
  validateJourneyDates
} from '../services/maternityBenefitJourneyService';

const EMPTY_DATES = Object.freeze({
  application: '',
  employerResponse: '',
  grievance: ''
});

function todayLocal() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function saveTextFile(filename, content) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function SourceCard({ source }) {
  const freshness = getSourceFreshness(source);
  const statusText = freshness === 'needs-review'
    ? 'Historical or current status unconfirmed'
    : freshness === 'stale'
      ? 'Verification is stale'
      : freshness === 'unknown'
        ? 'Verification date unavailable'
        : 'Reviewed on the date shown';

  return (
    <li className="mb-source-card">
      <div className="mb-source-topline">
        <h3>{source.title}</h3>
        <span className={`mb-source-status mb-${freshness}`}>{statusText}</span>
      </div>
      <dl className="mb-source-meta">
        <div><dt>Issuing authority</dt><dd>{source.authority}</dd></div>
        <div><dt>Jurisdiction</dt><dd>{source.jurisdiction}</dd></div>
        <div><dt>Source type</dt><dd>{source.sourceType}</dd></div>
        <div><dt>Published / effective</dt><dd>{source.publishedDate || 'Not stated'} / {source.effectiveDate || 'Not stated'}</dd></div>
        {source.sourceUpdatedAt && <div><dt>Source page last updated</dt><dd>{source.sourceUpdatedAt}</dd></div>}
        <div><dt>Last verified</dt><dd>{source.lastVerifiedAt}</dd></div>
      </dl>
      <p>{source.note}</p>
      <a href={source.url} target="_blank" rel="noreferrer noopener" aria-label={`Open official source: ${source.title}`}>
        Open official source <span aria-hidden="true">↗</span>
      </a>
    </li>
  );
}

function Checklist({ items, checked, onToggle }) {
  return (
    <ul className="mb-checklist">
      {items.map((item, index) => (
        <li key={item}>
          <label>
            <input
              type="checkbox"
              checked={Boolean(checked[index])}
              onChange={() => onToggle(index)}
            />
            <span>{item}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

function MaternityStyles() {
  return (
    <style>{`
      .mb-workspace{--mb-border:var(--border-main,#d7e0e8);--mb-muted:var(--text-secondary,#536273);--mb-surface:var(--surface-card,#fff);max-width:1120px;margin:0 auto;padding:clamp(16px,3vw,34px);color:var(--text-primary,#172033);line-height:1.55}
      .mb-workspace *{box-sizing:border-box}.mb-workspace button,.mb-workspace input,.mb-workspace select,.mb-workspace textarea{font:inherit}
      .mb-workspace a{color:var(--link,#075f8c);text-decoration-thickness:1px;text-underline-offset:3px}.mb-workspace a:focus-visible,.mb-workspace button:focus-visible,.mb-workspace input:focus-visible,.mb-workspace select:focus-visible,.mb-workspace textarea:focus-visible{outline:3px solid #d28b16;outline-offset:3px}
      .mb-back{display:inline-block;margin:4px 0 12px}.mb-hero,.mb-panel{border:1px solid var(--mb-border);border-radius:16px;background:var(--mb-surface);padding:clamp(17px,2.8vw,27px);margin:15px 0}
      .mb-hero{background:var(--surface-elevated,#eef5f8)}.mb-eyebrow{color:var(--accent-main,#17658c);font-size:.77rem;font-weight:800;letter-spacing:.07em;text-transform:uppercase}.mb-hero h1{font-size:clamp(1.7rem,4vw,2.5rem);line-height:1.16;margin:8px 0}.mb-hero p{max-width:790px;color:var(--mb-muted);margin:7px 0}
      .mb-notice{border-left:5px solid #ad7515;background:var(--surface-muted,#f5f3ed);border-radius:8px;padding:13px 16px;margin:16px 0}.mb-notice p{margin:4px 0}.mb-section-heading{margin-bottom:14px}.mb-section-heading h2{font-size:1.28rem;margin:4px 0}.mb-section-heading p{color:var(--mb-muted);margin:4px 0}
      .mb-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.mb-field{display:grid;gap:6px;font-weight:700;font-size:.92rem}.mb-field select,.mb-field input,.mb-field textarea,.mb-template{width:100%;min-height:45px;border:1px solid var(--mb-border);border-radius:9px;padding:10px 12px;background:var(--mb-surface);color:inherit}.mb-field textarea,.mb-template{min-height:150px;resize:vertical}.mb-help{font-size:.85rem;color:var(--mb-muted);font-weight:400}.mb-path-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.mb-path-card{border:1px solid var(--mb-border);border-radius:12px;padding:16px}.mb-path-card h3{font-size:1.08rem;margin:0 0 7px}.mb-path-card p{margin:6px 0}.mb-tag{display:inline-block;border:1px solid var(--mb-border);border-radius:99px;padding:3px 9px;font-size:.8rem;font-weight:700}
      .mb-checklist{display:grid;gap:9px;list-style:none;padding:0;margin:0}.mb-checklist li{border:1px solid var(--mb-border);border-radius:10px;padding:11px}.mb-checklist label{display:flex;align-items:flex-start;gap:10px;cursor:pointer}.mb-checklist input{width:20px;height:20px;flex:none;margin:2px 0 0;accent-color:var(--accent-main,#17658c)}
      .mb-date-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.mb-timeline{display:grid;gap:9px;margin:12px 0;padding:0;list-style:none}.mb-timeline li{border:1px solid var(--mb-border);border-radius:9px;padding:10px 12px}.mb-timeline p{margin:2px 0}.mb-source-list{list-style:none;padding:0;margin:0;display:grid;gap:13px}.mb-source-card{border:1px solid var(--mb-border);border-radius:12px;padding:14px}.mb-source-topline{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}.mb-source-topline h3{font-size:1rem;margin:0}.mb-source-status{font-size:.77rem;font-weight:750;border-radius:99px;padding:3px 8px;background:#e7f1e7;color:#1e5823}.mb-needs-review,.mb-stale,.mb-unknown{background:#fff1d2;color:#734a00}.mb-source-meta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 16px;margin:11px 0}.mb-source-meta div{min-width:0}.mb-source-meta dt{font-weight:750;font-size:.82rem}.mb-source-meta dd{margin:1px 0;color:var(--mb-muted);font-size:.88rem;overflow-wrap:anywhere}.mb-source-card p{color:var(--mb-muted);margin:8px 0}.mb-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:13px}.mb-button{min-height:44px;padding:9px 14px;border:1px solid var(--accent-main,#17658c);border-radius:9px;background:var(--accent-main,#17658c);color:#fff;font-weight:750;cursor:pointer}.mb-button.secondary{background:transparent;color:inherit}.mb-button:disabled{opacity:.55;cursor:not-allowed}.mb-status{min-height:25px;color:var(--mb-muted);margin:8px 0}.mb-error{color:#a3241b;font-weight:700}.mb-small{font-size:.84rem;color:var(--mb-muted)}.mb-divider{border:0;border-top:1px solid var(--mb-border);margin:20px 0}.mb-workspace details{margin:10px 0}.mb-workspace summary{font-weight:750;cursor:pointer}.mb-clear{float:right}
      @media(max-width:680px){.mb-form-grid,.mb-path-grid,.mb-date-grid,.mb-source-meta{grid-template-columns:1fr}.mb-source-topline{display:grid}.mb-actions{display:grid}.mb-button{width:100%}.mb-clear{float:none}}
      @media print{.mb-workspace{max-width:none;padding:0}.mb-no-print{display:none!important}.mb-hero,.mb-panel{break-inside:avoid;box-shadow:none}.mb-source-card{break-inside:avoid}}
    `}</style>
  );
}

export default function MaternityBenefitReadinessWorkspace() {
  const [employmentCategory, setEmploymentCategory] = useState('');
  const [stateOrUt, setStateOrUt] = useState('');
  const [dates, setDates] = useState({ ...EMPTY_DATES });
  const [checked, setChecked] = useState({});
  const [notes, setNotes] = useState('');
  const [timelineText, setTimelineText] = useState('');
  const [timelineDate, setTimelineDate] = useState(todayLocal());
  const [timeline, setTimeline] = useState([]);
  const [template, setTemplate] = useState(() => buildEmployerCommunicationTemplate());
  const [status, setStatus] = useState('');
  const [errors, setErrors] = useState({});

  const journey = useMemo(() => getMaternityJourney({ employmentCategory, stateOrUt }), [employmentCategory, stateOrUt]);
  const checklist = employmentCategory ? journey.employment.checklist : MATERNITY_CHECKLISTS.employment;
  const filled = Object.values(checked).filter(Boolean).length;
  const exportText = useMemo(() => buildMaternityJourneyExport({
    employmentCategory,
    stateOrUt,
    dates,
    notes,
    timeline,
    checklist: checked
  }), [employmentCategory, stateOrUt, dates, notes, timeline, checked]);

  function updateDate(field, value) {
    setDates((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function addTimelineEntry() {
    const text = timelineText.trim().replace(/[<>]/g, '');
    if (!text) {
      setStatus('Add a short, non-sensitive event note first.');
      return;
    }
    if (text.length > 240) {
      setStatus('Keep each event note under 240 characters.');
      return;
    }
    setTimeline((current) => [{ id: `${Date.now()}-${current.length}`, date: timelineDate || todayLocal(), text }, ...current]);
    setTimelineText('');
    setStatus('Event added to this page session only.');
  }

  function handleExport() {
    const dateErrors = validateJourneyDates(dates);
    setErrors(dateErrors);
    if (Object.keys(dateErrors).length) {
      setStatus('Correct the highlighted dates before exporting.');
      return;
    }
    saveTextFile('maternity-benefit-preparation.txt', exportText);
    setStatus('A source-linked preparation summary was downloaded to your device.');
  }

  async function copyTemplate() {
    try {
      await navigator.clipboard.writeText(template);
      setStatus('Template copied. Review it and decide what to share.');
    } catch {
      setStatus('Clipboard access is unavailable. Select and copy the template text manually.');
    }
  }

  function clearWorkspace() {
    setEmploymentCategory('');
    setStateOrUt('');
    setDates({ ...EMPTY_DATES });
    setChecked({});
    setNotes('');
    setTimelineText('');
    setTimelineDate(todayLocal());
    setTimeline([]);
    setTemplate(buildEmployerCommunicationTemplate());
    setErrors({});
    setStatus('This page-session workspace has been cleared.');
  }

  return (
    <main className="mb-workspace">
      <MaternityStyles />
      <div className="mb-no-print"><Link className="mb-back" to="/services">← Return to services</Link></div>
      <header className="mb-hero">
        <span className="mb-eyebrow">Maternity benefit and return-to-work planning</span>
        <h1>Maternity Benefit and Workplace Return-to-Work Rights Journey Planner</h1>
        <p>Compare the kind of official route to check, prepare a neutral workplace request, and keep a private chronology of dates you choose to enter.</p>
        <p className="mb-small">Sources last reviewed {MATERNITY_JOURNEY_VERIFIED_AT}. Check each official source for later changes.</p>
      </header>

      <aside className="mb-notice" aria-label="Privacy and limits">
        <strong>Private by default, with no account or upload</strong>
        <p>This page keeps entries in the current browser page session only. It does not save them to browser storage, send them to a server, contact an employer, or submit an application. Leaving or refreshing the page clears the workspace.</p>
        <p>Do not enter pregnancy or medical details, identity numbers, bank information, passwords, OTPs, document contents, or full application reference numbers. Optional notes should stay general.</p>
        <p>Employment protection, public cash schemes, and health services are separate routes. Coverage depends on the employment relationship, applicable rules, jurisdiction, and facts. This planner does not decide eligibility, entitlement, or outcome.</p>
      </aside>

      <section className="mb-panel" aria-labelledby="mb-route-heading">
        <div className="mb-section-heading">
          <span className="mb-eyebrow">Step 1</span>
          <h2 id="mb-route-heading">Choose a broad planning route</h2>
          <p>These categories help organize source links. They are not legal classifications or eligibility questions.</p>
        </div>
        <div className="mb-form-grid">
          <label className="mb-field" htmlFor="employment-category">
            Employment category
            <select id="employment-category" value={employmentCategory} onChange={(event) => {
              setEmploymentCategory(event.target.value);
              setChecked({});
            }}>
              <option value="">Choose a broad category</option>
              {EMPLOYMENT_CATEGORIES.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}
            </select>
          </label>
          <label className="mb-field" htmlFor="state-ut">
            State or Union Territory
            <select id="state-ut" value={stateOrUt} onChange={(event) => setStateOrUt(event.target.value)}>
              <option value="">Choose a State or Union Territory</option>
              {MATERNITY_STATES_AND_UTS.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
        </div>
        <p className="mb-status" role="status" aria-live="polite">{journey.stateContext.message}</p>
      </section>

      <section className="mb-panel" aria-labelledby="mb-pathways-heading">
        <div className="mb-section-heading">
          <span className="mb-eyebrow">Step 2</span>
          <h2 id="mb-pathways-heading">Keep workplace rules separate from public schemes</h2>
          <p>Formal and informal work can involve different offices and processes. A source link is a starting point for confirmation, not an individual decision.</p>
        </div>
        <div className="mb-path-grid">
          <article className="mb-path-card">
            <span className="mb-tag">Employment protection or service rules</span>
            <h3>{journey.employment.heading}</h3>
            <p>{journey.employment.text}</p>
            <p className="mb-small">Check the employer, applicable law or service rules, ESI context where relevant, and the current workplace process.</p>
          </article>
          <article className="mb-path-card">
            <span className="mb-tag">Public scheme or health-service route</span>
            <h3>State-aware scheme confirmation</h3>
            <p>PMMVY and public health scheme pages explain official routes. State implementation, eligibility, evidence, and current process must be confirmed with the responsible office.</p>
            <p className="mb-small">The planner does not infer a benefit amount, deadline, approval, or personal eligibility.</p>
          </article>
        </div>
        {(stateOrUt === 'Telangana' || stateOrUt === 'Odisha') && (
          <div className="mb-notice" role="note">
            <strong>State information needs confirmation</strong>
            <p>{journey.stateContext.message}</p>
            <p>The older Telangana district page below is retained as historical context only; it is not evidence that a scheme is currently active.</p>
          </div>
        )}
      </section>

      <section className="mb-panel" aria-labelledby="mb-worker-comparison-heading">
        <div className="mb-section-heading">
          <span className="mb-eyebrow">Plain-language comparison</span>
          <h2 id="mb-worker-comparison-heading">Where formal and informal work routes may differ</h2>
          <p>These are starting points for finding the responsible office. They do not establish coverage or a right to a benefit.</p>
        </div>
        <div className="mb-path-grid">
          <article className="mb-path-card">
            <h3>Employee or formal workplace route</h3>
            <p>Ask the employer which current employment law or service rule applies. If ESI may apply, check insured status and procedure with ESIC as well. The relevant establishment and facts matter.</p>
          </article>
          <article className="mb-path-card">
            <h3>Informal, self-employed, or gig work route</h3>
            <p>Check current State or Union Territory scheme arrangements and public health services with the responsible government office. A scheme listing does not confirm personal eligibility or payment.</p>
          </article>
        </div>
      </section>

      <section className="mb-panel" aria-labelledby="mb-checklist-heading">
        <div className="mb-section-heading">
          <span className="mb-eyebrow">Step 3</span>
          <h2 id="mb-checklist-heading">Preparation checklist</h2>
          <p>Ask the responsible office for its current evidence list. No document needs to be uploaded here.</p>
        </div>
        <Checklist items={checklist} checked={checked} onToggle={(index) => setChecked((current) => ({ ...current, [index]: !current[index] }))} />
        <p className="mb-small" aria-live="polite">{filled} checklist item{filled === 1 ? '' : 's'} marked complete in this page session.</p>
      </section>

      <section className="mb-panel" aria-labelledby="mb-dates-heading">
        <div className="mb-section-heading">
          <span className="mb-eyebrow">Step 4</span>
          <h2 id="mb-dates-heading">Track dates and follow-up</h2>
          <p>Only enter dates useful to you. Dates entered here are user-provided and do not establish a legal deadline or prove submission.</p>
        </div>
        <div className="mb-date-grid">
          {[
            ['application', 'Application or request date'],
            ['employerResponse', 'Employer or office response date'],
            ['grievance', 'Grievance or review request date']
          ].map(([field, label]) => (
            <label className="mb-field" htmlFor={`mb-date-${field}`} key={field}>
              {label}
              <input id={`mb-date-${field}`} type="date" value={dates[field]} onChange={(event) => updateDate(field, event.target.value)} aria-invalid={Boolean(errors[field])} aria-describedby={errors[field] ? `mb-error-${field}` : undefined} />
              {errors[field] && <span className="mb-error" id={`mb-error-${field}`} role="alert">{errors[field]}</span>}
            </label>
          ))}
        </div>
        <div className="mb-form-grid" style={{ marginTop: 15 }}>
          <label className="mb-field" htmlFor="mb-timeline-date">
            Event date
            <input id="mb-timeline-date" type="date" value={timelineDate} onChange={(event) => setTimelineDate(event.target.value)} />
          </label>
          <label className="mb-field" htmlFor="mb-timeline-note">
            Short, non-sensitive event note
            <input id="mb-timeline-note" type="text" maxLength="240" value={timelineText} onChange={(event) => setTimelineText(event.target.value)} placeholder="For example: asked the office for its current checklist" />
            <span className="mb-help">Do not enter health details, identity numbers, account information, or full reference numbers.</span>
          </label>
        </div>
        <div className="mb-actions mb-no-print"><button className="mb-button secondary" type="button" onClick={addTimelineEntry}>Add event to session log</button></div>
        {timeline.length > 0 ? (
          <ol className="mb-timeline" aria-label="User-entered follow-up chronology">
            {timeline.map((entry) => <li key={entry.id}><strong>{entry.date}</strong><p>{entry.text}</p></li>)}
          </ol>
        ) : <p className="mb-small">No events added. You can leave this section blank.</p>}
      </section>

      <section className="mb-panel" aria-labelledby="mb-template-heading">
        <div className="mb-section-heading">
          <span className="mb-eyebrow">Optional communication aid</span>
          <h2 id="mb-template-heading">Neutral employer or office request</h2>
          <p>Edit the wording before copying or sharing it. The template asks for the applicable process and does not assert an entitlement.</p>
        </div>
        <label className="mb-field" htmlFor="mb-template">Editable message draft<textarea className="mb-template" id="mb-template" value={template} onChange={(event) => setTemplate(event.target.value)} /></label>
        <div className="mb-actions mb-no-print"><button className="mb-button secondary" type="button" onClick={copyTemplate}>Copy draft</button></div>
      </section>

      <section className="mb-panel" aria-labelledby="mb-notes-heading">
        <div className="mb-section-heading">
          <span className="mb-eyebrow">Optional private note</span>
          <h2 id="mb-notes-heading">Keep a general reminder</h2>
          <p>Notes stay in this page session and are included only if you choose to export. Avoid medical, pregnancy, identity, financial, or detailed case information.</p>
        </div>
        <label className="mb-field" htmlFor="mb-private-note">General note<textarea id="mb-private-note" maxLength="500" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="For example: ask the office which form version is current" /></label>
        <span className="mb-help">{notes.length}/500 characters</span>
      </section>

      <section className="mb-panel" aria-labelledby="mb-sources-heading">
        <div className="mb-section-heading">
          <span className="mb-eyebrow">Source provenance</span>
          <h2 id="mb-sources-heading">Official sources for this route</h2>
          <p>Each record identifies its issuer, jurisdiction, publication or effective date when available, and the date this guide last checked it. A page being reachable does not confirm that a rule is current.</p>
        </div>
        <ul className="mb-source-list">
          {journey.sources.map((source) => <SourceCard key={source.id} source={source} />)}
        </ul>
        <details>
          <summary>View all tracked source records</summary>
          <ul className="mb-source-list" style={{ marginTop: 10 }}>
            {MATERNITY_SOURCES.filter((source) => !journey.sources.some((visible) => visible.id === source.id)).map((source) => <SourceCard key={source.id} source={source} />)}
          </ul>
        </details>
      </section>

      <section className="mb-panel" aria-labelledby="mb-export-heading">
        <div className="mb-section-heading">
          <span className="mb-eyebrow">User-controlled next step</span>
          <h2 id="mb-export-heading">Export or clear your preparation notes</h2>
          <p>Export is initiated by you. Review the downloaded text before sharing it; source links and verification dates are included.</p>
        </div>
        <div className="mb-actions mb-no-print">
          <button className="mb-button" type="button" onClick={handleExport}>Download source-linked summary</button>
          <button className="mb-button secondary" type="button" onClick={() => window.print()}>Print checklist</button>
          <button className="mb-button secondary" type="button" onClick={clearWorkspace}>Clear page session</button>
        </div>
        <p className="mb-status" role="status" aria-live="polite">{status}</p>
        <p className="mb-small">Official authorities make decisions. This planner does not file applications, determine legal rights, or promise benefits or workplace outcomes.</p>
      </section>
    </main>
  );
}
