import { useMemo, useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { useSourceReviews } from '../../hooks/useSourceReviews';
import { SOURCE_DIRECTORY, SOURCE_REVIEW_DAYS, RECORD_TYPES, RELATION_TYPES, OBSERVATION_TYPES } from './catalog';
import { addObservation, addRelation, assessRecord, buildEntities, createDocument, filterRecords, makeBundle, sourceFreshness, validateImportBundle, MAX_IMPORT_BYTES, BUNDLE_SCHEMA, BUNDLE_VERSION } from './model';
import './workspace.css';

const STORAGE_KEY = 'chsetu-public-land-lease-record-linker-v1';
const PAGE_SIZE = 25;
const sourceReviewsDirectory = { records: SOURCE_DIRECTORY, partial: false };
const blank = () => ({ documents: [], relations: [], observations: [] });
const emptyForm = () => ({ kind: 'public-notice', title: '', authority: '', jurisdiction: '', sourceTitle: '', sourceUrl: '', published: '', effective: '', expires: '', checked: '', checksum: '', availability: 'available' });
const today = () => new Date().toISOString().slice(0, 10);

function readLocal() {
  if (typeof window === 'undefined') return blank();
  try {
    const value = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
    if (value && Array.isArray(value.documents) && Array.isArray(value.relations) && Array.isArray(value.observations)) {
      const normalized = buildEntities(value.documents);
      const validated = validateImportBundle({
        schema: BUNDLE_SCHEMA,
        schemaVersion: BUNDLE_VERSION,
        documents: value.documents,
        relations: value.relations,
        observations: value.observations,
        authorities: Array.isArray(value.authorities) ? value.authorities : normalized.authorities,
        jurisdictions: Array.isArray(value.jurisdictions) ? value.jurisdictions : normalized.jurisdictions,
      }, today());
      if (validated.data) return validated.data;
    }
  } catch { /* A malformed local draft remains untouched until the user clears it. */ }
  return blank();
}

function download(filename, content, type = 'application/json') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const freshnessLabel = {
  fresh: 'Source check is within the 90-day review window',
  stale: 'Source check is older than 90 days; recheck the issuing portal',
  unavailable: 'Source was marked unavailable',
  unknown: 'Source-check date is missing or not usable',
  conflict: 'Source-check date is in the future; review the entry',
};

function SourceDirectory({ sourceData, admin }) {
  const sourceRows = SOURCE_DIRECTORY.map(row => {
    const review = sourceData.reviews[row.id];
    const availability = review?.publication === 'withheld' ? 'unavailable' : row.availability;
    const checked = review?.publication === 'listed' ? review.checked : row.checked;
    return { ...row, checked, freshness: sourceFreshness({ availability, checked }, today()) };
  });
  return <section className="pllr-panel" aria-labelledby="pllr-sources-title">
    <div className="pllr-section-heading">
      <div><p className="pllr-kicker">Official discovery pointers</p><h2 id="pllr-sources-title">Where to look for public records</h2></div>
      <p>These portals help locate documents. Neither portal is a complete lease register, and neither proves a particular lease or outcome.</p>
    </div>
    <p className="pllr-status" role="status">{sourceData.status === 'offline' ? 'Offline. The source pointers remain available; review reports will wait until you reconnect.' : sourceData.status === 'loading' ? 'Loading source review status…' : sourceData.status === 'failed' ? 'Source review service is unavailable. You can still use the local register.' : sourceData.status === 'partial' ? 'Some source review data is missing. Treat source status as unconfirmed.' : 'Source review status loaded.'}</p>
    <button type="button" className="pllr-button-secondary" onClick={sourceData.reload} disabled={['loading', 'offline'].includes(sourceData.status)}>Refresh source review status</button>
    <div className="pllr-source-grid">
      {sourceRows.map(source => {
        const review = sourceData.reviews[source.id];
        const reports = review?.pending?.length ? review.pending.join(', ') : '';
        return <article className="pllr-source-card" key={source.id}>
          <h3>{source.title}</h3>
          <dl>
            <dt>Issuing authority</dt><dd>{source.authority}</dd>
            <dt>Jurisdiction</dt><dd>{source.jurisdiction}</dd>
            <dt>Publication / effective date</dt><dd>Not specified on this general portal pointer</dd>
            <dt>Last checked by maintainers</dt><dd>{source.checked} · {freshnessLabel[source.freshness]}</dd>
          </dl>
          <p>{source.scope}</p>
          <a href={source.url} target="_blank" rel="noreferrer">Open official source <span aria-hidden="true">↗</span></a>
          {reports && <p className="pllr-warning">Review requested: {reports}</p>}
          <SourceFlag source={source} data={sourceData} admin={admin} />
        </article>;
      })}
    </div>
    <p className="pllr-small">Dates and scope above describe the source pointer. A notice must be checked on its issuing authority’s page. If this portal pointer changes, report a source issue; a report is not an official correction.</p>
  </section>;
}

function SourceFlag({ source, data, admin }) {
  const [reason, setReason] = useState('changed');
  const [message, setMessage] = useState('');
  const review = data.reviews[source.id];
  const alreadyReported = !!review?.pending?.includes(reason);
  async function submit() {
    try {
      await data.submit(source, review?.revision || 0, 'submit', reason);
      setMessage('Source issue sent for editorial review. No personal information was included.');
    } catch { setMessage('Could not send the source issue. Refresh source review status and try again.'); }
  }
  async function publish() {
    try {
      await data.submit(source, review?.revision || 0, 'publish', 'verified', admin);
      setMessage('Source check recorded.');
    } catch { setMessage('The source check could not be recorded. Check your role and connection.'); }
  }
  return <div className="pllr-flag">
    <label>Report a source issue
      <select value={reason} onChange={event => setReason(event.target.value)}>
        <option value="broken">Link unavailable</option><option value="changed">Page or source changed</option><option value="conflict">Conflicting source information</option><option value="appeal">Request another review</option>
      </select>
    </label>
    <button type="button" onClick={submit} disabled={alreadyReported || data.status === 'offline' || data.status === 'loading'}>{alreadyReported ? 'Issue already reported' : 'Send source issue'}</button>
    {admin && <button type="button" className="pllr-button-secondary" onClick={publish}>Record a source recheck</button>}
    {message && <p role="status">{message}</p>}
  </div>;
}

function DocumentCard({ record, versions, allRelations, allDocuments }) {
  const relationRows = allRelations.filter(link => link.fromId === record.id || link.toId === record.id);
  return <article className="pllr-record-card">
    <header><span className="pllr-type">{RECORD_TYPES.find(type => type.id === record.kind)?.label}</span><span className={`pllr-freshness pllr-${record.freshness}`}>{freshnessLabel[record.freshness]}</span></header>
    <h3>{record.title}</h3>
    <p className="pllr-provenance">User-entered public record reference · not independently reviewed</p>
    <dl>
      <dt>Responsible authority named in record</dt><dd>{record.authority}</dd>
      <dt>Jurisdiction</dt><dd>{record.jurisdiction}</dd>
      <dt>Source document title</dt><dd>{record.sourceTitle}</dd>
      <dt>Published</dt><dd>{record.published || 'Date not recorded'}</dd>
      <dt>Effective period</dt><dd>{record.effective || 'Start date unavailable'} – {record.expires || 'end date unavailable'}</dd>
      <dt>Source checked by user</dt><dd>{record.checked}</dd>
      <dt>Record version</dt><dd>{record.version}{record.previousVersion ? ` · follows version ${record.previousVersion}` : ' · first version recorded here'}</dd>
      {record.checksum && <><dt>Document SHA-256 supplied by user</dt><dd className="pllr-hash">{record.checksum}</dd></>}
    </dl>
    <p><a href={record.sourceUrl} target="_blank" rel="noreferrer">Open source record <span aria-hidden="true">↗</span></a></p>
    <p className="pllr-small">A source URL and date are provenance pointers, not independent confirmation that the page is complete or that this record is legally effective.</p>
    {versions.length > 1 && <details><summary>Version history ({versions.length})</summary><ol>{versions.map(version => <li key={`${version.id}-${version.version}`}>Version {version.version} · {version.title} · source checked {version.checked}</li>)}</ol></details>}
    {!!relationRows.length && <div className="pllr-relations"><h4>Linked records</h4><ul>{relationRows.map(link => {
      const otherId = link.fromId === record.id ? link.toId : link.fromId;
      const other = allDocuments.find(item => item.id === otherId);
      const crossJurisdiction = !!other && other.jurisdiction !== record.jurisdiction;
      return <li key={link.id}><span>{link.kind} → {other?.title || 'record not in current register'} · {link.basis === 'explicit' ? 'document-to-document reference stated by user' : 'possible association inferred by user'}</span> {link.basis === 'inferred' && <strong>Inferred — confirm with the authority</strong>} {crossJurisdiction && <strong>Cross-jurisdiction link — confirm the authority hand-off</strong>}</li>;
    })}</ul></div>}
  </article>;
}

export default function Workspace() {
  const auth = useOptionalAuth();
  const admin = auth?.user?.isClerk && auth.user.role === 'admin' ? auth : null;
  const sourceData = useSourceReviews('/api/land-lease-source-reviews', sourceReviewsDirectory);
  const [state, setState] = useState(readLocal);
  const [filters, setFilters] = useState({ query: '', jurisdiction: '', authority: '', kind: '', freshness: '', basis: '', dateFrom: '', dateTo: '' });
  const [page, setPage] = useState(0);
  const [form, setForm] = useState(emptyForm);
  const [versionOf, setVersionOf] = useState('');
  const [relationForm, setRelationForm] = useState({ fromId: '', toId: '', kind: 'refers-to', basis: 'inferred' });
  const [observationType, setObservationType] = useState('missing-record');
  const [observationDay, setObservationDay] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [importBusy, setImportBusy] = useState(false);

  const rows = useMemo(() => state.documents.map(document => assessRecord(document, today())), [state.documents]);
  const relationBasisById = useMemo(() => Object.fromEntries(state.documents.map(record => [record.id, state.relations.filter(link => link.fromId === record.id || link.toId === record.id).map(link => link.basis)])), [state.documents, state.relations]);
  const results = useMemo(() => filterRecords(rows, { ...filters, basisById: relationBasisById }), [rows, filters, relationBasisById]);
  const jurisdictions = [...new Set(state.documents.map(row => row.jurisdiction))].sort((a, b) => a.localeCompare(b));
  const authorities = [...new Set(state.documents.map(row => row.authority))].sort((a, b) => a.localeCompare(b));
  const versionsById = useMemo(() => Object.fromEntries(state.documents.map(row => [row.id, state.documents.filter(version => version.id === row.id).sort((a, b) => a.version - b.version)])), [state.documents]);
  const pageCount = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const pageRows = results.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  function updateFilter(key, value) { setPage(0); setFilters(current => ({ ...current, [key]: value })); }
  function persist(next) {
    setState(next);
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...next, ...buildEntities(next.documents) })); }
    catch { setError('Browser storage is unavailable or full. Download a source bundle before leaving this page.'); }
  }
  function clearLocal() {
    setState(blank());
    try { window.localStorage.removeItem(STORAGE_KEY); }
    catch { setError('Browser storage could not be cleared. Remove this site’s local data in browser settings.'); }
  }

  function updateForm(key, value) { setForm(current => ({ ...current, [key]: value })); }
  function addRecord(event) {
    event.preventDefault(); setError(''); setMessage('');
    const result = createDocument({ ...form, id: versionOf || undefined }, state.documents);
    if (result.error) { setError(result.error); return; }
    if (versionOf) {
      const previous = state.documents.filter(row => row.id === versionOf).sort((a, b) => b.version - a.version)[0];
      if (!previous || previous.jurisdiction !== result.document.jurisdiction || previous.authority !== result.document.authority) {
        setError('A later version must stay within the same jurisdiction and named authority. Start a new record series if either changed.'); return;
      }
    }
    persist({ ...state, documents: [...state.documents, result.document] });
    setForm(emptyForm()); setVersionOf(''); setMessage(`Version ${result.document.version} added to the local register.`);
  }
  function addLink(event) {
    event.preventDefault(); setError('');
    const result = addRelation(relationForm, state.documents, state.relations);
    if (result.error) { setError(result.error); return; }
    persist({ ...state, relations: [...state.relations, result.relation] });
    setRelationForm({ fromId: '', toId: '', kind: 'refers-to', basis: 'inferred' }); setMessage('Record link added. Inferred links remain visibly marked.');
  }
  function addObservationEvent(event) {
    event.preventDefault(); setError('');
    const result = addObservation(observationType, observationDay, state.observations);
    if (result.error) { setError(result.error); return; }
    persist({ ...state, observations: [...state.observations, result.observation] }); setMessage('Local observation saved as unverified.');
  }
  function exportBundle() { download('public-land-lease-record-source-bundle.json', JSON.stringify(makeBundle(state), null, 2)); }
  async function importBundle(event) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    setError(''); setMessage('');
    if (file.size > MAX_IMPORT_BYTES || !/\.json$/i.test(file.name)) { setError('Choose a JSON source bundle smaller than 1 MB.'); return; }
    setImportBusy(true);
    try {
      const parsed = JSON.parse(await file.text());
      const result = validateImportBundle(parsed, today());
      if (result.error) { setError(result.error); return; }
      const existing = new Map(state.documents.map(row => [`${row.id}:${row.version}`, JSON.stringify(row)]));
      for (const row of result.data.documents) {
        const key = `${row.id}:${row.version}`;
        if (existing.has(key) && existing.get(key) !== JSON.stringify(row)) { setError('Import has a conflicting record version. Nothing was added.'); return; }
      }
      const docs = [...state.documents];
      for (const row of result.data.documents) if (!existing.has(`${row.id}:${row.version}`)) docs.push(row);
      const relations = [...state.relations];
      for (const row of result.data.relations) {
        const prior = relations.find(current => current.id === row.id);
        if (prior && JSON.stringify(prior) !== JSON.stringify(row)) { setError('Import has a conflicting relationship identifier. Nothing was added.'); return; }
        if (!prior) relations.push(row);
      }
      const observations = [...state.observations];
      for (const row of result.data.observations) {
        const prior = observations.find(current => current.id === row.id);
        if (prior && JSON.stringify(prior) !== JSON.stringify(row)) { setError('Import has a conflicting observation identifier. Nothing was added.'); return; }
        if (!prior && observations.some(current => current.type === row.type && current.on === row.on)) continue;
        if (!prior) observations.push(row);
      }
      if (docs.length > 5000 || relations.length > 5000 || observations.length > 5000) { setError('Import would exceed the local register limits.'); return; }
      persist({ documents: docs, relations, observations }); setMessage('Validated source bundle merged locally. Existing history was retained.');
    } catch { setError('The selected file could not be read as a valid JSON source bundle.'); }
    finally { setImportBusy(false); }
  }

  const latestCount = rows.filter(row => row.version === Math.max(...rows.filter(item => item.id === row.id).map(item => item.version))).length;
  const staleCount = rows.filter(row => ['stale', 'unavailable', 'unknown', 'conflict'].includes(row.freshness)).length;
  const reviewQueueRows = rows.filter(row => ['stale', 'unavailable', 'unknown', 'conflict'].includes(row.freshness));
  return <main className="pllr">
    <div className="pllr-shell">
      <header className="pllr-hero">
        <p className="pllr-kicker">Public records · local source register</p>
        <h1>Public land lease notices and objection records</h1>
        <p>Connect published lease records, renewal notices, public objections, hearings, authority decisions, and renewal orders into a reviewable source timeline.</p>
        <p className="pllr-notice"><strong>Scope:</strong> This workspace organizes source references. It does not determine title, ownership, lease validity, unlawful occupation, or the outcome of an objection. It does not submit anything to an authority.</p>
        <p className="pllr-notice"><strong>Privacy:</strong> Entries stay in this browser. Do not enter names, exact addresses, full parcel or lease identifiers, account details, or private case narratives. No documents are uploaded.</p>
      </header>

      <section className="pllr-panel pllr-steps" aria-labelledby="pllr-journey">
        <h2 id="pllr-journey">How to use the workspace</h2>
        <ol><li>Open the issuing authority’s public source and check the exact document.</li><li>Add only its public title, dates, authority, jurisdiction, URL, and optional document checksum.</li><li>Add a link only when useful; mark a link inferred unless the documents themselves cite each other.</li><li>Review source dates and export a source bundle for follow-up with the authority.</li></ol>
      </section>

      <SourceDirectory sourceData={sourceData} admin={admin} />

      <section className="pllr-panel" aria-labelledby="pllr-index-title">
        <div className="pllr-section-heading"><div><p className="pllr-kicker">User-maintained references</p><h2 id="pllr-index-title">Record index and timeline</h2></div><p>Every row is a user-entered reference. It is not an independently verified official finding. A linked record never proves title or legal status.</p></div>
        <div className="pllr-summary" aria-label="Register summary"><span>{latestCount} latest record series</span><span>{state.documents.length} versions retained</span><span>{staleCount} records need source review</span><span>{state.relations.filter(link => link.basis === 'inferred').length} inferred links</span></div>
        <div className="pllr-filters">
          <label>Search title, authority, jurisdiction, or source URL<input type="search" maxLength="100" value={filters.query} onChange={event => updateFilter('query', event.target.value)} /></label>
          <label>Filter by jurisdiction<select value={filters.jurisdiction} onChange={event => updateFilter('jurisdiction', event.target.value)}><option value="">All entered jurisdictions</option>{jurisdictions.map(value => <option key={value}>{value}</option>)}</select></label>
          <label>Filter by authority<select value={filters.authority} onChange={event => updateFilter('authority', event.target.value)}><option value="">All authorities</option>{authorities.map(value => <option key={value}>{value}</option>)}</select></label>
          <label>Filter by record type<select value={filters.kind} onChange={event => updateFilter('kind', event.target.value)}><option value="">All record types</option>{RECORD_TYPES.map(type => <option key={type.id} value={type.id}>{type.label}</option>)}</select></label>
          <label>Source freshness<select value={filters.freshness} onChange={event => updateFilter('freshness', event.target.value)}><option value="">All freshness states</option>{['fresh', 'stale', 'unavailable', 'unknown', 'conflict'].map(value => <option key={value} value={value}>{value}</option>)}</select></label>
          <label>Relationship certainty<select value={filters.basis || ''} onChange={event => updateFilter('basis', event.target.value)}><option value="">Any relationship status</option><option value="explicit">Has explicit link</option><option value="inferred">Has inferred link</option></select></label>
          <label>Published / checked from<input type="date" value={filters.dateFrom} onChange={event => updateFilter('dateFrom', event.target.value)} /></label>
          <label>Published / checked through<input type="date" value={filters.dateTo} onChange={event => updateFilter('dateTo', event.target.value)} /></label>
        </div>
        <button type="button" className="pllr-button-secondary" onClick={() => { setPage(0); setFilters({ query: '', jurisdiction: '', authority: '', kind: '', freshness: '', basis: '', dateFrom: '', dateTo: '' }); }}>Reset filters</button>
        <p className="pllr-status" role="status">{results.length ? `${results.length} record reference${results.length === 1 ? '' : 's'} match. Sorted by publication or check date, newest first.` : 'No matching records. Add a public source reference or reset filters.'}</p>
        <div className="pllr-record-grid">{pageRows.map(record => <DocumentCard key={`${record.id}-${record.version}`} record={record} versions={versionsById[record.id]} allRelations={state.relations} allDocuments={state.documents} />)}</div>
        {results.length > PAGE_SIZE && <nav className="pllr-pagination" aria-label="Record result pages"><button type="button" className="pllr-button-secondary" disabled={page === 0} onClick={() => setPage(value => Math.max(0, value - 1))}>Previous page</button><span>Page {page + 1} of {pageCount}</span><button type="button" className="pllr-button-secondary" disabled={page + 1 >= pageCount} onClick={() => setPage(value => Math.min(pageCount - 1, value + 1))}>Next page</button></nav>}
        {!state.documents.length && <p className="pllr-empty">No lease notices, objections, hearings, or orders are preloaded. This avoids presenting invented public records as real.</p>}
      </section>

      <section className="pllr-panel" aria-labelledby="pllr-review-queue">
        <p className="pllr-kicker">Local review queue</p><h2 id="pllr-review-queue">Records needing a source recheck</h2>
        <p>This queue is private to this browser. It does not send lease or objection records to moderators. Reopen the cited source, update by appending a version, or export the bundle for an authorized human review.</p>
        {reviewQueueRows.length ? <ul>{reviewQueueRows.map(row => <li key={`${row.id}-${row.version}`}><strong>{row.title}</strong> · {row.jurisdiction} · {freshnessLabel[row.freshness]}</li>)}</ul> : <p role="status">No local records are currently marked stale or unavailable. This does not independently verify any record.</p>}
      </section>

      <section className="pllr-panel" aria-labelledby="pllr-add-title">
        <div className="pllr-section-heading"><div><p className="pllr-kicker">Local only</p><h2 id="pllr-add-title">Add a public record reference</h2></div><p>Use the document page’s own title and jurisdiction. A version is appended; earlier versions are not overwritten.</p></div>
        <form className="pllr-form" onSubmit={addRecord}>
          <label>Record type<select required value={form.kind} onChange={event => updateForm('kind', event.target.value)}>{RECORD_TYPES.map(type => <option key={type.id} value={type.id}>{type.label}</option>)}</select></label>
          <label>Document title<input required maxLength="180" value={form.title} onChange={event => updateForm('title', event.target.value)} autoComplete="off" /></label>
          <label>Issuing authority<input required maxLength="140" value={form.authority} onChange={event => updateForm('authority', event.target.value)} autoComplete="off" /></label>
          <label>Jurisdiction<input required maxLength="140" placeholder="State / district / local authority area" value={form.jurisdiction} onChange={event => updateForm('jurisdiction', event.target.value)} autoComplete="off" /></label>
          <label>Source document title<input required maxLength="180" value={form.sourceTitle} onChange={event => updateForm('sourceTitle', event.target.value)} autoComplete="off" /></label>
          <label>Official source URL<input required type="url" maxLength="2048" placeholder="https://…gov.in/…" value={form.sourceUrl} onChange={event => updateForm('sourceUrl', event.target.value)} autoComplete="url" /></label>
          <label>Publication date<input type="date" value={form.published} onChange={event => updateForm('published', event.target.value)} /></label>
          <label>Effective from<input type="date" value={form.effective} onChange={event => updateForm('effective', event.target.value)} /></label>
          <label>Expires on (if published)<input type="date" value={form.expires} onChange={event => updateForm('expires', event.target.value)} /></label>
          <label>Date you checked the source<input required type="date" value={form.checked} onChange={event => updateForm('checked', event.target.value)} /></label>
          <label>Source availability<select value={form.availability} onChange={event => updateForm('availability', event.target.value)}><option value="available">Page opened</option><option value="unavailable">Page unavailable</option></select></label>
          <label>Optional SHA-256 checksum<input inputMode="text" maxLength="64" placeholder="64 lowercase hexadecimal characters" value={form.checksum} onChange={event => updateForm('checksum', event.target.value)} /></label>
          <label className="pllr-wide">Append as a new version of<select value={versionOf} onChange={event => setVersionOf(event.target.value)}><option value="">New record series</option>{[...new Map(state.documents.map(row => [row.id, row])).values()].map(row => <option key={row.id} value={row.id}>{row.title} · {row.jurisdiction} · series {row.id.slice(-6)}</option>)}</select></label>
          <div className="pllr-wide"><button type="submit">Add record reference locally</button></div>
        </form>
        <p className="pllr-small">Only secure links on official .gov.in and .nic.in domains are accepted. Dates may be left blank when the source does not state them. The check date is entered by you and is not a platform verification.</p>
      </section>

      {state.documents.length > 1 && <section className="pllr-panel" aria-labelledby="pllr-link-title">
        <h2 id="pllr-link-title">Link two records</h2>
        <p>An explicit link means you observed a cross-reference in the source documents. An inferred link means you suspect an association; it stays visibly uncertain.</p>
        <form className="pllr-form" onSubmit={addLink}>
          <label>First record<select required value={relationForm.fromId} onChange={event => setRelationForm({ ...relationForm, fromId: event.target.value })}><option value="">Choose record</option>{state.documents.map(row => <option key={`${row.id}-${row.version}`} value={row.id}>{row.title} · v{row.version}</option>)}</select></label>
          <label>Related record<select required value={relationForm.toId} onChange={event => setRelationForm({ ...relationForm, toId: event.target.value })}><option value="">Choose record</option>{state.documents.map(row => <option key={`${row.id}-${row.version}`} value={row.id}>{row.title} · v{row.version}</option>)}</select></label>
          <label>Relationship<select value={relationForm.kind} onChange={event => setRelationForm({ ...relationForm, kind: event.target.value })}>{RELATION_TYPES.map(type => <option key={type.id} value={type.id}>{type.label}</option>)}</select></label>
          <label>Basis<select value={relationForm.basis} onChange={event => setRelationForm({ ...relationForm, basis: event.target.value })}><option value="inferred">Possible association (inferred)</option><option value="explicit">Document references the other record (user-described)</option></select></label>
          <div className="pllr-wide"><button type="submit">Add record link</button></div>
        </form>
      </section>}

      <section className="pllr-panel" aria-labelledby="pllr-observation-title">
        <h2 id="pllr-observation-title">Private local review notes</h2>
        <p>Record only a category and date. These are unverified observations, not official objections, findings, or a public report. Do not enter a name, exact location, parcel identifier, or narrative.</p>
        <form className="pllr-inline-form" onSubmit={addObservationEvent}>
          <label>Observation category<select value={observationType} onChange={event => setObservationType(event.target.value)}>{OBSERVATION_TYPES.map(type => <option key={type.id} value={type.id}>{type.label}</option>)}</select></label>
          <label>Date noticed<input type="date" required value={observationDay} onChange={event => setObservationDay(event.target.value)} /></label>
          <button type="submit">Save local observation</button>
        </form>
        {state.observations.length > 0 && <ul className="pllr-observations">{state.observations.map(row => <li key={row.id}><strong>Unverified local observation:</strong> {OBSERVATION_TYPES.find(type => type.id === row.type)?.label} · {row.on}</li>)}</ul>}
      </section>

      <section className="pllr-panel pllr-tools" aria-labelledby="pllr-export-title">
        <h2 id="pllr-export-title">Export, import, and clear local data</h2>
        <p>Exports contain record metadata, dates, source links, version relationships, and local observations. They contain no uploaded documents because this workspace does not accept uploads. Review the export before sharing.</p>
        <div className="pllr-actions"><button type="button" onClick={exportBundle} disabled={!state.documents.length && !state.observations.length}>Download source bundle (JSON)</button><button type="button" className="pllr-button-secondary" onClick={() => window.print()}>Print current view</button><label className="pllr-file-label">Import validated JSON bundle<input type="file" accept=".json,application/json" onChange={importBundle} disabled={importBusy} /></label><button type="button" className="pllr-danger" onClick={() => { if (window.confirm('Clear all local record references, links, and observations from this browser?')) { clearLocal(); setMessage('Local register cleared.'); } }}>Clear this browser’s register</button></div>
        <p className="pllr-small">Import limit: 1 MB and 5,000 items. Imports are validated, merged without overwriting existing versions, and kept local. Local data can be deleted by clearing the register or browser storage.</p>
      </section>

      <footer className="pllr-footer">
        <p><strong>How to interpret this timeline:</strong> only the source document itself can establish what an authority published. An absent document is a coverage gap, not evidence of an unlawful act. Contact the issuing authority to confirm current status and jurisdiction.</p>
        <p>Source checks are reviewed every {SOURCE_REVIEW_DAYS} days. Material source claims link to an official portal and show a last-checked date. An unavailable or stale entry remains labelled; no missing fee, date, objection, decision, title, or outcome is estimated.</p>
      </footer>
    </div>
    {(error || message) && <div className="pllr-live" role={error ? 'alert' : 'status'}>{error || message}<button type="button" onClick={() => { setError(''); setMessage(''); }} aria-label="Dismiss message">Dismiss</button></div>}
  </main>;
}

