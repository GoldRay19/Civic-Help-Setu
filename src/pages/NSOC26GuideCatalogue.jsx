import InspectionIndex from '../features/slaughterhouse/InspectionIndex';
import { useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import NSOC26GuideWorkflow from '../components/NSOC26GuideWorkflow';
import { Link, useParams } from 'react-router-dom';

const GUIDE_MODULES = import.meta.glob(['../data/nsoc26-guides/*.js', '!../data/nsoc26-guides/*.test.js'], { eager: true, import: 'default' });
const GUIDES = Object.values(GUIDE_MODULES)
  .filter((guide) => guide && typeof guide === 'object' && guide.id && guide.title)
  .map((guide) => ({
    ...guide,
    checklist: Array.isArray(guide.checklist) ? guide.checklist : [],
    steps: Array.isArray(guide.steps) ? guide.steps : [],
    scenarios: Array.isArray(guide.scenarios) ? guide.scenarios : [],
    sourceHints: Array.isArray(guide.sourceHints) ? guide.sourceHints : [],
  }))
  .sort((a, b) => String(b.id).localeCompare(String(a.id), undefined, { numeric: true }));

function isHttpUrl(value) {
  try { const url = new URL(value); return url.protocol === 'https:' || url.protocol === 'http:'; }
  catch { return false; }
}

function downloadText(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function publicText(value = '') {
  return String(value)
    .replace(/^\s*\[NSOC26\]\[level\d+\]\[feature\]\s*/i, '')
    .replace(/\[NSOC26\]/gi, '')
    .replace(/\[level\s*\d+\]/gi, '')
    .replace(/\bNSOC26\b/gi, '')
    .replace(/\bLevel\s*[123]\b/gi, '')
    .replace(/\bIssue\s*#?\d+\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getPublicGuideName(guide) {
  return publicText(guide.title);
}

function GuideCard({ guide }) {
  return <article className="ng-card">
    <div className="ng-card-top"><span className="ng-card-icon" aria-hidden="true">✦</span><span className="ng-tag">Public service guide</span></div>
    <h2><Link to={`/nsoc26-guides/${guide.id}`}>{getPublicGuideName(guide)}</Link></h2>
    <p>{publicText(guide.summary || 'A practical guide to prepare your next step with the responsible public authority.')}</p>
    {guide.focus && <p className="ng-muted">{publicText(guide.focus)}</p>}
    <div className="ng-card-footer"><span>{guide.workspace ? 'Interactive workspace' : `${guide.workflow?.fields?.length || 0} interactive fields`}</span><Link className="ng-link" to={`/nsoc26-guides/${guide.id}`}>Explore guide <span aria-hidden="true">→</span></Link></div>
  </article>;
}

const WORKBENCH_PAGES = import.meta.glob('../components/civic-workbenches/*.jsx', { eager: true });
const FEATURE_PAGES = import.meta.glob('../components/nsoc26-guides/*.jsx', { eager: true });

function GuideDetail({ guide }) {
  const WorkbenchPage = guide.pageComponent ? WORKBENCH_PAGES[`../components/civic-workbenches/${guide.pageComponent}.jsx`]?.default : null;
  if (WorkbenchPage) return <WorkbenchPage guide={guide} />;
  const FeaturePage = guide.pageComponent ? FEATURE_PAGES[`../components/nsoc26-guides/${guide.pageComponent}.jsx`]?.default : null;
  if (FeaturePage) return <FeaturePage guide={guide} />;
  return <GenericGuideDetail guide={guide} />;
}

function GenericGuideDetail({ guide }) {
  const [done, setDone] = useState({});
  const [jurisdiction, setJurisdiction] = useState('');
  const [authority, setAuthority] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [publicationDate, setPublicationDate] = useState('');
  const [{ checkedDate, reviewedAt }, setReview] = useState({ checkedDate: '', reviewedAt: 0 });
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState('');
  const completed = (guide.checklist || []).filter((item) => done[item.id]).length;
  const percent = Math.round((completed / Math.max(guide.checklist?.length || 0, 1)) * 100);
  const sourceValid = isHttpUrl(sourceUrl);
  const qrDataUrl = useMemo(() => {
    if (!sourceValid) return '';
    try { const code = qrcode(0, 'M'); code.addData(sourceUrl); code.make(); return code.createDataURL(5, 4); }
    catch { return ''; }
  }, [sourceUrl, sourceValid]);
  const checkedAge = checkedDate ? (reviewedAt - new Date(checkedDate + 'T00:00:00').getTime()) / 86400000 : Infinity;
  const sourceStatus = !sourceUrl ? 'No source entered' : !sourceValid ? 'Enter a valid http(s) URL' : !checkedDate ? 'Not verified' : checkedAge > 30 ? 'Re-check: older than 30 days' : 'Date recorded — independently verify before relying on it';

  const preparationNote = useMemo(() => [
    getPublicGuideName(guide),
    'Jurisdiction: ' + (jurisdiction || 'Not specified'),
    'Responsible authority: ' + (authority || 'To be confirmed from official sources'),
    'Official source: ' + (sourceUrl || 'Not supplied'),
    'Publication date: ' + (publicationDate || 'Not supplied'),
    'Last checked: ' + (checkedDate || 'Not supplied'),
    '',
    'Completed preparation items:',
    ...(guide.checklist || []).filter((item) => done[item.id]).map((item) => '- ' + item.label),
    '',
    'Private notes (review before sharing):',
    notes || 'None',
    '',
    'This is a citizen-prepared note, not an official application or status record.'
  ].join('\n'), [guide, jurisdiction, authority, sourceUrl, publicationDate, checkedDate, done, notes]);

  async function copyNote() {
    try {
      await navigator.clipboard.writeText(preparationNote);
      setMessage('Preparation note copied.');
    } catch {
      setMessage('Clipboard unavailable. Use Download note instead.');
    }
  }

  if (guide.workspace) {
    const Workspace = guide.workspace;
    return <div className="ng-detail">
      <div className="ng-back"><Link to="/nsoc26-guides">← All service guides</Link></div>
      <header className="ng-hero"><span className="ng-tag">Civic service guide</span><h1>{getPublicGuideName(guide)}</h1><p>{publicText(guide.summary)}</p></header>
      <Workspace />
    </div>;
  }

  return <div className="ng-detail">
    <div className="ng-back"><Link to="/nsoc26-guides">← All service guides</Link></div>
    <header className="ng-hero">
      <span className="ng-tag">Civic service guide</span>
      <h1>{getPublicGuideName(guide)}</h1>
      <p>{publicText(guide.summary || 'Use this guide to understand the usual steps, prepare relevant information and find the appropriate official service channel for your area.')}</p>
      {guide.focus && <p className="ng-hero-focus">{publicText(guide.focus)}</p>}
      <div className="ng-hero-meta"><span>Step-by-step guidance</span><span>Interactive checklist</span><span>Source verification</span></div>
    </header>

    <section className="ng-notice" role="note">
      <strong>Jurisdiction and accuracy:</strong> {publicText(guide.jurisdictionNote)} Requirements, fees, deadlines, forms and competent offices can differ by State/UT and local authority. This guide is a preparation aid, not a live government service or legal determination.
    </section>

    {guide.id === 'municipal-slaughterhouse-inspection-notice-directory' && <InspectionIndex />}

    {guide.workflow && <NSOC26GuideWorkflow guide={guide} />}

    {guide.checklist?.length > 0 && <section className="ng-panel">
      <div className="ng-panel-head"><div><h2>Preparation checklist</h2><p className="ng-muted">Tick items as you complete them. Progress remains in this page session only.</p></div><strong>{completed}/{guide.checklist.length} · {percent}%</strong></div>
      <div className="ng-progress" role="progressbar" aria-label="Checklist completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow={percent}><span style={{ width: percent + '%' }} /></div>
      <div className="ng-checklist">
        {guide.checklist.map((item) => <label className="ng-check" key={item.id}>
          <input type="checkbox" checked={Boolean(done[item.id])} onChange={(event) => setDone((current) => ({ ...current, [item.id]: event.target.checked }))} />
          <span><strong>{publicText(item.label)}</strong><small>{publicText(item.detail)}</small></span>
        </label>)}
      </div>
    </section>}

    <section className="ng-panel">
      <h2>Suggested service journey</h2>
      <ol className="ng-steps">{guide.steps.map((step, index) => <li key={publicText(step.title)}>
        <span className="ng-step-number">{index + 1}</span>
        <div><h3>{publicText(step.title)}</h3><p>{publicText(step.detail)}</p></div>
      </li>)}</ol>
    </section>

    <section className="ng-panel">
      <h2>Common situations and next steps</h2>
      <div className="ng-scenarios">{guide.scenarios.map((scenario) => <article className="ng-scenario" key={publicText(scenario.title)}>
        <h3>{publicText(scenario.title)}</h3><p>{publicText(scenario.response)}</p>
      </article>)}</div>
    </section>

    <section className="ng-panel">
      <h2>Verify the official source for your area</h2>
      <p className="ng-muted">Start with the responsible State/UT department, municipal or district authority, and the official service portal. The links below are discovery starting points, not confirmation that a particular local service is available.</p>
      <ul className="ng-sources">
        <li><a href="https://services.india.gov.in/" target="_blank" rel="noreferrer">National Government Services Portal</a> — discover government services and the responsible department.</li>
        <li><a href="https://www.india.gov.in/" target="_blank" rel="noreferrer">National Portal of India</a> — locate official ministry and State/UT websites.</li>
        <li><a href="https://pgportal.gov.in/" target="_blank" rel="noreferrer">CPGRAMS</a> — central public grievance channel; use only where the matter falls within its scope.</li>
        {guide.sourceHints.map((hint) => <li key={hint}>{publicText(hint)}</li>)}
      </ul>
      <div className="ng-fields">
        <label>State / UT / district<input value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)} placeholder="Enter the relevant jurisdiction" /></label>
        <label>Responsible office / authority<input value={authority} onChange={(e) => setAuthority(e.target.value)} placeholder="Confirm from an official source" /></label>
        <label>Official source URL<input type="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://..." /></label>
        <label>Source publication / update date<input type="date" value={publicationDate} onChange={(e) => setPublicationDate(e.target.value)} /></label>
        <label>Last checked date<input type="date" value={checkedDate} onChange={(e) => setReview({ checkedDate: e.target.value, reviewedAt: Date.now() })} /></label>
      </div>
      <p className="ng-status" aria-live="polite">{sourceStatus}</p>
      {sourceValid && <p><a href={sourceUrl} target="_blank" rel="noreferrer">Open entered source in a new tab</a></p>}
      {qrDataUrl && <div className="ng-qr-card"><div><strong>QR shortcut to the official source</strong><p className="ng-muted">Scan to open the URL entered above. Verify that it belongs to the responsible authority before relying on it.</p><a href={qrDataUrl} download="official-source-qr.png" className="ng-qr-download">Download QR code</a></div><img src={qrDataUrl} alt="QR code for the entered official source URL" loading="lazy" /></div>}
    </section>

    <section className="ng-panel">
      <h2>Private preparation notes</h2>
      <label className="ng-notes">Notes (do not enter Aadhaar numbers, OTPs, passwords, bank details or other sensitive identifiers)<textarea value={notes} maxLength={1200} onChange={(e) => setNotes(e.target.value)} placeholder="Record questions to ask the office, missing documents, or follow-up dates." /></label>
      <div className="ng-actions">
        <button type="button" onClick={copyNote}>Copy preparation note</button>
        <button type="button" className="ng-secondary" onClick={() => downloadText(`nsoc26-guide-checklist.txt`, preparationNote)}>Download note</button>
      </div>
      <p className="ng-muted" aria-live="polite">{message}</p>
      <p className="ng-privacy">Privacy: entries stay in this browser page session and are not sent to Civic Help Setu. Clear the fields before leaving a shared device. Do not upload or publish private records.</p>
    </section>
  </div>;
}

export default function NSOC26GuideCatalogue() {
  const { issueId } = useParams();
  const [query, setQuery] = useState('');
  const selected = issueId ? GUIDES.find((guide) => String(guide.id) === String(issueId)) : null;
  const visible = useMemo(() => GUIDES.filter((guide) => getPublicGuideName(guide).toLowerCase().includes(query.toLowerCase())), [query]);
  return <main className="ng-page">
    <style>{`
      .ng-page{max-width:1120px;margin:0 auto;padding:clamp(16px,3vw,34px);color:var(--text-primary,#172033);line-height:1.55}.ng-page *{box-sizing:border-box}.ng-hero{padding:clamp(22px,4vw,36px);border-radius:18px;background:var(--surface-elevated,#edf5fa);border:1px solid var(--border-main,#d6e2ea);margin:16px 0 20px}.ng-hero h1{font-size:clamp(1.55rem,4vw,2.35rem);line-height:1.2;margin:12px 0}.ng-hero p{max-width:780px;margin:8px 0}.ng-focus,.ng-muted{color:var(--text-secondary,#5b6875);font-size:.92rem}.ng-tag{display:inline-flex;border-radius:99px;padding:4px 10px;background:var(--surface-card,#fff);border:1px solid var(--border-main,#d6e2ea);font-size:.78rem;font-weight:700}.ng-notice{padding:15px 17px;margin:18px 0;border-left:4px solid #b7791f;border-radius:8px;background:var(--surface-card,#fff);border-top:1px solid var(--border-main,#ddd);border-right:1px solid var(--border-main,#ddd);border-bottom:1px solid var(--border-main,#ddd)}.ng-toolbar{display:flex;gap:12px;align-items:center;margin:20px 0}.ng-toolbar input{flex:1;min-height:46px}.ng-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:15px}.ng-card,.ng-panel{background:var(--surface-card,#fff);border:1px solid var(--border-main,#dce3e9);border-radius:13px;padding:19px;margin:15px 0}.ng-card h2{font-size:1.08rem;line-height:1.35;margin:12px 0 8px}.ng-card h2 a,.ng-link,.ng-back a{color:var(--link,#17658c);text-decoration:underline;text-underline-offset:3px}.ng-card p{margin:7px 0}.ng-card-top{display:flex;align-items:center;gap:9px}.ng-card-icon{display:grid;place-items:center;width:34px;height:34px;border-radius:11px;background:var(--surface-muted,#edf3f6);color:var(--accent,#17658c);font-size:1.1rem}.ng-card-footer{display:flex;align-items:center;justify-content:space-between;gap:12px;border-top:1px solid var(--border-main,#e0e5e9);padding-top:13px;margin-top:14px;font-size:.82rem;color:var(--text-secondary,#5b6875)}.ng-link{font-weight:700}.ng-back{margin:8px 0}.ng-panel h2{font-size:1.18rem;margin:0 0 12px}.ng-panel-head{display:flex;justify-content:space-between;gap:16px;align-items:flex-start}.ng-progress{height:9px;background:var(--surface-muted,#e6ebef);border-radius:99px;overflow:hidden;margin:12px 0 18px}.ng-progress span{display:block;height:100%;background:var(--accent,#17658c);border-radius:99px}.ng-checklist{display:grid;gap:12px}.ng-check{display:flex;gap:11px;align-items:flex-start;padding:11px;border:1px solid var(--border-main,#e0e5e9);border-radius:9px}.ng-check input{width:18px;height:18px;margin-top:3px;flex:none}.ng-check span{display:grid;gap:3px}.ng-check small{color:var(--text-secondary,#5b6875)}.ng-steps{list-style:none;padding:0;display:grid;gap:14px}.ng-steps li{display:grid;grid-template-columns:34px 1fr;gap:12px;align-items:start}.ng-step-number{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--surface-muted,#e8eef2);font-weight:800}.ng-steps h3,.ng-scenario h3{font-size:1rem;margin:0 0 4px}.ng-steps p,.ng-scenario p{margin:0;color:var(--text-secondary,#5b6875)}.ng-scenarios{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:12px}.ng-scenario{padding:14px;border:1px solid var(--border-main,#dce3e9);border-radius:10px}.ng-qr-card{display:flex;align-items:center;justify-content:space-between;gap:18px;margin-top:16px;padding:16px;border:1px solid var(--border-main,#dce3e9);border-radius:14px;background:var(--surface-muted,#f5f8fa)}.ng-qr-card>div{min-width:0}.ng-qr-card img{width:132px;height:132px;object-fit:contain;background:#fff;border:8px solid #fff;border-radius:10px;flex:none}.ng-qr-download{display:inline-flex;margin-top:8px;font-weight:750;color:var(--link,#17658c);text-underline-offset:3px}@media(max-width:480px){.ng-qr-card{align-items:flex-start;flex-direction:column}.ng-qr-card img{width:116px;height:116px}}.ng-sources{padding-left:22px}.ng-sources li{margin:8px 0}.ng-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:16px}.ng-fields label,.ng-notes{display:grid;gap:6px;font-weight:650;font-size:.9rem}.ng-fields input,.ng-toolbar input,.ng-notes textarea{width:100%;min-height:44px;padding:10px;border:1px solid var(--border-main,#aebbc8);border-radius:8px;background:var(--surface-card,#fff);color:inherit;font:inherit}.ng-notes textarea{min-height:100px;resize:vertical}.ng-status{padding:9px 12px;border-radius:8px;background:var(--surface-muted,#f1f4f6);font-size:.9rem}.ng-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}.ng-actions button{min-height:44px;padding:10px 15px;border:1px solid var(--accent,#17658c);border-radius:8px;background:var(--accent,#17658c);color:white;font-weight:700;cursor:pointer}.ng-actions .ng-secondary{background:transparent;color:var(--text-primary,#172033)}.ng-privacy{font-size:.85rem;color:var(--text-secondary,#5b6875)}.ng-page :focus-visible{outline:3px solid #d89a27;outline-offset:3px}@media(max-width:650px){.ng-fields{grid-template-columns:1fr}.ng-panel-head{display:block}.ng-toolbar{display:block}.ng-toolbar input{margin-top:8px}}
    `}</style>
    {selected ? <GuideDetail guide={selected} /> : <>
      <header className="ng-hero"><span className="ng-tag">Civic Help Setu</span><h1>Guide</h1><p>Practical, jurisdiction-aware preparation workspaces for civic services. Choose a guide to see the steps, checklist, source-verification fields and safe follow-up prompts.</p><p className="ng-focus">Information is not a substitute for the latest official notice. No application is submitted and no live service availability is claimed.</p></header>
      <div className="ng-toolbar"><label htmlFor="ng-search">Find a guide</label><input id="ng-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by service or keyword" /></div>
      <p className="ng-muted" aria-live="polite">Showing {visible.length} of {GUIDES.length} guides.</p>
      {visible.length ? <div className="ng-grid">{visible.map((guide) => <GuideCard key={guide.id} guide={guide} />)}</div> : <section className="ng-panel"><h2>No matching guide</h2><p>Try a shorter search term or clear the search field.</p></section>}
    </>}
  </main>;
}