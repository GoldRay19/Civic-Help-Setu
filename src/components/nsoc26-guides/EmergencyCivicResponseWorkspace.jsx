import { useMemo, useState } from 'react';
import {
  validateIncidentFields, validateNoticeRecord, makeLocalIncidentReference,
  findPossibleIncidentDuplicate, classifySourceFreshness, buildLocalIncidentPacket,
  getWorkspaceAvailability, buildLocalExport, isIncidentHttpsUrl,
} from './emergencyCivicResponseEngine';
import './EmergencyCivicResponseWorkspace.css';

function downloadFile(filename, value, type = 'application/json;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([value], { type }));
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename;
  document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
}

function Field({ field, value, onChange, error }) {
  const common = { value: value || '', onChange: (event) => onChange(field.name, event.target.value), maxLength: field.maxLength || 240 };
  return <label className="ecw-field"><span>{field.label}{field.required ? ' *' : ''}</span>
    {field.type === 'select' ? <select {...common}><option value="">Choose an option</option>{field.options.map((option) => <option key={option}>{option}</option>)}</select>
      : field.type === 'textarea' ? <textarea {...common} rows={3} placeholder={field.placeholder || ''} />
        : <input {...common} type={field.type || 'text'} placeholder={field.placeholder || ''} />}
    <small>{String(value || '').length}/{field.maxLength || 240}</small>
    {error && <small className="ecw-error">{error}</small>}
  </label>;
}

export default function EmergencyCivicResponseWorkspace({ guide }) {
  const config = guide.workspaceConfig;
  const [tab, setTab] = useState('report');
  const [values, setValues] = useState({});
  const [noticeValues, setNoticeValues] = useState({});
  const [notices, setNotices] = useState(config.initialNotices || []);
  const [reports, setReports] = useState([]);
  const [checklist, setChecklist] = useState([]);
  const [errors, setErrors] = useState({});
  const [noticeErrors, setNoticeErrors] = useState({});
  const [message, setMessage] = useState('');
  const [packet, setPacket] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [domainValues, setDomainValues] = useState({});
  const [domainErrors, setDomainErrors] = useState({});
  const [domainRecords, setDomainRecords] = useState(config.domainWorkflow?.initialRecords || []);
  const [domainQuery, setDomainQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState('all');
  const [domainDraft, setDomainDraft] = useState('');
  const [domainMessage, setDomainMessage] = useState('');
  const specialist = Boolean(config.domainWorkflow && config.domainRules);
  const domainWorkflow = config.domainWorkflow;
  const domainRules = config.domainRules;
  const availability = getWorkspaceAvailability({ ...config, notices });
  const taskCount = config.checklistGroups.reduce((count, group) => count + group.items.length, 0);
  const progress = Math.round(checklist.length / taskCount * 100);
  const visibleNotices = notices.filter((item) => [item.title, item.area, item.authority, item.category].join(' ').toLowerCase().includes(query.toLowerCase()) && (filter === 'all' || item.status === filter));
  const visibleDomainRecords = specialist ? domainRecords.filter((item) => {
    const title = String(item[domainWorkflow.titleField] || '');
    const area = String(item[domainWorkflow.areaField] || '');
    const text = [title, area, item.category, item.authority, item.summary].join(' ').toLowerCase();
    const classification = domainRules.classifyRecord(item, domainWorkflow);
    return text.includes(domainQuery.toLowerCase()) && (domainFilter === 'all' || item[domainWorkflow.statusField] === domainFilter || classification.state === domainFilter);
  }) : [];
  const domainSummary = specialist ? domainRules.summarize(domainRecords, domainWorkflow) : {};

  function updateValue(name, value) { setValues((current) => ({ ...current, [name]: value })); setErrors((current) => ({ ...current, [name]: '' })); setPacket(''); }
  function updateNotice(name, value) { setNoticeValues((current) => ({ ...current, [name]: value })); setNoticeErrors((current) => ({ ...current, [name]: '' })); }
  function toggleTask(id) { setChecklist((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]); }
  function updateDomainValue(name, value) {
    setDomainValues((current) => ({ ...current, [name]: value }));
    setDomainErrors((current) => ({ ...current, [name]: '' }));
    setDomainDraft('');
  }
  function prepareDomainEntry(event) {
    event.preventDefault();
    const nextErrors = domainRules.validateEntry(domainValues, domainWorkflow);
    setDomainErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setDomainDraft('');
      setDomainMessage('Review the highlighted fields before saving this local record.');
      return;
    }
    const duplicate = domainRules.findDuplicate(domainValues, domainRecords, domainWorkflow);
    const record = domainRules.createEntry(domainValues, domainRecords.length + 1, domainWorkflow);
    const nextRecord = { ...record, possibleDuplicate: Boolean(duplicate), duplicateOf: duplicate?.localReference || '' };
    setDomainRecords((current) => [...current, nextRecord]);
    setDomainDraft(domainRules.buildDraft(nextRecord, domainWorkflow));
    setDomainValues({});
    setDomainMessage(duplicate ? 'A similar record exists in this session. Review both records before taking action.' : 'Local record prepared. It has not been sent to an authority.');
  }
  function changeDomainStatus(record, nextStatus) {
    const decision = domainRules.canTransition(record, nextStatus, domainWorkflow);
    if (!decision.allowed) {
      setDomainMessage(decision.reason || 'This status transition is not allowed by the local workflow.');
      return;
    }
    setDomainRecords((current) => current.map((item) => item.localReference === record.localReference ? { ...item, [domainWorkflow.statusField]: nextStatus, locallyUpdatedAt: new Date().toISOString() } : item));
    setDomainMessage('Local status updated. This does not change an authority record.');
  }
  function prepareReport(event) {
    event.preventDefault();
    const nextErrors = validateIncidentFields(config.reportFields, values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) { setPacket(''); setMessage('Review the highlighted fields before preparing a local report.'); return; }
    const duplicate = findPossibleIncidentDuplicate(values, reports);
    const reference = makeLocalIncidentReference(config.issueId);
    const record = { ...values, localReference: reference, createdAt: new Date().toISOString(), localStatus: 'Prepared locally', possibleDuplicate: Boolean(duplicate) };
    setReports((current) => [...current, record]);
    setPacket(buildLocalIncidentPacket(config, values, checklist, reference, Boolean(duplicate)));
    setMessage(duplicate ? 'A similar local draft exists. Compare them before taking further action.' : 'Local preparation record created. Nothing was submitted.');
    setTab('followup');
  }
  function addNotice(event) {
    event.preventDefault();
    const nextErrors = validateNoticeRecord(config.noticeFields, noticeValues);
    setNoticeErrors(nextErrors);
    if (Object.keys(nextErrors).length) { setMessage('Complete the notice fields and provide an official HTTPS source.'); return; }
    const notice = { ...noticeValues, localId: 'NOTICE-' + Date.now().toString(36).toUpperCase(), status: noticeValues.status || 'unverified', addedAt: new Date().toISOString() };
    setNotices((current) => [...current, notice]);
    setNoticeValues({});
    setMessage('Notice added to this page session only. The source and status still require independent authority confirmation.');
  }
  const summary = useMemo(() => ({
    reports: reports.length,
    possibleDuplicates: reports.filter((item) => item.possibleDuplicate).length,
    notices: notices.length,
    staleNotices: notices.filter((item) => classifySourceFreshness(item.verifiedAt).state === 'stale').length,
  }), [reports, notices]);

  return <main className="ecw-shell">
    <header className="ecw-hero"><p className="ecw-eyebrow">Emergency public service · preparation workspace</p><h2>{config.displayTitle}</h2><p>{config.description}</p><aside role="note"><strong>Safety and privacy:</strong> {config.safetyNotice}</aside></header>
    <section className="ecw-statusbar" aria-label="Source status"><strong>Authority data state:</strong> <span className={'ecw-state ecw-state-' + availability.state}>{availability.label}</span><p>Current source records are not supplied by a live government feed. A user-entered URL is not independently verified by this site.</p></section>
    <section className="ecw-metrics" aria-label="Local session summary"><article><span>Local reports</span><strong>{summary.reports}</strong></article><article><span>Possible duplicates</span><strong>{summary.possibleDuplicates}</strong></article><article><span>Notice records</span><strong>{summary.notices}</strong></article><article><span>Stale notices</span><strong>{summary.staleNotices}</strong></article></section>
    <nav className="ecw-tabs" aria-label="Workspace sections">{[['report','Prepare report'],['directory','Notice and source register'],['guidance','Safety and authority guidance'],...(specialist ? [['specialist',domainWorkflow.tabLabel || 'Specialist workflow']] : []),['followup','Local follow-up']].map(([id,label]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}</nav>

    {tab === 'report' && <section className="ecw-panel"><h3>{config.reportHeading}</h3><p>Use approximate location and non-sensitive details only. Do not approach a hazard to collect evidence.</p><form onSubmit={prepareReport} noValidate><div className="ecw-fields">{config.reportFields.map((field) => <Field key={field.name} field={field} value={values[field.name]} onChange={updateValue} error={errors[field.name]} />)}</div><button type="submit">Prepare local report</button><button type="button" className="ecw-secondary" onClick={() => { setValues({}); setErrors({}); setPacket(''); setMessage('Form cleared.'); }}>Clear form</button></form><p role="status" aria-live="polite">{message}</p></section>}

    {tab === 'directory' && <section className="ecw-panel"><div className="ecw-panel-heading"><div><h3>Official notice and source register</h3><p>Only add notices that you can trace to an authority-published source.</p></div><button type="button" className="ecw-secondary" onClick={() => downloadJson(config.exportName + '.json', buildLocalExport(notices))}>Export session JSON</button></div>
      <div className="ecw-filters"><label>Search notices<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Notice, area or authority" /></label><label>Notice state<select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All states</option>{['active','suspended','reopened','withdrawn','unverified','unknown'].map((item) => <option key={item}>{item}</option>)}</select></label></div>
      {visibleNotices.length === 0 ? <p className="ecw-empty" role="status">No verified local notices are available in this session. Do not infer that the service is operating or suspended.</p> : <div className="ecw-notices">{visibleNotices.map((item) => <article key={item.localId || item.id}><span className="ecw-notice-state">{item.status || 'unknown'}</span><h4>{item.title || item.service || 'Untitled notice'}</h4><p>{item.area || item.jurisdiction || 'Area not recorded'} · {item.authority || 'Authority not recorded'}</p><p>{item.summary || item.notes || 'No public summary supplied.'}</p><a href={item.sourceUrl || item.source} target="_blank" rel="noreferrer">Open recorded source</a><small>{classifySourceFreshness(item.verifiedAt).label}</small></article>)}</div>}
      <details className="ecw-add-notice"><summary>Add a source-backed notice record (session only)</summary><form onSubmit={addNotice}><div className="ecw-fields">{config.noticeFields.map((field) => <Field key={field.name} field={field} value={noticeValues[field.name]} onChange={updateNotice} error={noticeErrors[field.name]} />)}</div><button type="submit">Add local notice</button></form></details>
    </section>}

    {tab === 'guidance' && <section className="ecw-panel"><h3>Safety-first steps</h3><ol className="ecw-guidance">{config.safetySteps.map((step) => <li key={step}>{step}</li>)}</ol><h3>Authority routing by responsibility</h3><div className="ecw-routes">{config.authorityRoutes.map((route) => <article key={route.role}><h4>{route.role}</h4><p>{route.when}</p><p><strong>Confirm:</strong> {route.confirm}</p></article>)}</div><h3>Common situations</h3><div className="ecw-routes">{config.scenarios.map((scenario) => <article key={scenario.title}><h4>{scenario.title}</h4><p>{scenario.guidance}</p></article>)}</div><h3>Readiness checklist · {progress}%</h3><div className="ecw-progress" role="progressbar" aria-label="Readiness checklist" aria-valuemin="0" aria-valuemax="100" aria-valuenow={progress}><span style={{ width: progress + '%' }} /></div>{config.checklistGroups.map((group) => <fieldset className="ecw-check-group" key={group.id}><legend>{group.title}</legend>{group.items.map((item,index) => { const id=group.id+':'+index; return <label key={id}><input type="checkbox" checked={checklist.includes(id)} onChange={() => toggleTask(id)} /><span>{item}</span></label>; })}</fieldset>)}<h3>Official starting points</h3><ul>{config.officialStartingPoints.map((source) => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.label}</a> — {source.note}</li>)}</ul></section>}

    {tab === 'specialist' && specialist && <section className="ecw-panel ecw-domain-panel">
      <div className="ecw-panel-heading"><div><h3>{domainWorkflow.title}</h3><p>{domainWorkflow.description}</p></div><span className="ecw-local-label">Session only</span></div>
      <aside className="ecw-domain-boundary" role="note"><strong>Domain-specific safeguards:</strong> {domainWorkflow.boundary}</aside>
      <div className="ecw-domain-metrics" aria-label="Specialist workflow summary">
        {Object.entries(domainSummary).map(([key,value]) => <article key={key}><span>{domainWorkflow.metricLabels?.[key] || key}</span><strong>{value}</strong></article>)}
      </div>
      <form onSubmit={prepareDomainEntry} noValidate>
        <h4>{domainWorkflow.formTitle || 'Add a local record'}</h4>
        <div className="ecw-fields">{domainWorkflow.fields.map((field) => <Field key={field.name} field={field} value={domainValues[field.name]} onChange={updateDomainValue} error={domainErrors[field.name]} />)}</div>
        <button type="submit">Validate and save locally</button>
        <button type="button" className="ecw-secondary" onClick={() => { setDomainValues({}); setDomainErrors({}); setDomainDraft(''); setDomainMessage('Specialist form cleared.'); }}>Clear specialist form</button>
      </form>
      <p className="ecw-live-message" role="status" aria-live="polite">{domainMessage || 'No specialist record has been created in this session.'}</p>
      <div className="ecw-panel-heading"><div><h4>{domainWorkflow.recordsHeading || 'Local issue records'}</h4><p>Search and review source status. A user-entered source is not independently verified.</p></div><button type="button" className="ecw-secondary" onClick={() => downloadFile(domainWorkflow.exportName || 'specialist-records.csv', domainRules.buildExport(domainRecords, domainWorkflow), 'text/csv;charset=utf-8')}>Export specialist records</button></div>
      <div className="ecw-filters"><label>Search records<input value={domainQuery} onChange={(event) => setDomainQuery(event.target.value)} placeholder={domainWorkflow.searchPlaceholder || 'Search records'} /></label><label>Filter status<select value={domainFilter} onChange={(event) => setDomainFilter(event.target.value)}><option value="all">All records</option>{[...(domainWorkflow.statuses || []), 'stale', 'unverified'].filter((value,index,array) => array.indexOf(value) === index).map((value) => <option key={value} value={value}>{value}</option>)}</select></label></div>
      {visibleDomainRecords.length === 0 ? <p className="ecw-empty" role="status">No specialist records match these filters. This does not mean the public service is available or unavailable.</p> :
        <div className="ecw-notices">{visibleDomainRecords.map((item) => {
          const classification = domainRules.classifyRecord(item, domainWorkflow);
          const source = item[domainWorkflow.sourceField];
          return <article key={item.localReference || item.id}>
            <span className="ecw-notice-state">{classification.label}</span>
            <h4>{item[domainWorkflow.titleField] || domainWorkflow.untitledLabel || 'Untitled local record'}</h4>
            <p>{item[domainWorkflow.areaField] || 'Area not supplied'} · {item[domainWorkflow.statusField] || 'Status unknown'}</p>
            {item.summary && <p>{item.summary}</p>}
            {source && isIncidentHttpsUrl(source) ? <a href={source} target="_blank" rel="noreferrer">Open recorded source</a> : <small>Official source not supplied or not a valid HTTPS URL.</small>}
            <small>{item[domainWorkflow.verifiedField] ? 'Last checked: ' + item[domainWorkflow.verifiedField] : 'No last-checked date recorded'}</small>
            {item.possibleDuplicate && <p className="ecw-warning">Possible duplicate of {item.duplicateOf || 'another local record'}; compare before proceeding.</p>}
            <label className="ecw-status-control">Local workflow status
              <select value={item[domainWorkflow.statusField] || ''} onChange={(event) => changeDomainStatus(item, event.target.value)}>
                {(domainWorkflow.statuses || []).map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
            </label>
          </article>;
        })}</div>}
      {domainDraft && <div className="ecw-domain-draft"><h4>Local preparation summary</h4><pre className="ecw-packet">{domainDraft}</pre><button type="button" onClick={() => downloadFile(domainWorkflow.draftName || 'specialist-preparation.txt', domainDraft, 'text/plain;charset=utf-8')}>Download local summary</button></div>}
      <p className="ecw-domain-footnote">{domainWorkflow.disclaimer || 'All records remain in this page session. No submission or official status update occurs.'}</p>
    </section>}
    {tab === 'followup' && <section className="ecw-panel"><div className="ecw-panel-heading"><div><h3>Local report history</h3><p>References created here are not government complaint numbers.</p></div><button type="button" className="ecw-secondary" onClick={() => downloadJson(config.exportName + '-reports.json', buildLocalExport(reports))}>Export local reports</button></div>
      {reports.length === 0 ? <p className="ecw-empty">No local report drafts have been prepared yet.</p> : <div className="ecw-report-list">{reports.map((item) => <article key={item.localReference}><strong>{item.localReference}</strong><span>{item.localStatus}</span><p>{item.category || item.hazardType || item.issueType || 'Report'} · {item.area || item.locality || 'Area not specified'}</p>{item.possibleDuplicate && <p className="ecw-warning">Possible duplicate detected in this session.</p>}<time>{new Date(item.createdAt).toLocaleString()}</time></article>)}</div>}
      {packet && <><h3>Preparation note</h3><pre className="ecw-packet">{packet}</pre><button type="button" onClick={() => downloadJson(config.exportName + '-preparation.txt', packet)}>Download preparation note</button></>}
    </section>}
    <footer className="ecw-footer">Session-only prototype · no live authority feed · no submission endpoint · no emergency dispatch or safety assessment.</footer>
  </main>;
}
