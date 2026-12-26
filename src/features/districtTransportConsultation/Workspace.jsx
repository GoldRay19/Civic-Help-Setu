import { useEffect, useMemo, useState } from 'react';
import {
  ACTOR_TYPES,
  CHANGE_TYPES,
  DOCUMENT_CATEGORIES,
  PROCESS_STAGES,
  RECORD_KINDS,
  RECORD_KIND_LABELS,
  addTimelineEvent,
  buildPreparationExport,
  createChecklistState,
  getSourceFreshness,
  isSafeHttpsUrl,
  scanSensitiveText,
  upsertNoticeRecord,
} from './model.js';
import {
  clearTransportWorkspace,
  createEmptyTransportWorkspace,
  loadTransportWorkspace,
  saveTransportWorkspace,
} from './storage.js';
import './workspace.css';

const EMPTY_NOTICE = Object.freeze({
  recordKind: RECORD_KINDS.OFFICIAL_NOTICE,
  title: '',
  authority: '',
  state: '',
  district: '',
  locality: '',
  route: '',
  changeType: 'route_withdrawal',
  summary: '',
  sourceTitle: '',
  sourceUrl: '',
  publicationDate: '',
  effectiveDate: '',
  consultationDeadline: '',
  consultationDeadlineText: '',
  hearingDate: '',
  hearingDetails: '',
  submissionChannel: '',
  submissionRouteUrl: '',
  lastVerifiedDate: '',
  sourceStatus: 'unverified',
  correctionRouteLabel: '',
  correctionRouteUrl: '',
  supersedesId: '',
});

const EMPTY_EVENT = Object.freeze({
  date: '',
  stage: 'notice_reviewed',
  actor: 'resident',
  recordKind: RECORD_KINDS.USER_NOTE,
  note: '',
  relatedEventId: '',
});

function saveFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function freshnessLabel(status) {
  return ({
    user_checked: 'Date entered by user · not independently verified',
    unverified: 'Unverified or last-checked date missing',
    stale: 'Stale · re-check the current notice',
    conflicting: 'Conflicting sources · authority confirmation needed',
    unavailable: 'Source unavailable',
    invalid_verification_date: 'Invalid verification date',
    not_applicable: 'No official source status applies to this record',
    unknown: 'Source freshness unknown',
  })[status] || 'Source freshness unknown';
}

export default function DistrictTransportConsultationWorkspace() {
  const [workspace, setWorkspace] = useState(createEmptyTransportWorkspace);
  const [isLoading, setIsLoading] = useState(true);
  const [storageMessage, setStorageMessage] = useState('Loading private workspace from this browser…');
  const [noticeDraft, setNoticeDraft] = useState(EMPTY_NOTICE);
  const [editingId, setEditingId] = useState('');
  const [eventDraft, setEventDraft] = useState(EMPTY_EVENT);
  const [selectedId, setSelectedId] = useState('');
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState('all');
  const [noticeError, setNoticeError] = useState('');
  const [timelineError, setTimelineError] = useState('');
  const [exportPreview, setExportPreview] = useState('');
  const [reviewConfirmed, setReviewConfirmed] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      const loaded = loadTransportWorkspace();
      setWorkspace(loaded.workspace);
      setSelectedId(loaded.workspace.records[0]?.id || '');
      setStorageMessage(loaded.error || (loaded.storageMode === 'local' ? 'Private workspace storage is available in this browser.' : 'Private workspace is in this page session only.'));
      setIsLoading(false);
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const updateOnline = () => setOnline(navigator.onLine !== false);
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
    };
  }, []);

  const selected = workspace.records.find((record) => record.id === selectedId) || null;
  const selectedSourceUrl = selected && isSafeHttpsUrl(selected.sourceUrl) ? selected.sourceUrl : '';
  const selectedCorrectionUrl = selected && isSafeHttpsUrl(selected.correctionRouteUrl) ? selected.correctionRouteUrl : '';
  const selectedSubmissionUrl = selected && isSafeHttpsUrl(selected.submissionRouteUrl) ? selected.submissionRouteUrl : '';
  const events = workspace.events.filter((event) => event.noticeId === selectedId);
  const query = search.trim().toLowerCase();
  const visibleRecords = workspace.records.filter((record) => {
    if (kindFilter !== 'all' && record.recordKind !== kindFilter) return false;
    if (!query) return true;
    return [record.title, record.authority, record.state, record.district, record.locality, record.route, record.summary]
      .some((value) => String(value || '').toLowerCase().includes(query));
  });
  const draftSensitive = useMemo(() => scanSensitiveText(workspace.draft), [workspace.draft]);

  function persist(next) {
    setWorkspace(next);
    const result = saveTransportWorkspace(next);
    setStorageMessage(result.error || 'Private draft saved in this browser. Clear it before leaving a shared device.');
  }

  function updateNotice(field, value) {
    setNoticeDraft((current) => ({ ...current, [field]: value }));
    setNoticeError('');
  }

  function saveNotice(event) {
    event.preventDefault();
    const result = upsertNoticeRecord(workspace.records, editingId ? { ...noticeDraft, id: editingId } : noticeDraft);
    if (!result.valid) {
      setNoticeError(result.errors.join(' '));
      setAnnouncement(result.errors.join(' '));
      return;
    }
    persist({ ...workspace, records: result.records });
    setSelectedId(result.record.id);
    setNoticeDraft(EMPTY_NOTICE);
    setEditingId('');
    setNoticeError('');
    setExportPreview('');
    setReviewConfirmed(false);
    setAnnouncement(editingId ? 'Notice record updated. A local version snapshot was retained.' : 'Notice or information record added to the private workspace.');
  }

  function editNotice(record) {
    setNoticeDraft({ ...EMPTY_NOTICE, ...record, sourceUrl: record.sourceUrl || '', correctionRouteUrl: record.correctionRouteUrl || '' });
    setEditingId(record.id);
    setSelectedId(record.id);
    setNoticeError('');
    setAnnouncement('Record loaded into the form for editing.');
  }

  function addEvent(event) {
    event.preventDefault();
    if (!selected) {
      setTimelineError('Choose or add a notice or record before adding process history.');
      return;
    }
    const result = addTimelineEvent(workspace.events, { ...eventDraft, noticeId: selected.id });
    if (!result.valid) {
      setTimelineError(result.errors.join(' '));
      setAnnouncement(result.errors.join(' '));
      return;
    }
    persist({ ...workspace, events: result.events });
    setEventDraft(EMPTY_EVENT);
    setTimelineError('');
    setExportPreview('');
    setReviewConfirmed(false);
    setAnnouncement('User-entered event added. It is not independently verified.');
  }

  function removeEvent(id) {
    const nextEvents = workspace.events
      .filter((event) => event.id !== id)
      .map((event) => event.relatedEventId === id ? { ...event, relatedEventId: '' } : event);
    persist({ ...workspace, events: nextEvents });
    setExportPreview('');
    setReviewConfirmed(false);
    setAnnouncement('Timeline entry removed.');
  }

  function previewExport() {
    if (!selected) return;
    if (draftSensitive.length) {
      setAnnouncement(`Remove sensitive ${draftSensitive.join(', ')} from the draft before exporting.`);
      return;
    }
    setExportPreview(buildPreparationExport({
      notice: selected,
      events,
      checklist: workspace.checklist[selected.id] || {},
      draft: workspace.draft,
    }));
    setReviewConfirmed(false);
    setAnnouncement('Preparation summary created. Review it before downloading or sharing.');
  }

  function clearWorkspace() {
    const result = clearTransportWorkspace();
    const empty = createEmptyTransportWorkspace();
    setWorkspace(empty);
    setNoticeDraft(EMPTY_NOTICE);
    setEventDraft(EMPTY_EVENT);
    setSelectedId('');
    setEditingId('');
    setExportPreview('');
    setReviewConfirmed(false);
    setStorageMessage(result.error || 'Private local workspace cleared.');
    setAnnouncement(result.error || 'Private local workspace cleared.');
  }

  function updateChecklist(category, checked) {
    const current = workspace.checklist[selected.id] || createChecklistState();
    persist({ ...workspace, checklist: { ...workspace.checklist, [selected.id]: { ...current, [category]: checked } } });
    setExportPreview('');
    setReviewConfirmed(false);
  }

  function updatePrivateDraft(value) {
    const next = { ...workspace, draft: value };
    if (scanSensitiveText(value).length) {
      setWorkspace(next);
      setStorageMessage('Potential sensitive information is kept only in page memory and has not been saved. Remove or redact it before export.');
    } else {
      persist(next);
    }
    setExportPreview('');
    setReviewConfirmed(false);
  }

  if (isLoading) {
    return <section className="dtc-workspace" aria-busy="true" aria-live="polite"><p className="dtc-status" role="status">Loading private workspace from this browser…</p></section>;
  }

  return (
    <section className="dtc-workspace" aria-labelledby="dtc-workspace-title">
      <header className="dtc-header">
        <p className="dtc-eyebrow">District public transport · private preparation workspace</p>
        <h2 id="dtc-workspace-title">Service-change notice and objection workspace</h2>
        <p>Organize a published service-change notice, compare its dates and route references, prepare a user-authored enquiry or comment, and record acknowledgements. This tool does not determine whether a change is valid and does not submit anything.</p>
      </header>

      <p className="dtc-callout" role="note">
        Only use consultation dates, deadlines, authorities, and submission channels stated in a current official notice. Missing details stay unknown. Confirm any hearing or deadline directly with the issuing authority.
      </p>
      {!online && <p className="dtc-warning" role="status">Offline: this workspace uses local records only. No notice lookup or submission is available here.</p>}
      <p className="dtc-status" role="status" aria-live="polite">{storageMessage}</p>
      <p className="dtc-sr-status" role="status" aria-live="polite">{announcement}</p>

      <div className="dtc-layout">
        <aside className="dtc-panel dtc-records" aria-labelledby="dtc-record-list-title">
          <h3 id="dtc-record-list-title">Local notice and record list</h3>
          <label htmlFor="dtc-search">Search records</label>
          <input id="dtc-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Authority, district, route, or title" />
          <label htmlFor="dtc-kind-filter">Record category</label>
          <select id="dtc-kind-filter" value={kindFilter} onChange={(event) => setKindFilter(event.target.value)}>
            <option value="all">All record categories</option>
            {Object.entries(RECORD_KIND_LABELS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
          <p className="dtc-muted" aria-live="polite">Showing {visibleRecords.length} of {workspace.records.length} local records.</p>
          {!workspace.records.length ? (
            <p className="dtc-empty" role="status">No records yet. Add a notice, private note, or clearly labeled community observation.</p>
          ) : !visibleRecords.length ? (
            <p className="dtc-empty" role="status">No records match these filters. Clear the search or select all record categories.</p>
          ) : (
            <ul className="dtc-record-list">
              {visibleRecords.map((record) => {
                const freshness = getSourceFreshness(record);
                return (
                  <li key={record.id}>
                    <button type="button" className={record.id === selectedId ? 'dtc-record dtc-record--selected' : 'dtc-record'} aria-pressed={record.id === selectedId} onClick={() => { setSelectedId(record.id); setExportPreview(''); setReviewConfirmed(false); }}>
                      <strong>{record.title}</strong>
                      <span>{record.state} · {record.district}</span>
                      <small>{RECORD_KIND_LABELS[record.recordKind]}</small>
                      <small>{freshnessLabel(freshness)}</small>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <button type="button" className="dtc-button dtc-button--quiet" onClick={clearWorkspace}>Clear private workspace</button>
        </aside>

        <div className="dtc-main">
          <section className="dtc-panel" aria-labelledby="dtc-notice-form-title">
            <h3 id="dtc-notice-form-title">{editingId ? 'Edit local record' : 'Add a notice or record'}</h3>
            <p className="dtc-muted">Official notice details entered here remain unverified until checked against the issuing source. Do not add passenger names, phone numbers, identity numbers, credentials, or private addresses.</p>
            <form onSubmit={saveNotice}>
              <div className="dtc-fields">
                <label>Record category
                  <select value={noticeDraft.recordKind} onChange={(event) => updateNotice('recordKind', event.target.value)}>
                    {Object.entries(RECORD_KIND_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <label>Notice or record title
                  <input maxLength={180} value={noticeDraft.title} onChange={(event) => updateNotice('title', event.target.value)} required />
                </label>
                <label>Issuing authority as written, or “Unknown”
                  <input maxLength={140} value={noticeDraft.authority} onChange={(event) => updateNotice('authority', event.target.value)} required />
                </label>
                <label>State / UT
                  <input maxLength={100} value={noticeDraft.state} onChange={(event) => updateNotice('state', event.target.value)} required />
                </label>
                <label>District
                  <input maxLength={120} value={noticeDraft.district} onChange={(event) => updateNotice('district', event.target.value)} required />
                </label>
                <label>Affected locality (coarse area only)
                  <input maxLength={120} value={noticeDraft.locality} onChange={(event) => updateNotice('locality', event.target.value)} required />
                </label>
                <label>Route or corridor
                  <input maxLength={160} value={noticeDraft.route} onChange={(event) => updateNotice('route', event.target.value)} required />
                </label>
                <label>Service-change category
                  <select value={noticeDraft.changeType} onChange={(event) => updateNotice('changeType', event.target.value)}>
                    {Object.entries(CHANGE_TYPES).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                  </select>
                </label>
                <label>Source title (if different from record title)
                  <input maxLength={180} value={noticeDraft.sourceTitle} onChange={(event) => updateNotice('sourceTitle', event.target.value)} />
                </label>
                <label>Official notice URL (HTTPS; required for official notice references)
                  <input type="url" maxLength={1000} value={noticeDraft.sourceUrl} onChange={(event) => updateNotice('sourceUrl', event.target.value)} placeholder="https://" />
                </label>
                <label>Publication date (leave blank if not stated)
                  <input type="date" value={noticeDraft.publicationDate} onChange={(event) => updateNotice('publicationDate', event.target.value)} />
                </label>
                <label>Effective date (leave blank if not stated)
                  <input type="date" value={noticeDraft.effectiveDate} onChange={(event) => updateNotice('effectiveDate', event.target.value)} />
                </label>
                <label>Consultation / objection calendar date (only if explicitly published)
                  <input type="date" value={noticeDraft.consultationDeadline} onChange={(event) => updateNotice('consultationDeadline', event.target.value)} />
                </label>
                <label>Exact deadline wording from the notice (optional)
                  <input maxLength={160} value={noticeDraft.consultationDeadlineText} onChange={(event) => updateNotice('consultationDeadlineText', event.target.value)} placeholder="Copy the notice wording; leave blank if not stated" />
                </label>
                <label>Hearing date (only if published)
                  <input type="date" value={noticeDraft.hearingDate} onChange={(event) => updateNotice('hearingDate', event.target.value)} />
                </label>
                <label>Hearing venue or participation details (optional)
                  <input maxLength={240} value={noticeDraft.hearingDetails} onChange={(event) => updateNotice('hearingDetails', event.target.value)} />
                </label>
                <label>Published submission-channel label (optional)
                  <input maxLength={160} value={noticeDraft.submissionChannel} onChange={(event) => updateNotice('submissionChannel', event.target.value)} />
                </label>
                <label>Published submission-channel URL (optional)
                  <input type="url" maxLength={1000} value={noticeDraft.submissionRouteUrl} onChange={(event) => updateNotice('submissionRouteUrl', event.target.value)} placeholder="https://" />
                </label>
                <label>Last checked by you (optional)
                  <input type="date" value={noticeDraft.lastVerifiedDate} onChange={(event) => updateNotice('lastVerifiedDate', event.target.value)} />
                </label>
                <label>Source state
                  <select value={noticeDraft.sourceStatus} onChange={(event) => updateNotice('sourceStatus', event.target.value)}>
                    <option value="unverified">Unverified / not checked</option>
                    <option value="conflicting">Conflicting source information</option>
                    <option value="unavailable">Source unavailable</option>
                  </select>
                </label>
                <label>Published correction or reporting route label (optional)
                  <input maxLength={160} value={noticeDraft.correctionRouteLabel} onChange={(event) => updateNotice('correctionRouteLabel', event.target.value)} />
                </label>
                <label>Published correction or reporting route URL (optional)
                  <input type="url" maxLength={1000} value={noticeDraft.correctionRouteUrl} onChange={(event) => updateNotice('correctionRouteUrl', event.target.value)} placeholder="https://" />
                </label>
                <label>Earlier notice or record superseded by this one
                  <select value={noticeDraft.supersedesId} onChange={(event) => updateNotice('supersedesId', event.target.value)}>
                    <option value="">No earlier record linked</option>
                    {workspace.records.filter((record) => record.id !== editingId).map((record) => <option key={record.id} value={record.id}>{record.title} · {record.state} / {record.district}</option>)}
                  </select>
                </label>
              </div>
              <label className="dtc-full-field">Plain-language record summary (describe what the source says; do not add legal conclusions)
                <textarea maxLength={2000} value={noticeDraft.summary} onChange={(event) => updateNotice('summary', event.target.value)} />
              </label>
              {noticeError && <p className="dtc-error" role="alert">{noticeError}</p>}
              <div className="dtc-actions">
                <button className="dtc-button" type="submit">{editingId ? 'Save new record version' : 'Add to private workspace'}</button>
                {editingId && <button className="dtc-button dtc-button--quiet" type="button" onClick={() => { setEditingId(''); setNoticeDraft(EMPTY_NOTICE); setNoticeError(''); }}>Stop editing</button>}
              </div>
            </form>
          </section>

          {selected && (
            <>
              <section className="dtc-panel" aria-labelledby="dtc-source-heading">
                <div className="dtc-panel-title-row">
                  <h3 id="dtc-source-heading">Selected record and provenance</h3>
                  <button type="button" className="dtc-button dtc-button--quiet" onClick={() => editNotice(selected)}>Edit selected record</button>
                </div>
                <dl className="dtc-provenance">
                  <div><dt>Record type</dt><dd>{RECORD_KIND_LABELS[selected.recordKind]}</dd></div>
                  <div><dt>Title</dt><dd>{selected.title}</dd></div>
                  <div><dt>Issuing authority</dt><dd>{selected.authority}</dd></div>
                  <div><dt>Jurisdiction</dt><dd>{selected.state} · {selected.district} · {selected.locality}</dd></div>
                  <div><dt>Route / corridor</dt><dd>{selected.route}</dd></div>
                  <div><dt>Source title</dt><dd>{selected.sourceTitle || 'Not stated'}</dd></div>
                  <div><dt>Publication date</dt><dd>{selected.publicationDate || 'Not stated in entered source'}</dd></div>
                  <div><dt>Effective date</dt><dd>{selected.effectiveDate || 'Not stated in entered source'}</dd></div>
                  <div><dt>Consultation / objection deadline</dt><dd>{selected.consultationDeadline || 'Unknown · do not infer'}</dd></div>
                  <div><dt>Deadline wording</dt><dd>{selected.consultationDeadlineText || 'Not stated; do not infer'}</dd></div>
                  <div><dt>Hearing date</dt><dd>{selected.hearingDate || 'Not stated'}</dd></div>
                  <div><dt>Hearing venue / details</dt><dd>{selected.hearingDetails || 'Not stated'}</dd></div>
                  <div><dt>Last checked date</dt><dd>{selected.lastVerifiedDate || 'Not checked'}</dd></div>
                  <div><dt>Source freshness</dt><dd>{freshnessLabel(getSourceFreshness(selected))}</dd></div>
                  <div><dt>Local record version</dt><dd>{selected.version} · entered {selected.enteredAt}</dd></div>
                </dl>
                {selectedSourceUrl && <p><a href={selectedSourceUrl} target="_blank" rel="noopener noreferrer">Open entered source (confirm authority domain)</a> · user-entered source link, not verified by Civic Help Setu.</p>}
                {selected.summary && <p className="dtc-summary">{selected.summary}</p>}
                {selectedCorrectionUrl && selected.correctionRouteLabel && <p className="dtc-route-note">Published route entered by user: <a href={selectedCorrectionUrl} target="_blank" rel="noopener noreferrer">{selected.correctionRouteLabel}</a>. Confirm it appears in a current authoritative notice before use.</p>}
                {selectedSubmissionUrl && selected.submissionChannel && <p className="dtc-route-note">Submission channel entered from notice: <a href={selectedSubmissionUrl} target="_blank" rel="noopener noreferrer">{selected.submissionChannel}</a>. The link is not independently verified.</p>}
                {selected.supersedesId && <p className="dtc-muted">This record is entered as superseding local record {selected.supersedesId}; that relationship is user-entered, not independently verified.</p>}
                {!!selected.history?.length && <details><summary>Previous local versions ({selected.history.length})</summary><ol>{selected.history.map((version) => <li key={`${selected.id}-${version.version}`}>Version {version.version}, saved {version.savedAt}. Previous fields are retained locally.</li>)}</ol></details>}
              </section>

              <section className="dtc-panel" aria-labelledby="dtc-checklist-heading">
                <h3 id="dtc-checklist-heading">Preparation and evidence-category checklist</h3>
                <p className="dtc-muted">This list helps organize public records and user-held references. It does not assert that a document is legally required.</p>
                <div className="dtc-checklist">
                  {Object.entries(DOCUMENT_CATEGORIES).map(([category, label]) => <label key={category}><input type="checkbox" checked={Boolean(workspace.checklist[selected.id]?.[category])} onChange={(event) => updateChecklist(category, event.target.checked)} /> <span>{label}</span></label>)}
                </div>
              </section>

              <section className="dtc-panel" aria-labelledby="dtc-timeline-heading">
                <h3 id="dtc-timeline-heading">Notice, enquiry, and acknowledgement history</h3>
                <p className="dtc-muted">Choose whether each entry is an official-record reference, your private note, or a community observation. Entries are not automatically confirmed by an authority.</p>
                <form onSubmit={addEvent}>
                  <div className="dtc-fields dtc-fields--timeline">
                    <label>Event date<input type="date" value={eventDraft.date} onChange={(event) => setEventDraft((current) => ({ ...current, date: event.target.value }))} required /></label>
                    <label>Process stage<select value={eventDraft.stage} onChange={(event) => setEventDraft((current) => ({ ...current, stage: event.target.value }))}>{Object.entries(PROCESS_STAGES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                    <label>Actor category<select value={eventDraft.actor} onChange={(event) => setEventDraft((current) => ({ ...current, actor: event.target.value }))}>{Object.entries(ACTOR_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                    <label>Record category<select value={eventDraft.recordKind} onChange={(event) => setEventDraft((current) => ({ ...current, recordKind: event.target.value }))}>{Object.entries(RECORD_KIND_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                    <label>Related earlier event (optional)<select value={eventDraft.relatedEventId} onChange={(event) => setEventDraft((current) => ({ ...current, relatedEventId: event.target.value }))}><option value="">No linked event</option>{events.map((entry) => <option key={entry.id} value={entry.id}>{entry.date} · {PROCESS_STAGES[entry.stage]}</option>)}</select></label>
                  </div>
                  <label className="dtc-full-field">Short factual note (optional; no personal details or full reference numbers)<textarea maxLength={500} value={eventDraft.note} onChange={(event) => setEventDraft((current) => ({ ...current, note: event.target.value }))} /></label>
                  {timelineError && <p className="dtc-error" role="alert">{timelineError}</p>}
                  <button type="submit" className="dtc-button">Add history entry</button>
                </form>
                {events.length ? <ol className="dtc-timeline" aria-label="User-entered process history">{events.map((entry) => <li key={entry.id}><strong>{entry.date} · {PROCESS_STAGES[entry.stage]}</strong><span>{ACTOR_TYPES[entry.actor]} · {RECORD_KIND_LABELS[entry.recordKind]}</span><span className="dtc-muted">User-entered; not independently verified.</span>{entry.note && <p>{entry.note}</p>}<button type="button" className="dtc-text-button" aria-label={`Remove ${PROCESS_STAGES[entry.stage]} on ${entry.date}`} onClick={() => removeEvent(entry.id)}>Remove entry</button></li>)}</ol> : <p className="dtc-empty" role="status">No process events recorded for this notice.</p>}
              </section>

              <section className="dtc-panel" aria-labelledby="dtc-draft-heading">
                <h3 id="dtc-draft-heading">User-authored enquiry or comment draft</h3>
                <p className="dtc-muted">Keep the draft factual, link concerns to the notice, and review it before copying or exporting. This tool does not submit a comment.</p>
                <label className="dtc-full-field">Private draft<textarea maxLength={4000} value={workspace.draft} onChange={(event) => updatePrivateDraft(event.target.value)} placeholder="For example, describe the route, stop, service time or transfer affected and ask the authority a specific question." /></label>
                {draftSensitive.length > 0 && <p className="dtc-error" role="alert">The draft appears to contain sensitive {draftSensitive.join(', ')}. Remove those details before export.</p>}
                <button type="button" className="dtc-button" onClick={previewExport}>Prepare source-linked summary</button>
                {exportPreview && <div className="dtc-export" aria-labelledby="dtc-export-heading"><h4 id="dtc-export-heading">Review before export</h4><pre>{exportPreview}</pre><label className="dtc-review-confirm"><input type="checkbox" checked={reviewConfirmed} onChange={(event) => setReviewConfirmed(event.target.checked)} /> I reviewed this summary and confirmed that its source dates and user-entered details are accurate to the best of my knowledge.</label><button type="button" className="dtc-button" disabled={!reviewConfirmed} onClick={() => saveFile('district-transport-service-change-summary.txt', exportPreview)}>Download text summary</button></div>}
              </section>
            </>
          )}
        </div>
      </div>
      <footer className="dtc-footer">
        <strong>Authority boundary:</strong> service-change decisions, consultation windows, and accepted submission routes are determined by the competent transport authority. Civic Help Setu does not determine whether a change is lawful, accepted, or reversed.
      </footer>
    </section>
  );
}
