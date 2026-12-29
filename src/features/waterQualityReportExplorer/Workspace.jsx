import { useMemo, useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { useSourceReviews } from '../../hooks/useSourceReviews';
import { filterReports, ingestReports, sourceFreshness, sourceReviewStatus, validateObservation, WATER_REPORT_SCHEMA_VERSION, MAX_IMPORT_BYTES } from './model';
import { sourceCatalog, validateSourceCatalog } from './catalog';
import './workspace.css';

const endpoint = '/api/water-quality-report-sources';
const blankFilters = { query: '', state: '', district: '', block: '', ward: '', zone: '', laboratory: '', parameter: '', sampleType: '', noticeStatus: '', origin: '', sourceStatus: '', dateFrom: '', dateTo: '' };
const day = () => new Date().toISOString().slice(0, 10);
const choices = (records, path) => [...new Set(records.map(record => path(record)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en'));

function sourceStatusLabel(status) {
  return ({
    'reviewed-recently': 'Recently reviewed source', stale: 'Source review is stale', unverified: 'Source review date unavailable',
    'review-unavailable': 'Review service unavailable', withheld: 'Source record withheld for review', 'reported-for-review': 'Source issue awaiting editorial review', unavailable: 'Source marked unavailable',
  })[status] || 'Source status unknown';
}

function SourceCard({ record, review, reviewState, submit, admin }) {
  const [message, setMessage] = useState('');
  const status = sourceReviewStatus(record, review, day());
  async function report(reason) {
    setMessage('Sending a source-only correction flag…');
    try {
      await submit(record, review?.revision || 0, 'submit', reason, admin);
      setMessage('Correction flag recorded for editorial review. No water-service complaint was filed.');
    } catch {
      setMessage('Could not record the flag. Check the connection and try again.');
    }
  }
  async function decide(action) {
    const reason = action === 'publish' ? 'verified' : 'changed';
    setMessage('Saving editorial decision…');
    try {
      await submit(record, review?.revision || 0, action, reason, admin);
      setMessage('Editorial decision recorded in the source review history.');
    } catch {
      setMessage('Decision was not recorded. Refresh the source state and try again.');
    }
  }
  const checked = review?.checked || record.source.checked;
  return <article className="wqre-source-card">
    <h3>{record.source.title}</h3>
    <p><strong>Issuing authority:</strong> {record.source.authority}</p>
    <p><strong>Jurisdiction:</strong> {record.jurisdiction}</p>
    <p><strong>Publication date:</strong> {record.source.publicationDate || 'Not confirmed in the source metadata'}</p>
    <p><strong>Last checked:</strong> {checked || 'Unknown'} · {sourceStatusLabel(status)}</p>
    <p>{record.source.note}</p>
    <p><a href={record.source.url} target="_blank" rel="noreferrer">Open original source</a></p>
    <p className="wqre-small">A recent link check is not a verification of any result or a statement about water safety.</p>
    {admin ? <div className="wqre-actions">
      <button type="button" onClick={() => decide('publish')} disabled={reviewState === 'loading'}>Confirm source record</button>
      <button type="button" className="wqre-secondary" onClick={() => decide('withhold')} disabled={reviewState === 'loading'}>Withhold for correction</button>
    </div> : <div className="wqre-actions">
      <button type="button" onClick={() => report('broken')} disabled={reviewState === 'loading'}>Report broken link</button>
      <button type="button" className="wqre-secondary" onClick={() => report('changed')} disabled={reviewState === 'loading'}>Report changed source</button>
      <button type="button" className="wqre-secondary" onClick={() => report('conflict')} disabled={reviewState === 'loading'}>Report conflicting source</button>
    </div>}
    <p role="status" aria-live="polite">{message}</p>
  </article>;
}

function ReportCard({ record }) {
  const freshness = sourceFreshness(record.report.source, day());
  return <article className="wqre-report-card">
    <header>
      <h3>{record.report.id}</h3>
      <span className="wqre-badge">User-imported · unverified</span>
    </header>
    <p><strong>Sampling:</strong> {record.sampling.date} · {record.sampling.sampleType}</p>
    <p><strong>Coverage:</strong> {[record.jurisdiction.state, record.jurisdiction.district, record.jurisdiction.block, record.jurisdiction.ward, record.jurisdiction.supplyZone].filter(Boolean).join(' · ')}{!record.jurisdiction.ward ? ' · ward not provided' : ''}</p>
    <p><strong>Laboratory:</strong> {record.laboratory.name} · responsible authority: {record.laboratory.responsibleAuthority}</p>
    <p><strong>Report date:</strong> {record.report.reportDate} · <strong>Version:</strong> {record.version}{record.version > 1 ? ` · preceding version ${record.previousVersion} must also be present to inspect history` : ''}</p>
    <p><strong>Source date supplied by importer:</strong> {record.report.source.lastVerifiedDate} · {freshness === 'stale' ? 'Older than the 90-day review threshold' : freshness === 'unverified' ? 'Unknown or invalid' : 'Within the 90-day review window'} · This date has not been editor-confirmed.</p>
    {record.report.parameters.length ? <div className="wqre-table-wrap" role="region" aria-label={`Parameters in report ${record.report.id}`} tabIndex="0">
      <table><caption>Values transcribed from the user-imported report. No threshold or safety interpretation is applied.</caption><thead><tr><th scope="col">Parameter</th><th scope="col">Value as supplied</th><th scope="col">Unit</th><th scope="col">Method</th></tr></thead>
        <tbody>{record.report.parameters.map(parameter => <tr key={`${parameter.code}:${parameter.name}`}><th scope="row">{parameter.name}</th><td>{parameter.value == null ? 'Not supplied · unknown' : parameter.value}</td><td>{parameter.unit || 'Not supplied'}</td><td>{parameter.method || 'Not supplied'}</td></tr>)}</tbody>
      </table>
    </div> : <p className="wqre-unknown"><strong>Parameter values:</strong> Not present in this record. Their absence does not indicate a safe result.</p>}
    {record.notices?.length ? <div className="wqre-related-notices"><h4>Related public notices · user-transcribed, unverified</h4><ul>{record.notices.map(notice => <li key={notice.id}><a href={notice.url} target="_blank" rel="noreferrer">{notice.title}</a> · {notice.authority} · date supplied: {notice.publishedDate} · supplied status: {notice.status}</li>)}</ul></div> : <p><strong>Related corrective notice:</strong> None linked in this import. Absence of a notice here is not evidence that no notice exists.</p>}
    <p><strong>Source:</strong> <a href={record.report.source.url} target="_blank" rel="noreferrer">{record.report.source.title}</a> · {record.report.source.authority}</p>
    <p><strong>Source publication date:</strong> {record.report.source.publicationDate || 'Not provided'} · <strong>Retrieved:</strong> {record.report.source.retrievedAt}</p>
    {record.report.source.checksum && <p><strong>Document checksum:</strong> <code>{record.report.source.checksum}</code></p>}
    <p className="wqre-disclaimer">Importing a report does not authenticate it. Confirm the complete report and sampling context with its issuing authority. A sample result is not a current tap-water assessment.</p>
  </article>;
}

export default function Workspace() {
  const auth = useOptionalAuth();
  const admin = auth?.user?.isClerk && auth.user.role === 'admin' ? auth : null;
  const reviews = useSourceReviews(endpoint, { records: sourceCatalog, partial: validateSourceCatalog().length > 0 });
  const [records, setRecords] = useState([]);
  const [importIssues, setImportIssues] = useState([]);
  const [message, setMessage] = useState('No official sample-level reports are bundled. Add a public report file to inspect it locally.');
  const [filters, setFilters] = useState(blankFilters);
  const [page, setPage] = useState(1);
  const [reviewQueue, setReviewQueue] = useState(false);
  const [observations, setObservations] = useState([]);
  const [observationMessage, setObservationMessage] = useState('');

  const resultRows = useMemo(() => filterReports(records, filters).filter(record => {
    if (filters.origin && record.recordOrigin !== filters.origin) return false;
    if (filters.sampleType && record.sampling.sampleType !== filters.sampleType) return false;
    if (filters.sourceStatus && sourceFreshness(record.report.source, day()) !== filters.sourceStatus) return false;
    if (filters.noticeStatus && !record.notices?.some(notice => notice.status === filters.noticeStatus)) return false;
    if (filters.dateFrom && record.sampling.date < filters.dateFrom) return false;
    if (filters.dateTo && record.sampling.date > filters.dateTo) return false;
    return true;
  }), [records, filters]);
  const pageCount = Math.max(1, Math.ceil(resultRows.length / 25));
  const visibleRows = resultRows.slice((page - 1) * 25, page * 25);
  const sourceRows = sourceCatalog.map(record => ({
    record,
    review: reviews.reviews[record.id],
    status: sourceReviewStatus(record, reviews.reviews[record.id], day()),
  }));
  const visibleSources = sourceRows.filter(item => !reviewQueue || item.status !== 'reviewed-recently');

  function setField(name, value) { setPage(1); setFilters(previous => ({ ...previous, [name]: value })); }
  async function importFile(file) {
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES || !(file.type === 'application/json' || file.name.toLowerCase().endsWith('.json'))) {
      setMessage('Import not read. Choose a JSON file up to 1 MB.');
      return;
    }
    try {
      setMessage('Reading and validating this file locally…');
      const payload = JSON.parse(await file.text());
      const result = ingestReports(payload, day());
      const merged = ingestReports({ schemaVersion: WATER_REPORT_SCHEMA_VERSION, records: [...records, ...result.records] }, day());
      const issues = [...result.issues, ...merged.issues];
      setRecords(merged.records);
      setImportIssues(issues);
      setPage(1);
      setMessage(`${merged.records.length} report version${merged.records.length === 1 ? '' : 's'} held in this page only. They remain unverified and are not uploaded or saved.`);
      if (issues.length) setMessage(`${merged.records.length} record version(s) held locally; ${issues.length} item(s) held for review or rejected. See the import issues below.`);
    } catch {
      setMessage('Import not read. The file is not valid JSON.');
    }
  }
  function exportResults() {
    const payload = { schemaVersion: WATER_REPORT_SCHEMA_VERSION, exportedAt: new Date().toISOString(), disclaimer: 'User-imported data; not authenticated. No safety conclusion is made.', records: resultRows };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'water-quality-report-source-bundle.json';
    anchor.click();
    URL.revokeObjectURL(url);
  }
  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ schemaVersion: WATER_REPORT_SCHEMA_VERSION, records: [] }, null, 2)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'water-quality-report-import-template.json';
    anchor.click();
    URL.revokeObjectURL(url);
  }
  function addObservation(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const item = { state: form.get('state').trim(), district: form.get('district').trim(), ward: form.get('ward').trim() || null,
      date: form.get('date'), category: form.get('category'), note: form.get('note').trim() };
    const errors = validateObservation(item, day());
    if (errors.length) { setObservationMessage(errors.join(' ')); return; }
    setObservations(previous => [{ ...item, id: `observation-${previous.length + 1}` }, ...previous]);
    setObservationMessage('Observation added to this page only. It is not a laboratory result or public submission.');
    event.currentTarget.reset();
  }

  return <main className="wqre">
    <header className="wqre-hero">
      <p className="wqre-eyebrow">Public source explorer · schema v{WATER_REPORT_SCHEMA_VERSION}</p>
      <h1>Drinking-water laboratory reports and ward coverage</h1>
      <p>Find and organize sourced reports by sampling date, laboratory and service area. A report concerns a particular sample and time; it does not establish the quality of a tap today.</p>
      <div className="wqre-notice" role="note"><strong>No report means unknown.</strong> Missing reports, missing parameters, blank values or no ward match are not evidence that water is safe. This tool does not diagnose water safety or apply quality thresholds.</div>
      <p><a className="wqre-primary-link" href="https://ejalshakti.gov.in/WQMIS/Main/report" target="_blank" rel="noreferrer">Open official JJM-WQMIS public reports</a></p>
      <p className="wqre-muted">The source catalogue and review flags are available offline. The official portal and its report fields require a network connection. Nothing here is submitted to a government service.</p>
    </header>

    <section aria-labelledby="wqre-source-heading">
      <div className="wqre-section-heading"><div><h2 id="wqre-source-heading">Official source catalogue</h2><p>Sources are linked to their issuing authority and jurisdiction. “Last checked” records the app’s source review date, not a report date or guarantee of current availability.</p></div>
        <button type="button" className="wqre-secondary" onClick={reviews.reload} disabled={reviews.status === 'loading'}>Refresh review status</button>
      </div>
      <p role="status" aria-live="polite">{reviews.status === 'offline' ? 'Offline. Source records remain visible; review status may be old.' : reviews.status === 'failed' ? 'Review service unavailable. Source records remain visible; try again later.' : reviews.status === 'loading' ? 'Loading editorial source reviews…' : reviews.status === 'partial' ? 'Some source review records are unavailable. Missing review state is shown as unknown.' : 'Editorial source review status loaded.'}</p>
      <label className="wqre-check"><input type="checkbox" checked={reviewQueue} onChange={event => setReviewQueue(event.target.checked)} /> Show source records needing review ({sourceRows.filter(item => item.status !== 'reviewed-recently').length})</label>
      <div className="wqre-source-grid">{visibleSources.map(({ record, review }) => <SourceCard key={record.id} record={record} review={review} reviewState={reviews.status} submit={reviews.submit} admin={admin} />)}</div>
      {!visibleSources.length && <p>No source records currently match this queue. A missing review service is shown as unknown, not approved.</p>}
      {validateSourceCatalog().map(issue => <p className="wqre-issue" key={issue.id}>{issue.id}: {issue.reason}. Held for correction.</p>)}
    </section>

    <section aria-labelledby="wqre-dataset-heading">
      <h2 id="wqre-dataset-heading">Explore report records</h2>
      <p>There are no sample-level government results bundled with this feature. Import a public report JSON file to filter and compare its recorded sample context. Imports are unverified, remain in memory for this page only, and are discarded when you leave or refresh.</p>
      <div className="wqre-actions"><button type="button" className="wqre-secondary" onClick={downloadTemplate}>Download empty JSON template</button></div>
      <label className="wqre-file">Import a public report JSON file<input type="file" accept=".json,application/json" onChange={event => importFile(event.target.files?.[0])} /></label>
      <p role="status" aria-live="polite">{message}</p>
      <div className="wqre-filters">
        <label>Search report, source, location or parameter<input type="search" maxLength="120" value={filters.query} onChange={event => setField('query', event.target.value)} /></label>
        {[
          ['state', 'State / UT', record => record.jurisdiction.state], ['district', 'District', record => record.jurisdiction.district],
          ['block', 'Block / sub-district', record => record.jurisdiction.block], ['ward', 'Ward', record => record.jurisdiction.ward],
          ['zone', 'Supply zone', record => record.jurisdiction.supplyZone], ['laboratory', 'Laboratory', record => record.laboratory.name],
          ['parameter', 'Parameter', record => record.report.parameters.map(item => item.name)],
          ['sampleType', 'Sampling type', record => record.sampling.sampleType],
        ].map(([key, label, get]) => {
          const values = choices(records, record => Array.isArray(get(record)) ? get(record).join('\u0000') : get(record));
          return <label key={key}>{label}<select value={filters[key]} onChange={event => setField(key, event.target.value)}><option value="">All</option>{values.flatMap(value => value.split('\u0000')).filter(Boolean).map(value => <option key={value}>{value}</option>)}</select></label>;
        })}
        <label>Record origin<select value={filters.origin} onChange={event => setField('origin', event.target.value)}><option value="">All origins</option><option value="user-transcribed">User-transcribed from cited source · unverified</option></select></label>
        <label>Importer-provided source date<select value={filters.sourceStatus} onChange={event => setField('sourceStatus', event.target.value)}><option value="">All source date states</option><option value="reviewed-recently">Within 90-day review threshold · unverified</option><option value="stale">Older than review threshold</option><option value="unverified">Unknown / invalid date</option></select></label>
        <label>Related notice status<select value={filters.noticeStatus} onChange={event => setField('noticeStatus', event.target.value)}><option value="">All notice states</option><option value="published">Published</option><option value="superseded">Superseded</option><option value="withdrawn">Withdrawn</option><option value="unavailable">Unavailable</option></select></label>
        <label>Sample date from<input type="date" value={filters.dateFrom} onChange={event => setField('dateFrom', event.target.value)} /></label>
        <label>Sample date to<input type="date" value={filters.dateTo} onChange={event => setField('dateTo', event.target.value)} /></label>
      </div>
      <div className="wqre-actions"><button type="button" className="wqre-secondary" onClick={() => { setFilters(blankFilters); setPage(1); }}>Reset filters</button><button type="button" onClick={exportResults} disabled={!resultRows.length}>Export filtered source bundle</button><button type="button" className="wqre-secondary" onClick={() => { setRecords([]); setImportIssues([]); setPage(1); setMessage('Local imports cleared from this page.'); }}>Clear imported records</button></div>
      <p role="status" aria-live="polite">{resultRows.length} user-imported report version{resultRows.length === 1 ? '' : 's'} match these filters. Showing page {Math.min(page, pageCount)} of {pageCount}. No official verification is implied.</p>
      {pageCount > 1 && <nav className="wqre-pagination" aria-label="Report result pages"><button type="button" className="wqre-secondary" disabled={page <= 1} onClick={() => setPage(value => Math.max(1, value - 1))}>Previous page</button><span>Page {page} of {pageCount}</span><button type="button" className="wqre-secondary" disabled={page >= pageCount} onClick={() => setPage(value => Math.min(pageCount, value + 1))}>Next page</button></nav>}
      {importIssues.length > 0 && <div className="wqre-issue-list" aria-labelledby="wqre-import-issues"><h3 id="wqre-import-issues">Import items held for review</h3>{importIssues.map((issue, index) => <p className="wqre-issue" key={`${issue.id}:${issue.code}:${index}`}><strong>{issue.id} · {issue.code}:</strong> {issue.message}</p>)}</div>}
      {resultRows.length ? <div className="wqre-results">{visibleRows.map(record => <ReportCard key={`${record.id}@${record.version}`} record={record} />)}</div> : <div className="wqre-empty"><h3>No report records match</h3><p>No sample-level report data is preloaded. Import a source-linked report or reset the filters. An empty result is a coverage gap, not a water-quality finding.</p></div>}
    </section>

    <section aria-labelledby="wqre-observation-heading">
      <h2 id="wqre-observation-heading">Separate community observation</h2>
      <p>Keep a short, coarse-location observation separate from laboratory results. It stays only in this page’s memory, is not shared or moderated here, and disappears on refresh. Do not include names, phone numbers, home addresses, health details, exact coordinates or credentials.</p>
      <form className="wqre-observation-form" onSubmit={addObservation}>
        <label>Observation state / UT<input name="state" required maxLength="100" /></label>
        <label>Observation district<input name="district" required maxLength="100" /></label>
        <label>Ward, if known<input name="ward" maxLength="100" /></label>
        <label>Observation date<input name="date" type="date" max={day()} required /></label>
        <label>Category<select name="category"><option value="appearance">Appearance</option><option value="taste-or-odour">Taste or odour</option><option value="supply-interruption">Supply interruption</option><option value="public-notice">Public notice</option><option value="other">Other</option></select></label>
        <label className="wqre-wide">Short factual note<textarea name="note" required maxLength="280" rows="3" /></label>
        <div><button type="submit">Add local observation</button></div>
      </form>
      <p role="status" aria-live="polite">{observationMessage}</p>
      {observations.length > 0 ? <ul className="wqre-observation-list">{observations.map(item => <li key={item.id}><strong>Community observation · unverified · local only</strong><br />{item.date} · {item.state} · {item.district}{item.ward ? ` · ${item.ward}` : ''} · {item.category}<p>{item.note}</p></li>)}</ul> : <p>No community observations in this page session.</p>}
    </section>
    <footer><h2>How to read gaps</h2><p>Coverage filters show only the geography explicitly present in an imported report. A ward count or no-result row is never inferred from a state or district total. Values remain as transcribed; missing values are labelled unknown. For urgent concerns, follow current instructions from the competent local public-health or water-supply authority.</p></footer>
  </main>;
}
