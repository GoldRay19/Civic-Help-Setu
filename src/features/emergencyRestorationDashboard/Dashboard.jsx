import { useMemo, useState } from 'react';
import {
  DASHBOARD_DISCLAIMER,
  EMPTY_DASHBOARD,
  RECORD_TYPES,
  SERVICE_TYPES,
  SOURCE_DIRECTORY,
  STATUS_TYPES,
} from './catalog.js';
import {
  buildExportBundle,
  deriveReviewQueue,
  evaluateRecord,
  filterRecords,
  groupTimeline,
  isReferenceStale,
  ingestVersions,
  validateDependency,
  validateAuditEntry,
} from './model.js';
import { clearDashboard, loadDashboard, saveDashboard } from './storage.js';
import './dashboard.css';

const today = () => new Date().toISOString().slice(0, 10);
const makeId = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function serviceLabel(id) {
  return SERVICE_TYPES.find((item) => item.id === id)?.label || id;
}

export default function Dashboard() {
  const [loaded] = useState(() => loadDashboard());
  const [state, setState] = useState(() => loaded.state);
  const [storageMessage, setStorageMessage] = useState(loaded.status === 'unavailable' ? 'Saved data could not be read. A blank local workspace is open.' : loaded.status === 'partial' ? 'Some saved entries failed validation and were omitted. Review your export or add clean source-linked records.' : '');
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState({ query: '', state: '', district: '', serviceId: '', status: '', recordType: '', fromDate: '', toDate: '' });
  const [form, setForm] = useState({
    scopeId: '', seriesId: '', jurisdictionState: '', district: '', ward: '', serviceId: SERVICE_TYPES[0].id,
    status: STATUS_TYPES[0].id, recordType: RECORD_TYPES[0].id, authority: '', sourceTitle: '',
    sourceUrl: '', availabilityStatus: 'not-checked', publishedAt: today(), effectiveAt: today(), lastVerifiedAt: today(),
  });
  const [dependencyForm, setDependencyForm] = useState({ scopeId: '', state: '', district: '', fromServiceId: SERVICE_TYPES[0].id, toServiceId: SERVICE_TYPES[1].id, relationshipType: 'working-hypothesis', sourceUrl: '', sourceTitle: '', authority: '', publishedAt: today(), effectiveAt: today(), lastVerifiedAt: today() });
  const [errors, setErrors] = useState([]);
  const [importError, setImportError] = useState('');

  const currentRecords = useMemo(() => {
    const latest = new Map();
    for (const record of state.records) {
      const key = `${record.jurisdiction.state}::${record.jurisdiction.district}::${record.seriesId}`;
      const previous = latest.get(key);
      if (!previous || previous.version < record.version) latest.set(key, record);
    }
    return [...latest.values()];
  }, [state.records]);
  const visibleRecords = useMemo(() => filterRecords(currentRecords, filter), [currentRecords, filter]);
  const timelines = useMemo(() => groupTimeline(state.records), [state.records]);
  const referenceDate = today();
  const reviewQueue = useMemo(() => deriveReviewQueue(currentRecords, state.dependencies, referenceDate), [currentRecords, state.dependencies, referenceDate]);
  const sourceConflicts = useMemo(() => {
    const groups = new Map();
    for (const record of currentRecords) {
      const key = `${record.jurisdiction.state}::${record.jurisdiction.district}::${record.scopeId}::${record.serviceId}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(record);
    }
    return [...groups.entries()].filter(([, records]) => new Set(records.map((record) => record.status)).size > 1);
  }, [currentRecords]);

  function persist(next, message = '') {
    setState(next);
    const result = saveDashboard(next);
    setStorageMessage(result.ok ? '' : result.reason);
    if (message) setNotice(message);
  }

  function addAudit(action, recordId) {
    return [...(state.audit || []), { action, recordId, at: new Date().toISOString() }];
  }

  function handleRecordSubmit(event) {
    event.preventDefault();
    const seriesId = form.seriesId.trim() || makeId('series');
    const prior = currentRecords.filter((record) => record.seriesId === seriesId && record.scopeId === form.scopeId.trim() && record.serviceId === form.serviceId && record.jurisdiction.state === form.jurisdictionState.trim() && record.jurisdiction.district === form.district.trim()).sort((a, b) => b.version - a.version)[0];
    const candidate = {
      id: makeId('restoration'),
      scopeId: form.scopeId.trim(),
      seriesId,
      version: prior ? prior.version + 1 : 1,
      supersedesId: prior?.id || null,
      jurisdiction: { country: 'IN', state: form.jurisdictionState, district: form.district, ward: form.ward },
      serviceId: form.serviceId,
      status: form.status,
      recordType: form.recordType,
      authority: { name: form.authority || (form.recordType === 'community-observation' ? 'Community observation' : ''), level: 'district or service authority not independently confirmed' },
      source: { title: form.sourceTitle || (form.recordType === 'community-observation' ? 'Community observation' : ''), url: form.sourceUrl, availabilityStatus: form.availabilityStatus, publishedAt: form.publishedAt, effectiveAt: form.effectiveAt, lastVerifiedAt: form.lastVerifiedAt },
    };
    const result = ingestVersions(state.records, [candidate]);
    if (result.errors.length) {
      setErrors(result.errors.flatMap((item) => item.errors));
      setNotice('Record was not saved. Correct the listed fields and retry.');
      return;
    }
    setErrors([]);
    persist({ ...state, records: result.records, audit: addAudit('version-added-unverified', result.added[0].id) }, prior ? 'A new version was appended. Earlier versions remain in the timeline.' : 'Source-linked entry saved locally as unverified.');
  }

  function handleDependencySubmit(event) {
    event.preventDefault();
    const result = validateDependency({
      id: makeId('dependency'), scopeId: dependencyForm.scopeId, jurisdiction: { state: dependencyForm.state, district: dependencyForm.district },
      fromServiceId: dependencyForm.fromServiceId, toServiceId: dependencyForm.toServiceId,
      relationshipType: dependencyForm.relationshipType,
      authority: { name: dependencyForm.authority },
      source: { url: dependencyForm.sourceUrl, title: dependencyForm.sourceTitle, publishedAt: dependencyForm.publishedAt, effectiveAt: dependencyForm.effectiveAt, lastVerifiedAt: dependencyForm.lastVerifiedAt },
    }, currentRecords);
    if (!result.valid) { setErrors(result.errors); return; }
    if (state.dependencies.some((item) => item.id === result.dependency.id)) { setErrors(['Duplicate dependency ID.']); return; }
    setErrors([]);
    persist({ ...state, dependencies: [...state.dependencies, result.dependency], audit: addAudit('dependency-added-unverified', result.dependency.id) }, 'Dependency saved as a descriptive link. It does not predict restoration.');
  }

  async function handleImport(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    setImportError('');
    if (!file) return;
    if (file.size > 1024 * 1024) { setImportError('Import is limited to 1 MB.'); return; }
    try {
      const bundle = JSON.parse(await file.text());
      if (bundle.schemaVersion !== 1 || !Array.isArray(bundle.records) || !Array.isArray(bundle.dependencies || [])) throw new Error('Select a version 1 dashboard export with record and dependency arrays.');
      const importedAudit = (bundle.audit || []).map(validateAuditEntry);
      if (!Array.isArray(bundle.audit || []) || importedAudit.some((item) => !item.valid)) throw new Error('The bundle contains malformed change-history entries.');
      const ingested = ingestVersions(state.records, bundle.records);
      const dependencyResults = (bundle.dependencies || []).map((item) => validateDependency(item, ingested.records));
      const dependencyErrors = dependencyResults.flatMap((item) => item.valid ? [] : item.errors);
      if (ingested.errors.length || dependencyErrors.length) {
        setImportError([...ingested.errors.flatMap((item) => item.errors), ...dependencyErrors].join(' '));
        return;
      }
      const dependencies = [...state.dependencies];
      for (const item of dependencyResults) {
        const existing = dependencies.find((candidate) => candidate.id === item.dependency.id);
        if (existing && JSON.stringify(existing) !== JSON.stringify(item.dependency)) {
          setImportError('A dependency ID already exists with different content. It was not overwritten.');
          return;
        }
        if (!existing) dependencies.push(item.dependency);
      }
      const audit = [...state.audit];
      for (const item of importedAudit) {
        if (!audit.some((existing) => existing.action === item.entry.action && existing.recordId === item.entry.recordId && existing.at === item.entry.at)) audit.push(item.entry);
      }
      persist({ ...state, records: ingested.records, dependencies, audit: [...audit, { action: 'bundle-imported', at: new Date().toISOString() }] }, `Import complete: ${ingested.added.length} new version(s), ${ingested.ignoredDuplicates.length} duplicate(s) ignored.`);
    } catch (error) {
      setImportError(error.message || 'File could not be read.');
    }
  }

  function exportBundle() {
    const content = JSON.stringify(buildExportBundle(state), null, 2);
    download(`emergency-restoration-workspace-${today()}.json`, content, 'application/json');
  }

  function resetWorkspace() {
    if (!window.confirm('Delete this browser’s locally saved restoration workspace? This cannot be undone.')) return;
    const cleared = clearDashboard();
    setState(EMPTY_DASHBOARD);
    setStorageMessage(cleared ? '' : 'Browser storage could not be cleared.');
    setNotice('Local workspace cleared.');
  }

  const recordTypeLabel = (record) => RECORD_TYPES.find((item) => item.id === record.recordType)?.label || 'Unclassified';

  return (
    <main className="erd-shell">
      <header className="erd-header">
        <p className="erd-kicker">District emergency coordination · source-linked workspace</p>
        <h1>Public service restoration dashboard</h1>
        <p className="erd-lede">Organize water, transport, health, power and other public-service notices by district. Compare update versions and see which sources need another look.</p>
      </header>

      <aside className="erd-callout" aria-label="Scope and emergency notice">
        <strong>Important:</strong> {DASHBOARD_DISCLAIMER}
      </aside>
      {storageMessage && <p role="alert" className="erd-alert">{storageMessage}</p>}
      {notice && <p role="status" className="erd-status">{notice}</p>}

      <section aria-labelledby="erd-sources-heading" className="erd-panel">
        <h2 id="erd-sources-heading">Official navigation sources</h2>
        <p>These are directory and alert-portal pointers, not a live restoration feed. Follow them to the relevant state or district authority and check the original notice before relying on it.</p>
        <ul className="erd-source-list">
          {SOURCE_DIRECTORY.map((source) => (
            <li key={source.id}>
              <h3><a href={source.url} target="_blank" rel="noreferrer">{source.title}</a></h3>
              <p>{source.authority} · {source.scope}</p>
              <p>Publication/effective date: not stated on this directory pointer · {isReferenceStale(source.lastVerifiedDate, today()) ? <strong className="erd-stale">Directory pointer last checked {source.lastVerifiedDate}; re-check source</strong> : <>Checked {source.lastVerifiedDate}</>} · Navigation reference only</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="erd-panel" aria-labelledby="erd-add-heading">
        <h2 id="erd-add-heading">Add a source-linked update</h2>
        <p>Entries stay in this browser and are marked unverified. Do not add names, phone numbers, account references, exact home addresses, medical details or credentials.</p>
        <form className="erd-form" onSubmit={handleRecordSubmit}>
          <label>State or Union Territory<input required maxLength="80" value={form.jurisdictionState} onChange={(event) => setForm({ ...form, jurisdictionState: event.target.value })} autoComplete="off" /></label>
          <label>District<input required maxLength="80" value={form.district} onChange={(event) => setForm({ ...form, district: event.target.value })} autoComplete="off" /></label>
          <label>Ward or broad locality (optional)<input maxLength="80" value={form.ward} onChange={(event) => setForm({ ...form, ward: event.target.value })} autoComplete="off" /></label>
          <label>Non-identifying incident group ID<input required pattern="[A-Za-z][A-Za-z0-9._:-]{2,79}" title="Use 3–80 letters, numbers, dots, colons, underscores or hyphens. Do not use a person's name or address." value={form.scopeId} onChange={(event) => setForm({ ...form, scopeId: event.target.value })} autoComplete="off" /></label>
          <label>Notice series ID <span>(leave blank for a new series; reuse an existing ID to append a version)</span><input pattern="[A-Za-z][A-Za-z0-9._:-]{2,79}" value={form.seriesId} onChange={(event) => setForm({ ...form, seriesId: event.target.value })} autoComplete="off" /></label>
          <label>Public service<select value={form.serviceId} onChange={(event) => setForm({ ...form, serviceId: event.target.value })}>{SERVICE_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          <label>Record lane<select value={form.recordType} onChange={(event) => setForm({ ...form, recordType: event.target.value })}>{RECORD_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          <label>Status as stated/reported<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>{STATUS_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          <label>Issuing authority or observation source<input required maxLength="120" value={form.authority} onChange={(event) => setForm({ ...form, authority: event.target.value })} autoComplete="off" /></label>
          <label>Source title<input required maxLength="160" value={form.sourceTitle} onChange={(event) => setForm({ ...form, sourceTitle: event.target.value })} autoComplete="off" /></label>
          <label>Source URL <span>(official lane requires a government URL)</span><input type="url" value={form.sourceUrl} onChange={(event) => setForm({ ...form, sourceUrl: event.target.value })} autoComplete="url" /></label>
          <label>Source access status (self-reported)<select value={form.availabilityStatus} onChange={(event) => setForm({ ...form, availabilityStatus: event.target.value })}><option value="not-checked">Not checked</option><option value="reported-unavailable">Reported unavailable</option></select></label>
          <label>Publication or observation date<input required type="date" value={form.publishedAt} onChange={(event) => setForm({ ...form, publishedAt: event.target.value })} /></label>
          <label>Effective or observation date<input required type="date" value={form.effectiveAt} onChange={(event) => setForm({ ...form, effectiveAt: event.target.value })} /></label>
          <label>{form.recordType === 'community-observation' ? 'Observation recorded date' : 'Source checked date'}<input required type="date" value={form.lastVerifiedAt} onChange={(event) => setForm({ ...form, lastVerifiedAt: event.target.value })} /></label>
          <p className="erd-form-note">Each save adds a version. Previous versions are preserved. A source URL and dates do not prove that a notice is current or accurate; editorial review is still required.</p>
          {errors.length > 0 && <ul className="erd-errors" role="alert">{errors.map((error, index) => <li key={`${error}-${index}`}>{error}</li>)}</ul>}
          <button type="submit">Save local unverified entry</button>
        </form>
      </section>

      <section className="erd-panel" aria-labelledby="erd-filter-heading">
        <h2 id="erd-filter-heading">Search and filter current source entries</h2>
        <div className="erd-filters">
          <label>Search by district, authority, source or incident ID<input value={filter.query} onChange={(event) => setFilter({ ...filter, query: event.target.value })} /></label>
          <label>State<input value={filter.state} onChange={(event) => setFilter({ ...filter, state: event.target.value })} /></label>
          <label>District<input value={filter.district} onChange={(event) => setFilter({ ...filter, district: event.target.value })} /></label>
          <label>Service<select value={filter.serviceId} onChange={(event) => setFilter({ ...filter, serviceId: event.target.value })}><option value="">All services</option>{SERVICE_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          <label>Status<select value={filter.status} onChange={(event) => setFilter({ ...filter, status: event.target.value })}><option value="">All statuses</option>{STATUS_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          <label>Record lane<select value={filter.recordType} onChange={(event) => setFilter({ ...filter, recordType: event.target.value })}><option value="">All lanes</option>{RECORD_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          <label>Published on or after<input type="date" value={filter.fromDate} onChange={(event) => setFilter({ ...filter, fromDate: event.target.value })} /></label>
          <label>Published on or before<input type="date" value={filter.toDate} onChange={(event) => setFilter({ ...filter, toDate: event.target.value })} /></label>
        </div>
        <p className="erd-small">Text search checks jurisdiction, authority, source title/link, incident group, service and status. Date filters use the source publication or observation date.</p>
        <div className="erd-result-actions"><p role="status">{visibleRecords.length} current {visibleRecords.length === 1 ? 'entry' : 'entries'} shown. Results are sorted by state, district, incident group and service.</p><button type="button" className="erd-secondary" onClick={() => setFilter({ query: '', state: '', district: '', serviceId: '', status: '', recordType: '', fromDate: '', toDate: '' })}>Reset filters</button></div>
        {visibleRecords.length === 0 ? <div className="erd-empty"><h3>No matching entries</h3><p>Nothing is preloaded as a live incident. Add an entry with a source or broaden the filters.</p></div> : (
          <div className="erd-table-wrap"><table>
            <caption>Current source entries. Each item remains unverified in this workspace.</caption>
            <thead><tr><th scope="col">Jurisdiction / group</th><th scope="col">Service</th><th scope="col">Status as reported</th><th scope="col">Source and freshness</th><th scope="col">Review state</th></tr></thead>
            <tbody>{visibleRecords.map((record) => {
              const health = evaluateRecord(record, referenceDate);
              return <tr key={record.id}>
                <td>{record.jurisdiction.state} · {record.jurisdiction.district}{record.jurisdiction.ward ? ` · ${record.jurisdiction.ward}` : ''}<br /><span>Group {record.scopeId}</span><br /><span>Series {record.seriesId} · version {record.version}</span></td>
                <td>{serviceLabel(record.serviceId)}</td>
                <td>{STATUS_TYPES.find((item) => item.id === record.status)?.label || record.status}<br /><span>{recordTypeLabel(record)}</span></td>
                <td>{record.authority.name}<br />{record.source.url ? <a href={record.source.url} target="_blank" rel="noreferrer">{record.source.title || 'Open source'}</a> : <span>{record.source.title}</span>}<br /><span>Published/effective: {record.source.publishedAt} / {record.source.effectiveAt}</span><br /><strong className={health.stale ? 'erd-stale' : 'erd-fresh'}>{health.stale ? 'Stale or date unavailable' : 'Checked within freshness window'} · checked {record.source.lastVerifiedAt}</strong>{record.source.availabilityStatus === 'reported-unavailable' && <><br /><strong className="erd-stale">Link reported unavailable; not independently checked</strong></>}</td>
                <td><strong>Unverified</strong><br /><span>Not an official restoration confirmation</span></td>
              </tr>;
            })}</tbody>
          </table></div>
        )}
      </section>

      <section className="erd-panel" aria-labelledby="erd-deps-heading">
        <h2 id="erd-deps-heading">Record a service relationship</h2>
        <p>Relationships may help readers understand a notice sequence. They do not establish cause, dependency, readiness or predicted restoration.</p>
        <form className="erd-form erd-compact-form" onSubmit={handleDependencySubmit}>
          <label>Incident group<input required value={dependencyForm.scopeId} onChange={(event) => setDependencyForm({ ...dependencyForm, scopeId: event.target.value })} /></label>
          <label>State<input required value={dependencyForm.state} onChange={(event) => setDependencyForm({ ...dependencyForm, state: event.target.value })} /></label>
          <label>District<input required value={dependencyForm.district} onChange={(event) => setDependencyForm({ ...dependencyForm, district: event.target.value })} /></label>
          <label>One service<input type="text" readOnly value={serviceLabel(dependencyForm.fromServiceId)} aria-label="First service in relationship" /><select aria-label="Choose first service" value={dependencyForm.fromServiceId} onChange={(event) => setDependencyForm({ ...dependencyForm, fromServiceId: event.target.value })}>{SERVICE_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          <label>Related service<select value={dependencyForm.toServiceId} onChange={(event) => setDependencyForm({ ...dependencyForm, toServiceId: event.target.value })}>{SERVICE_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          <label>Relationship basis<select value={dependencyForm.relationshipType} onChange={(event) => setDependencyForm({ ...dependencyForm, relationshipType: event.target.value })}><option value="working-hypothesis">Working hypothesis / descriptive link</option><option value="official-source-linked">Explicitly linked in an official source</option></select></label>
          {dependencyForm.relationshipType === 'official-source-linked' && <>
            <label>Issuing authority<input required maxLength="120" value={dependencyForm.authority} onChange={(event) => setDependencyForm({ ...dependencyForm, authority: event.target.value })} /></label>
            <label>Source title<input required maxLength="160" value={dependencyForm.sourceTitle} onChange={(event) => setDependencyForm({ ...dependencyForm, sourceTitle: event.target.value })} /></label>
            <label>Official source URL<input required type="url" value={dependencyForm.sourceUrl} onChange={(event) => setDependencyForm({ ...dependencyForm, sourceUrl: event.target.value })} /></label>
            <label>Publication date<input required type="date" value={dependencyForm.publishedAt} onChange={(event) => setDependencyForm({ ...dependencyForm, publishedAt: event.target.value })} /></label>
            <label>Effective date<input required type="date" value={dependencyForm.effectiveAt} onChange={(event) => setDependencyForm({ ...dependencyForm, effectiveAt: event.target.value })} /></label>
            <label>Source checked date<input required type="date" value={dependencyForm.lastVerifiedAt} onChange={(event) => setDependencyForm({ ...dependencyForm, lastVerifiedAt: event.target.value })} /></label>
          </>}
          <button type="submit">Add relationship</button>
        </form>
        {state.dependencies.length === 0 ? <div className="erd-empty"><h3>No service relationships recorded</h3><p>Relationships are never inferred from co-occurring notices.</p></div> : <ul className="erd-dependency-list">{state.dependencies.map((item) => <li key={item.id}><strong>{serviceLabel(item.fromServiceId)} ↔ {serviceLabel(item.toServiceId)}</strong> · {item.jurisdiction.state}, {item.jurisdiction.district} · group {item.scopeId}<br /><span>{item.relationshipType === 'official-source-linked' ? <>{item.source?.title} · {item.source?.authority} · published {item.source?.publishedAt} · effective {item.source?.effectiveAt} · checked {item.source?.lastVerifiedAt} · unverified · <a href={item.sourceUrl} target="_blank" rel="noreferrer">source</a></> : 'Working hypothesis; unverified and not causal'}</span></li>)}</ul>}
      </section>

      <section className="erd-panel" aria-labelledby="erd-review-heading">
        <h2 id="erd-review-heading">Local review queue</h2>
        <p>Items appear here when a source entry is unreviewed, stale, has conflicting source-reported statuses, or uses an unsourced relationship. This is a browser-local queue, not a submission to a maintainer or government agency.</p>
        <p><strong>{reviewQueue.length}</strong> {reviewQueue.length === 1 ? 'item needs' : 'items need'} attention · <strong>{sourceConflicts.length}</strong> source conflict {sourceConflicts.length === 1 ? 'group' : 'groups'}</p>
        {reviewQueue.length === 0 ? <div className="erd-empty"><h3>Review queue is clear</h3><p>There are no entries in this local workspace.</p></div> : <ul className="erd-review-list">{reviewQueue.map((item) => <li key={item.id}><strong>{item.jurisdiction.state}, {item.jurisdiction.district} · {serviceLabel(item.serviceId)}</strong><p>{item.reasons.join('; ')}</p>{item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noreferrer">Open referenced source</a>}</li>)}</ul>}
      </section>

      <section className="erd-panel" aria-labelledby="erd-history-heading">
        <h2 id="erd-history-heading">Version history by jurisdiction and incident</h2>
        {timelines.length === 0 ? <div className="erd-empty"><h3>No notice history yet</h3><p>When a notice changes, reuse its notice series ID and append a version. Earlier versions are retained.</p></div> : <ol className="erd-timelines">{timelines.map((timeline) => <li key={timeline.key}><h3>{timeline.jurisdiction.state} · {timeline.jurisdiction.district} · group {timeline.scopeId}</h3><ol>{timeline.versions.map((record) => <li key={record.id}><strong>Version {record.version}</strong> · series {record.seriesId} · {serviceLabel(record.serviceId)} · {record.source.publishedAt} · {STATUS_TYPES.find((item) => item.id === record.status)?.label || record.status}<br /><span>{recordTypeLabel(record)} · unverified source entry · {record.source.url ? <a href={record.source.url} target="_blank" rel="noreferrer">source</a> : 'no public source URL'}</span></li>)}</ol></li>)}</ol>}
      </section>

      <section className="erd-panel" aria-labelledby="erd-audit-heading">
        <h2 id="erd-audit-heading">Local change history</h2>
        {state.audit.length === 0 ? <div className="erd-empty"><h3>No local changes recorded</h3><p>New versions, relationships and imports will be listed here.</p></div> : <ol className="erd-timelines">{[...state.audit].reverse().map((entry, index) => <li key={`${entry.action}-${entry.recordId || 'bundle'}-${entry.at}-${index}`}><strong>{entry.action.replaceAll('-', ' ')}</strong>{entry.recordId ? ` · ${entry.recordId}` : ''} · {entry.at}</li>)}</ol>}
      </section>

      <section className="erd-panel" aria-labelledby="erd-data-heading">
        <h2 id="erd-data-heading">Private local data and export</h2>
        <p>Records, relationship links and the change log are saved in this browser only. No uploads or automatic submissions are performed. Exported bundles include sources and methodology; check them before sharing.</p>
        <div className="erd-actions"><button type="button" onClick={exportBundle}>Download source bundle (JSON)</button><label className="erd-file-button">Import validated source bundle<input type="file" accept="application/json,.json" onChange={handleImport} /></label><button type="button" className="erd-danger" onClick={resetWorkspace}>Delete local workspace</button></div>
        {importError && <p role="alert" className="erd-alert">{importError}</p>}
        <p className="erd-small">Import limit: 1 MB. Imports validate schema, URLs, dates, jurisdiction references and version links. Existing record versions are never overwritten.</p>
      </section>
    </main>
  );
}
