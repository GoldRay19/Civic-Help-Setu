import { useMemo, useState } from 'react';
import { BookOpen, CalendarCheck, CheckCircle2, FileText, Info, Library, Search, ShieldCheck, Volume2 } from 'lucide-react';
import {
  ACCESSIBLE_FORMATS,
  buildLibraryVisitChecklist,
  createCatalogueCorrection,
  createCatalogueRecord,
  createLibraryRecord,
  createTitleRequestDraft,
  evaluateMembershipRule,
  filterCatalogue,
  getCatalogueFreshness,
  MEMBERSHIP_TYPES,
  readLibraryWorkspace,
  writeLibraryWorkspace,
} from './libraryAccessService';
import './PublicLibraryAccessGuide.css';

function Field({ label, children }) {
  return <label className="pla-field"><span>{label}</span>{children}</label>;
}

function LibraryForm({ onSave, onCancel }) {
  const [name, setName] = useState('');
  const [authority, setAuthority] = useState('');
  const [locality, setLocality] = useState('');
  const [membershipType, setMembershipType] = useState('unknown');
  const [proof, setProof] = useState('');
  const [fee, setFee] = useState('');
  const [renewalRule, setRenewalRule] = useState('Not published — confirm with library');
  const [accessibleServices, setAccessibleServices] = useState([]);
  const [url, setUrl] = useState('');
  const [checkedAt, setCheckedAt] = useState('');
  const [error, setError] = useState('');
  const toggle = (value) => setAccessibleServices((current) => current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  const submit = (event) => {
    event.preventDefault();
    const hasSource = Boolean(url || checkedAt);
    const result = createLibraryRecord({
      name, authority, locality, membershipType, proof, fee, renewalRule, accessibleServices,
      source: hasSource ? { authority, url, checkedAt } : null,
    });
    if (!result.ok) { setError(result.errors.join(' ')); return; }
    onSave(result.library);
  };
  return (
    <form className="pla-form" onSubmit={submit}>
      <div className="pla-heading"><div><small>Library authority record</small><h3>Add a public library / branch</h3></div><button type="button" className="pla-secondary" onClick={onCancel}>Close</button></div>
      <p className="pla-warning">This is a local candidate record, not an official library listing. Membership rules and fees remain unverified without a current authority source.</p>
      <div className="pla-form-grid">
        <Field label="Library / branch name"><input value={name} onChange={(event) => setName(event.target.value)} required maxLength={120}/></Field>
        <Field label="Library authority"><input value={authority} onChange={(event) => setAuthority(event.target.value)} required maxLength={120}/></Field>
        <Field label="City / district"><input value={locality} onChange={(event) => setLocality(event.target.value)} required maxLength={100}/></Field>
        <Field label="Membership category"><select value={membershipType} onChange={(event) => setMembershipType(event.target.value)}>{MEMBERSHIP_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field>
        <Field label="Required proof (as published)"><input value={proof} onChange={(event) => setProof(event.target.value)} maxLength={300}/></Field>
        <Field label="Membership fee (as published)"><input value={fee} onChange={(event) => setFee(event.target.value)} maxLength={100}/></Field>
        <Field label="Renewal / borrowing rule"><textarea value={renewalRule} onChange={(event) => setRenewalRule(event.target.value)} maxLength={300} rows={2}/></Field>
      </div>
      <fieldset><legend>Accessible formats / services (as published)</legend><div className="pla-check-grid">{ACCESSIBLE_FORMATS.map((item) => <label key={item.value}><input type="checkbox" checked={accessibleServices.includes(item.value)} onChange={() => toggle(item.value)}/><span>{item.label}</span></label>)}</div></fieldset>
      <div className="pla-form-grid">
        <Field label="Official source URL"><input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://"/></Field>
        <Field label="Last checked"><input type="date" value={checkedAt} onChange={(event) => setCheckedAt(event.target.value)}/></Field>
      </div>
      {error && <p className="pla-error" role="alert">{error}</p>}
      <button type="submit">Save local library record</button>
    </form>
  );
}

function CatalogueForm({ libraries, onSave, onCancel }) {
  const [libraryId, setLibraryId] = useState(libraries[0]?.id || '');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [format, setFormat] = useState('large-print');
  const [availability, setAvailability] = useState('unknown');
  const [catalogueCheckedAt, setCatalogueCheckedAt] = useState(new Date().toISOString().slice(0, 10));
  const [authority, setAuthority] = useState('');
  const [url, setUrl] = useState('');
  const [checkedAt, setCheckedAt] = useState('');
  const [error, setError] = useState('');
  const submit = (event) => {
    event.preventDefault();
    const result = createCatalogueRecord({
      libraryId, title, author, format, availability, catalogueCheckedAt,
      source: url ? { authority, url, checkedAt } : null,
    });
    if (!result.ok) { setError(result.errors.join(' ')); return; }
    onSave(result.record);
  };
  return (
    <form className="pla-form" onSubmit={submit}>
      <div className="pla-heading"><div><small>Catalogue record</small><h3>Add accessible-format availability</h3></div><button type="button" className="pla-secondary" onClick={onCancel}>Close</button></div>
      <p className="pla-warning">Availability is only a catalogue snapshot. It does not reserve a copy or confirm that the item is still on the shelf.</p>
      <div className="pla-form-grid">
        <Field label="Library"><select value={libraryId} onChange={(event) => setLibraryId(event.target.value)}>{libraries.map((library) => <option key={library.id} value={library.id}>{library.name}</option>)}</select></Field>
        <Field label="Title"><input value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={180}/></Field>
        <Field label="Author (optional)"><input value={author} onChange={(event) => setAuthor(event.target.value)} maxLength={120}/></Field>
        <Field label="Format"><select value={format} onChange={(event) => setFormat(event.target.value)}>{ACCESSIBLE_FORMATS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field>
        <Field label="Catalogue availability"><select value={availability} onChange={(event) => setAvailability(event.target.value)}><option value="unknown">Unknown</option><option value="available">Listed available</option><option value="unavailable">Listed unavailable</option></select></Field>
        <Field label="Catalogue checked date"><input type="date" value={catalogueCheckedAt} onChange={(event) => setCatalogueCheckedAt(event.target.value)}/></Field>
        <Field label="Catalogue authority"><input value={authority} onChange={(event) => setAuthority(event.target.value)} maxLength={120}/></Field>
        <Field label="Catalogue source URL"><input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://"/></Field>
        <Field label="Source last checked"><input type="date" value={checkedAt} onChange={(event) => setCheckedAt(event.target.value)}/></Field>
      </div>
      {error && <p className="pla-error" role="alert">{error}</p>}
      <button type="submit">Save local catalogue record</button>
    </form>
  );
}

export default function PublicLibraryAccessGuide() {
  const [workspace, setWorkspace] = useState(() => readLibraryWorkspace());
  const [panel, setPanel] = useState('');
  const [query, setQuery] = useState('');
  const [format, setFormat] = useState('');
  const [availability, setAvailability] = useState('');
  const [requestLibrary, setRequestLibrary] = useState('');
  const [requestTitle, setRequestTitle] = useState('');
  const [preferredFormat, setPreferredFormat] = useState('unknown');
  const [question, setQuestion] = useState('');
  const [requestDraft, setRequestDraft] = useState(null);
  const [correctionRecord, setCorrectionRecord] = useState('');
  const [correctionReason, setCorrectionReason] = useState('wrong-availability');
  const [correctionDetails, setCorrectionDetails] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const catalogue = useMemo(() => filterCatalogue(workspace.catalogue, { query, format, availability }), [workspace.catalogue, query, format, availability]);

  const persist = (next, message) => {
    setWorkspace(next);
    const result = writeLibraryWorkspace(next);
    setError(result.ok ? '' : result.message);
    setNotice(message);
  };

  const saveLibrary = (library) => {
    persist({ ...workspace, libraries: [library, ...workspace.libraries] }, 'Library record saved locally as a community-entered candidate.');
    setPanel('');
  };

  const saveCatalogue = (record) => {
    persist({ ...workspace, catalogue: [record, ...workspace.catalogue] }, 'Catalogue record saved locally and marked pending review.');
    setPanel('');
  };

  const saveCorrection = (event) => {
    event.preventDefault();
    const result = createCatalogueCorrection({ catalogueRecordId: correctionRecord, reason: correctionReason, details: correctionDetails });
    if (!result.ok) { setError(result.error); return; }
    persist({ ...workspace, corrections: [result.correction, ...workspace.corrections] }, 'Correction saved locally as pending review.');
    setPanel('');
    setCorrectionDetails('');
  };

  const makeRequestDraft = (event) => {
    event.preventDefault();
    const result = createTitleRequestDraft({ libraryId: requestLibrary, title: requestTitle, preferredFormat, question });
    if (!result.ok) { setError(result.error); return; }
    setRequestDraft(result.draft);
    setError('');
    setNotice('Request draft created in memory only. It has not been saved or sent to the library.');
  };

  const copyRequest = async () => {
    if (!requestDraft) return;
    try {
      await navigator.clipboard.writeText([
        'Library title / accessible format request',
        'Title: ' + requestDraft.title,
        'Preferred format: ' + requestDraft.preferredFormat,
        'Question: ' + requestDraft.question,
      ].join('\n'));
      setNotice('Request draft copied. Submit it through the library authority’s official channel.');
    } catch {
      setError('Clipboard access is unavailable. Copy the draft text manually.');
    }
  };

  const printChecklist = () => {
    const text = buildLibraryVisitChecklist().map((item) => '[ ] ' + item).join('\n');
    const popup = window.open('', '_blank', 'noopener,noreferrer');
    if (!popup) { setError('The print window was blocked. Use the browser print command instead.'); return; }
    popup.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Library visit checklist</title><style>body{font:16px system-ui;max-width:760px;margin:3rem auto;padding:0 1rem;line-height:1.6}</style></head><body><h1>Public library visit checklist</h1><pre>' + text.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character]) + '</pre><script>window.print()<\/script></body></html>');
    popup.document.close();
  };

  return (
    <main className="pla-page">
      <header className="pla-hero"><small>NSOC26 · Public library services</small><h1>Public-Library Membership, Accessible Collection and Book-Request Guide</h1><p>Review membership information, discover accessible formats and prepare title requests without storing an individual's reading history.</p><div className="pla-warning"><Info size={18} aria-hidden="true"/><span>No live library authority or catalogue feed is connected. The workspace starts empty; community-entered library and catalogue records are not official listings.</span></div></header>

      <section className="pla-panel" aria-labelledby="pla-membership-title">
        <div className="pla-heading"><div><small>Authority-aware membership guide</small><h2 id="pla-membership-title">Library membership rules</h2></div><Library size={22} aria-hidden="true"/></div>
        <p className="pla-muted">Membership categories, proof, fees, borrowing periods and renewal rules differ by library authority. Confirm the current rule through the library’s published source.</p>
        <div className="pla-library-grid">
          {workspace.libraries.map((library) => {
            const state = evaluateMembershipRule({ membershipType: library.membershipType, renewalRule: library.renewalRule, source: library.source });
            return <article className="pla-library-card" key={library.id}><small>Community-entered record</small><h3>{library.name}</h3><p>{library.authority} · {library.locality}</p><strong>{state.label}</strong><p>{state.detail}</p><dl><div><dt>Membership</dt><dd>{MEMBERSHIP_TYPES.find((item) => item.value === library.membershipType)?.label}</dd></div><div><dt>Proof</dt><dd>{library.proof || 'Not published'}</dd></div><div><dt>Fee</dt><dd>{library.fee || 'Not published'}</dd></div><div><dt>Renewal</dt><dd>{library.renewalRule}</dd></div></dl><p>Accessible services: {library.accessibleServices.map((value) => ACCESSIBLE_FORMATS.find((item) => item.value === value)?.label || value).join(', ') || 'Not published'}</p>{library.source?.url && <a href={library.source.url} target="_blank" rel="noreferrer">Open source</a>}</article>;
          })}
        </div>
        <div className="pla-actions"><button type="button" onClick={() => setPanel('library')}><Library size={15} aria-hidden="true"/> Add library record</button><button type="button" className="pla-secondary" onClick={printChecklist}><CalendarCheck size={15} aria-hidden="true"/> Print visit checklist</button></div>
        {!workspace.libraries.length && <p className="pla-empty">No library authority records loaded. Add a local candidate with current official source details.</p>}
      </section>

      {panel === 'library' && <section className="pla-panel"><LibraryForm onSave={saveLibrary} onCancel={() => setPanel('')}/></section>}

      <section className="pla-panel" aria-labelledby="pla-catalogue-title">
        <div className="pla-heading"><div><small>Accessible collection discovery</small><h2 id="pla-catalogue-title">Catalogue and accessible formats</h2></div><BookOpen size={22} aria-hidden="true"/></div>
        <div className="pla-filters"><Field label="Search title / author"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search title or author"/></Field><Field label="Accessible format"><select value={format} onChange={(event) => setFormat(event.target.value)}><option value="">All formats</option>{ACCESSIBLE_FORMATS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field><Field label="Catalogue state"><select value={availability} onChange={(event) => setAvailability(event.target.value)}><option value="">Any state</option><option value="available">Listed available</option><option value="unavailable">Listed unavailable</option><option value="unknown">Unknown</option></select></Field></div>
        {catalogue.length ? <div className="pla-catalogue-grid">{catalogue.map((record) => { const freshness = getCatalogueFreshness(record); const library = workspace.libraries.find((item) => item.id === record.libraryId); return <article className="pla-catalogue-card" key={record.id}><small>{library?.name || 'Library not found'}</small><h3>{record.title}</h3><p>{record.author || 'Author not listed'}</p><span className="pla-format"><Volume2 size={14} aria-hidden="true"/>{ACCESSIBLE_FORMATS.find((item) => item.value === record.format)?.label}</span><strong>{freshness.label}</strong><p>{freshness.detail}</p><button type="button" className="pla-secondary" onClick={() => { setCorrectionRecord(record.id); setPanel('correction'); }}>Suggest catalogue correction</button></article>; })}</div> : <p className="pla-empty">No catalogue records are loaded. Accessible-format availability remains unknown until a current library catalogue source confirms it.</p>}
        {workspace.libraries.length > 0 && <button type="button" onClick={() => setPanel('catalogue')}>Add catalogue record</button>}
      </section>

      {panel === 'catalogue' && <section className="pla-panel"><CatalogueForm libraries={workspace.libraries} onSave={saveCatalogue} onCancel={() => setPanel('')}/></section>}

      {panel === 'correction' && <section className="pla-panel"><form className="pla-form" onSubmit={saveCorrection}><div className="pla-heading"><div><small>Catalogue correction</small><h2>Suggest an availability or format correction</h2></div><button type="button" className="pla-secondary" onClick={() => setPanel('')}>Close</button></div><Field label="Correction category"><select value={correctionReason} onChange={(event) => setCorrectionReason(event.target.value)}><option value="wrong-availability">Availability appears incorrect</option><option value="wrong-format">Format label is incorrect</option><option value="duplicate">Duplicate catalogue record</option><option value="missing-record">Missing record</option><option value="other">Other</option></select></Field><Field label="Details"><textarea value={correctionDetails} onChange={(event) => setCorrectionDetails(event.target.value)} maxLength={300} rows={3}/></Field><button type="submit">Save correction locally</button></form></section>}

      <section className="pla-panel" aria-labelledby="pla-request-title">
        <div className="pla-heading"><div><small>Title request preparation</small><h2 id="pla-request-title">Prepare a title / format request</h2></div><FileText size={22} aria-hidden="true"/></div>
        <p className="pla-muted">Create a temporary request draft and copy it to the library’s official request channel. The draft is not saved as reading history and is not submitted automatically.</p>
        <form className="pla-form" onSubmit={makeRequestDraft}>
          <div className="pla-form-grid"><Field label="Library authority"><select value={requestLibrary} onChange={(event) => setRequestLibrary(event.target.value)}><option value="">Choose library</option>{workspace.libraries.map((library) => <option key={library.id} value={library.id}>{library.name}</option>)}</select></Field><Field label="Title or subject"><input value={requestTitle} onChange={(event) => setRequestTitle(event.target.value)} maxLength={180} required/></Field><Field label="Preferred format"><select value={preferredFormat} onChange={(event) => setPreferredFormat(event.target.value)}><option value="unknown">No preference / discuss</option>{ACCESSIBLE_FORMATS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field></div>
          <Field label="Question for library (optional)"><textarea value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={300} rows={2}/></Field>
          <button type="submit" disabled={!workspace.libraries.length}>Create temporary request draft</button>
        </form>
        {requestDraft && <div className="pla-request-draft"><strong>Draft ready — not saved or sent</strong><p>{requestDraft.title} · {requestDraft.preferredFormat}</p><button type="button" className="pla-secondary" onClick={copyRequest}>Copy request draft</button></div>}
      </section>

      {error && <p className="pla-error" role="alert">{error}</p>}
      {notice && <p className="pla-success" role="status">{notice}</p>}
      {workspace.error && <p className="pla-error" role="alert">{workspace.error}</p>}
      {workspace.corrections.length > 0 && <p className="pla-muted">{workspace.corrections.length} local catalogue correction(s) pending review.</p>}
      <footer className="pla-footer"><CheckCircle2 size={18} aria-hidden="true"/><p>Borrowing history and individual borrowed titles are not collected. Availability snapshots are not reservations. Confirm membership and catalogue details directly with the library authority.</p></footer>
    </main>
  );
}
