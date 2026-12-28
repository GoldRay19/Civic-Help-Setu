import { useMemo, useState } from 'react';
import { BookOpen, CalendarClock, ExternalLink, FileCheck2, Headphones, ShieldCheck, Sparkles } from 'lucide-react';
import {
  ACCESSIBLE_CATALOGUE_GUIDANCE,
  ACCESSIBLE_FORMATS,
  BORROWING_AND_RENEWAL_GUIDANCE,
  filterCatalogue,
  getAccessibleRightsNotice,
  getCatalogueAvailabilityLabel,
  getCatalogueLimitNotice,
  getLibraryAuthority,
  getLibraryPrivacyNotice,
  getMembershipFeeLabel,
  getMembershipOptions,
  getMembershipVariationNotice,
  LIBRARY_SERVICE_SOURCES,
  MEMBERSHIP_PREPARATION_CHECKLIST,
  validateBookRequest,
  validateCatalogueCorrection,
  validateCatalogueRecord,
} from './publicLibraryServiceGuide';
import './PublicLibraryServiceGuide.css';

function Panel({ eyebrow, title, children }) {
  return <section className="plg-panel"><div className="plg-panel-heading"><div><small>{eyebrow}</small><h2>{title}</h2></div></div>{children}</section>;
}

function Field({ label, children }) {
  return <label className="plg-field"><span>{label}</span>{children}</label>;
}

export default function PublicLibraryServiceGuide() {
  const [catalogue, setCatalogue] = useState([]);
  const [filters, setFilters] = useState({ query: '', libraryId: '', formatId: '', language: '', availability: '' });
  const [catalogueForm, setCatalogueForm] = useState({ libraryId: 'nccl-library', title: '', author: '', language: 'English', formats: ['standard-print'], availability: 'unknown', sourceUrl: '', lastVerifiedAt: new Date().toISOString().slice(0, 10) });
  const [catalogueErrors, setCatalogueErrors] = useState([]);
  const [catalogueNotice, setCatalogueNotice] = useState('');
  const [requestForm, setRequestForm] = useState({ libraryId: 'nccl-library', title: '', author: '', requestType: 'availability-query', formatId: '' });
  const [requestErrors, setRequestErrors] = useState([]);
  const [requestDraft, setRequestDraft] = useState(null);
  const [correctionForm, setCorrectionForm] = useState({ libraryId: 'nccl-library', title: '', issueType: 'wrong-availability', sourceUrl: '', details: '' });
  const [correctionErrors, setCorrectionErrors] = useState([]);
  const [correctionDraft, setCorrectionDraft] = useState(null);
  const visibleCatalogue = useMemo(() => filterCatalogue(catalogue, filters), [catalogue, filters]);

  const updateCatalogue = (key, value) => setCatalogueForm((current) => ({ ...current, [key]: value }));
  const updateRequest = (key, value) => setRequestForm((current) => ({ ...current, [key]: value }));
  const updateCorrection = (key, value) => setCorrectionForm((current) => ({ ...current, [key]: value }));

  const toggleFormat = (formatId) => setCatalogueForm((current) => {
    const formats = new Set(current.formats);
    if (formats.has(formatId)) formats.delete(formatId);
    else formats.add(formatId);
    return { ...current, formats: [...formats] };
  });

  const addCatalogueRecord = (event) => {
    event.preventDefault();
    const result = validateCatalogueRecord(catalogueForm);
    if (!result.ok) {
      setCatalogueErrors(result.errors);
      setCatalogueNotice('');
      return;
    }
    setCatalogue((current) => [...current, result.record]);
    setCatalogueErrors([]);
    setCatalogueNotice('Source-linked catalogue reference added. Availability is not live-verified by this app.');
    setCatalogueForm((current) => ({ ...current, title: '', author: '', sourceUrl: '' }));
  };

  const createRequest = (event) => {
    event.preventDefault();
    const result = validateBookRequest(requestForm);
    if (!result.ok) {
      setRequestErrors(result.errors);
      setRequestDraft(null);
      return;
    }
    setRequestDraft(result.draft);
    setRequestErrors([]);
  };

  const createCorrection = (event) => {
    event.preventDefault();
    const result = validateCatalogueCorrection(correctionForm);
    if (!result.ok) {
      setCorrectionErrors(result.errors);
      setCorrectionDraft(null);
      return;
    }
    setCorrectionDraft(result.draft);
    setCorrectionErrors([]);
  };

  const exportCatalogue = () => {
    const lines = [
      'Public library source-linked catalogue references',
      'Generated: ' + new Date().toISOString(),
      'Availability is user-entered and not live-verified.',
      '',
      'Library | Title | Author | Language | Formats | Availability | Last checked',
      ...catalogue.map((item) => [
        getLibraryAuthority(item.libraryId)?.name || item.libraryId,
        item.title,
        item.author,
        item.language,
        item.formats.join(','),
        item.availability,
        item.lastVerifiedAt,
      ].map((value) => String(value).replace(/[|\r\n]/g, ' ')).join(' | ')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'library-catalogue-references.txt';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="plg-page">
      <header className="plg-hero">
        <div className="plg-kicker"><BookOpen size={16}/> NSOC26 · Public library access</div>
        <h1>Public-Library Membership, Accessible Collection and Book-Request Service Guide</h1>
        <p>Compare library-authority membership rules, find accessible collection catalogues, prepare title requests and understand borrowing and renewal steps without creating a personal reading-history profile.</p>
        <div className="plg-privacy-banner"><ShieldCheck size={19}/><p>{getLibraryPrivacyNotice()}</p></div>
      </header>

      <Panel eyebrow="Library authorities" title="Choose the authority and read its own membership rules">
        <p className="plg-muted">{getMembershipVariationNotice()}</p>
        <div className="plg-library-grid">{LIBRARY_SERVICE_SOURCES.map((library) => {
          const memberships = getMembershipOptions(library.id);
          return <article className="plg-library-card" key={library.id}>
            <div className="plg-library-card-heading"><span>{library.category.replace(/-/g, ' ')}</span><small>Source checked {library.sourceCheckedAt}</small></div>
            <h3>{library.name}</h3>
            <strong>{library.authority}</strong>
            <p>{library.summary}</p>
            {memberships.length > 0 ? <div className="plg-membership-options">{memberships.map((option) => <details key={option.id}>
              <summary>{option.label} — {getMembershipFeeLabel(option)}</summary>
              <p><strong>Eligibility:</strong> {option.eligibility}</p>
              <p><strong>Duration:</strong> {option.duration}</p>
              <p><strong>Borrowing:</strong> {option.borrowing}</p>
              <p><strong>Proof listed by library:</strong></p>
              <ul>{option.proof.map((proof) => <li key={proof}>{proof}</li>)}</ul>
              <small>{option.sourceNote}</small>
            </details>)}</div> : <p className="plg-muted">Current membership fee, proof and renewal terms are not fully published in the linked summary. Contact the authority for current details.</p>}
            <div className="plg-library-actions"><a href={library.sourceUrl} target="_blank" rel="noreferrer">Membership / authority source <ExternalLink size={13}/></a><a href={library.rulesUrl} target="_blank" rel="noreferrer">Rules and FAQ <ExternalLink size={13}/></a>{library.catalogueUrl && <a href={library.catalogueUrl} target="_blank" rel="noreferrer">Open catalogue <ExternalLink size={13}/></a>}</div>
            <small className="plg-source-note">{library.serviceRules.join(' ')}</small>
          </article>;
        })}</div>
      </Panel>

      <Panel eyebrow="Membership preparation" title="Checklist before applying">
        <div className="plg-guidance-grid">
          <article><h3>Application preparation</h3><ul>{MEMBERSHIP_PREPARATION_CHECKLIST.map((item) => <li key={item}>{item}</li>)}</ul></article>
          <article><h3>Borrowing and renewal</h3><ul>{BORROWING_AND_RENEWAL_GUIDANCE.map((item) => <li key={item}>{item}</li>)}</ul></article>
        </div>
        <div className="plg-warning"><Sparkles size={17}/><p>Proof documents may include identity, residence or disability information. Prepare them only for the selected library's official application channel; this guide does not collect or upload them.</p></div>
      </Panel>

      <Panel eyebrow="Accessible collection discovery" title="Search source-linked catalogue references">
        <p className="plg-muted">{getCatalogueLimitNotice()}</p>
        <div className="plg-filter-grid">
          <Field label="Title / author"><input value={filters.query} onChange={(event) => setFilters((current) => ({ ...current, query: event.target.value }))} placeholder="Search catalogue references"/></Field>
          <Field label="Library authority"><select value={filters.libraryId} onChange={(event) => setFilters((current) => ({ ...current, libraryId: event.target.value }))}><option value="">All libraries</option>{LIBRARY_SERVICE_SOURCES.map((library) => <option key={library.id} value={library.id}>{library.name}</option>)}</select></Field>
          <Field label="Format"><select value={filters.formatId} onChange={(event) => setFilters((current) => ({ ...current, formatId: event.target.value }))}><option value="">All formats</option>{ACCESSIBLE_FORMATS.map((format) => <option key={format.id} value={format.id}>{format.label}</option>)}</select></Field>
          <Field label="Language"><input value={filters.language} onChange={(event) => setFilters((current) => ({ ...current, language: event.target.value }))} placeholder="e.g. Hindi"/></Field>
          <Field label="Availability"><select value={filters.availability} onChange={(event) => setFilters((current) => ({ ...current, availability: event.target.value }))}><option value="">All statuses</option><option value="recent">Recently checked</option><option value="stale">Stale</option><option value="unknown">Unknown</option></select></Field>
        </div>
        <div className="plg-catalogue-list">
          {visibleCatalogue.length === 0 ? <div className="plg-empty"><Headphones size={22}/><strong>No catalogue references match</strong><span>Open the library's official OPAC or add a source-linked public catalogue record below.</span></div> : visibleCatalogue.map((record) => {
            const library = getLibraryAuthority(record.libraryId);
            const availability = getCatalogueAvailabilityLabel(record);
            return <article className="plg-catalogue-card" key={record.id}>
              <div><h3>{record.title}</h3><span>{record.author || 'Author not listed'} · {record.language}</span></div>
              <strong>{library?.name}</strong>
              <div className="plg-format-tags">{record.formats.map((id) => <span key={id}>{ACCESSIBLE_FORMATS.find((item) => item.id === id)?.label}</span>)}</div>
              <small className={'plg-availability plg-availability--' + availability.status}>{availability.label}</small>
              <small>Last checked: {record.lastVerifiedAt}</small>
              <a href={record.sourceUrl} target="_blank" rel="noreferrer">Open linked catalogue record <ExternalLink size={13}/></a>
            </article>;
          })}
        </div>
        <form className="plg-form" onSubmit={addCatalogueRecord}>
          <h3>Add a public catalogue reference</h3>
          <p className="plg-muted">Only add a title when the selected library's official catalogue identifies the title and format. The entry is a reference, not an availability guarantee.</p>
          <div className="plg-form-grid">
            <Field label="Library"><select value={catalogueForm.libraryId} onChange={(event) => updateCatalogue('libraryId', event.target.value)}>{LIBRARY_SERVICE_SOURCES.map((library) => <option key={library.id} value={library.id}>{library.name}</option>)}</select></Field>
            <Field label="Title"><input required maxLength={180} value={catalogueForm.title} onChange={(event) => updateCatalogue('title', event.target.value)}/></Field>
            <Field label="Author (optional)"><input maxLength={120} value={catalogueForm.author} onChange={(event) => updateCatalogue('author', event.target.value)}/></Field>
            <Field label="Language"><input required maxLength={60} value={catalogueForm.language} onChange={(event) => updateCatalogue('language', event.target.value)}/></Field>
            <Field label="Catalogue availability"><select value={catalogueForm.availability} onChange={(event) => updateCatalogue('availability', event.target.value)}><option value="unknown">Unknown</option><option value="available">Available</option><option value="reserved">Reserved</option><option value="not-available">Not available</option><option value="reference-only">Reference only</option></select></Field>
            <Field label="Catalogue checked date"><input required type="date" value={catalogueForm.lastVerifiedAt} onChange={(event) => updateCatalogue('lastVerifiedAt', event.target.value)}/></Field>
            <Field label="Official catalogue source URL"><input required type="url" placeholder="https://..." value={catalogueForm.sourceUrl} onChange={(event) => updateCatalogue('sourceUrl', event.target.value)}/></Field>
          </div>
          <fieldset className="plg-format-fieldset"><legend>Formats confirmed in catalogue</legend><div className="plg-format-grid">{ACCESSIBLE_FORMATS.map((format) => <label key={format.id}><input type="checkbox" checked={catalogueForm.formats.includes(format.id)} onChange={() => toggleFormat(format.id)}/><span><strong>{format.label}</strong><small>{format.description}</small></span></label>)}</div></fieldset>
          {catalogueErrors.length > 0 && <ul className="plg-errors" role="alert">{catalogueErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="plg-button">Add source-linked catalogue reference</button>
          {catalogueNotice && <p className="plg-success" role="status">{catalogueNotice}</p>}
          {catalogue.length > 0 && <button type="button" className="plg-button plg-button--quiet" onClick={exportCatalogue}><FileCheck2 size={15}/> Export catalogue references</button>}
        </form>
      </Panel>

      <Panel eyebrow="Title requests and reservations" title="Prepare a request for the library">
        <p className="plg-muted">This creates a local draft only. It does not reserve a book, send a request or keep a reading-history record.</p>
        <form className="plg-form" onSubmit={createRequest}>
          <div className="plg-form-grid">
            <Field label="Library authority"><select value={requestForm.libraryId} onChange={(event) => updateRequest('libraryId', event.target.value)}>{LIBRARY_SERVICE_SOURCES.map((library) => <option key={library.id} value={library.id}>{library.name}</option>)}</select></Field>
            <Field label="Request type"><select value={requestForm.requestType} onChange={(event) => updateRequest('requestType', event.target.value)}><option value="availability-query">Ask about availability</option><option value="acquisition">Suggest a title for acquisition</option><option value="accessible-format">Request accessible format information</option><option value="reservation">Ask about reservation / hold</option></select></Field>
            <Field label="Book title"><input required maxLength={180} value={requestForm.title} onChange={(event) => updateRequest('title', event.target.value)}/></Field>
            <Field label="Author (optional)"><input maxLength={120} value={requestForm.author} onChange={(event) => updateRequest('author', event.target.value)}/></Field>
            <Field label="Preferred format (optional)"><select value={requestForm.formatId} onChange={(event) => updateRequest('formatId', event.target.value)}><option value="">No format preference</option>{ACCESSIBLE_FORMATS.map((format) => <option key={format.id} value={format.id}>{format.label}</option>)}</select></Field>
          </div>
          {requestErrors.length > 0 && <ul className="plg-errors" role="alert">{requestErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="plg-button">Prepare request draft</button>
        </form>
        {requestDraft && <article className="plg-draft"><strong>{requestDraft.title}</strong><p>{requestDraft.requestType} · {getLibraryAuthority(requestDraft.libraryId)?.name}</p><small>{requestDraft.notice}</small></article>}
      </Panel>

      <Panel eyebrow="Catalogue corrections" title="Prepare a correction for inaccurate availability">
        <form className="plg-form" onSubmit={createCorrection}>
          <div className="plg-form-grid">
            <Field label="Library"><select value={correctionForm.libraryId} onChange={(event) => updateCorrection('libraryId', event.target.value)}>{LIBRARY_SERVICE_SOURCES.map((library) => <option key={library.id} value={library.id}>{library.name}</option>)}</select></Field>
            <Field label="Title"><input required value={correctionForm.title} onChange={(event) => updateCorrection('title', event.target.value)}/></Field>
            <Field label="Issue"><select value={correctionForm.issueType} onChange={(event) => updateCorrection('issueType', event.target.value)}><option value="wrong-availability">Availability incorrect</option><option value="wrong-format">Format label incorrect</option><option value="duplicate">Duplicate catalogue record</option><option value="wrong-edition">Wrong edition</option><option value="broken-link">Broken catalogue link</option><option value="other">Other factual correction</option></select></Field>
            <Field label="Official source URL (optional)"><input type="url" value={correctionForm.sourceUrl} onChange={(event) => updateCorrection('sourceUrl', event.target.value)}/></Field>
          </div>
          <Field label="Observed correction (10–500 characters)"><textarea required rows={3} maxLength={500} value={correctionForm.details} onChange={(event) => updateCorrection('details', event.target.value)}/></Field>
          {correctionErrors.length > 0 && <ul className="plg-errors" role="alert">{correctionErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
          <button type="submit" className="plg-button">Prepare catalogue correction</button>
        </form>
        {correctionDraft && <article className="plg-draft"><strong>{correctionDraft.title}</strong><p>{correctionDraft.issueType}</p><small>{correctionDraft.notice}</small></article>}
      </Panel>

      <Panel eyebrow="Accessible digital reading" title="Respect eligibility and licence conditions">
        <div className="plg-rights"><ShieldCheck size={19}/><p>{getAccessibleRightsNotice()}</p></div>
        <p className="plg-muted">Accessible formats may include Braille, large print, DAISY audio / full text, EPUB, e-text, HTML, BRF, Word and RTF. Availability and download permissions must be confirmed in the specific catalogue and membership terms.</p>
      </Panel>

      <footer className="plg-footer"><CalendarClock size={18}/><p>Membership fees, proof, borrowing limits and renewal rules vary by authority. Confirm current conditions directly with the library before travelling, paying or submitting an application.</p></footer>
    </main>
  );
}
