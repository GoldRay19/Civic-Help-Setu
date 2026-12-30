/**
 * @file WorkspacePanels.jsx
 * @description Modular accessible tab panels for the Public District Public Works
 * Land Acquisition Compensation Record Navigation Workspace (#5619).
 */

import { useEffect, useMemo, useState } from 'react';
import { getCurrentActor, roleOf, subscribeActor } from '../../services/accessControl.js';
import {
  applyEditorialDecision,
  buildEvidenceBundle,
  buildSearchableTimeline,
  compareDocumentVersions,
  createUserObservationEntry,
  detectCrossJurisdictionMix,
  formatBundleAsCsv,
  formatBundleAsJson,
  formatBundleAsText,
  ingestSourceRecords,
  matchJurisdiction,
  resolveRecordStatus,
  submitEditorialFlag,
} from './engine.js';
import {
  auditPayloadForSensitiveData,
  getSafeOfficialHttpsUrl,
  sanitizePublicError,
} from './privacy.js';
import {
  BOUNDARY_NOTICES,
  DATA_LAYERS,
  DATA_LAYER_LABELS,
  DOCUMENT_KIND_LABELS,
  EDITORIAL_CATEGORIES,
  EDITORIAL_CATEGORY_LABELS,
  EDITORIAL_DECISIONS,
  EDITORIAL_DECISION_LABELS,
  OBSERVATION_TYPES,
  OBSERVATION_TYPE_LABELS,
  STATUS_DEFINITIONS,
} from './schemas.js';

function StatusBadge({ status }) {
  const def = STATUS_DEFINITIONS[status] || { label: status, tone: 'neutral' };
  return (
    <span className={`dpwla-badge dpwla-badge--${def.tone}`} data-status={status}>
      {def.label}
    </span>
  );
}

function LayerBadge({ dataLayer }) {
  const isOfficial = dataLayer === DATA_LAYERS.AUTHORITY_PUBLISHED;
  const label = DATA_LAYER_LABELS[dataLayer] || dataLayer;
  return (
    <span className={`dpwla-layer-badge ${isOfficial ? 'dpwla-layer-badge--official' : 'dpwla-layer-badge--user'}`}>
      {label}
    </span>
  );
}

function OfficialLink({ url, label = 'Open official source' }) {
  const safe = getSafeOfficialHttpsUrl(url, { officialOnly: true });
  if (!safe) {
    return <span className="dpwla-muted dpwla-small">Official URL unavailable</span>;
  }
  return (
    <a className="dpwla-link" href={safe} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );
}

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  try {
    const blob = new Blob([content], { type: mimeType });
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href;
    link.download = filename;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(href), 500);
    return true;
  } catch {
    return false;
  }
}

const SAMPLE_INGESTION_BATCH = JSON.stringify(
  [
    {
      id: 'doc-form-objection-guide-v3',
      documentKey: 'objection-submission-checklist-meta',
      title: 'Published Written Objection Submission Checklist (v3 — Sample Update)',
      kind: 'published_form',
      version: 3,
      authorityId: 'auth-in-dolr',
      jurisdictionKey: 'IN',
      stageIds: ['stage-3-objections'],
      sourceName: 'India Code · RFCTLARR §15',
      sourceUrl:
        'https://upload.indiacode.nic.in/showfile?actid=AC_CEN_18_43_00003_201330_1517807327433&filename=a2013-30.pdf&type=actfile#page=17',
      referenceCode: 'REF-OBJ-V3',
      publishedDate: '2026-12-20',
      effectivePeriod: { start: '2026-12-20', ongoing: true },
      retrievedAt: '2026-12-30T08:00:00Z',
      lastReviewedAt: '2026-12-30',
      availability: 'available',
      status: 'verified',
      summary: 'Sample version 3 update demonstrating automatic superseding of v2.',
      officialRuleNote: 'Confirm active district notice desk instructions.',
    },
    {
      id: 'doc-rfctlarr-s15-v1',
      documentKey: 'rfctlarr-s15',
      title: 'RFCTLARR Act 2013 · §15 · Hearing of Objections',
      kind: 'objection_procedure',
      version: 1,
      authorityId: 'auth-in-parliament',
      jurisdictionKey: 'IN',
      stageIds: ['stage-3-objections'],
      sourceName: 'India Code',
      sourceUrl:
        'https://upload.indiacode.nic.in/showfile?actid=AC_CEN_18_43_00003_201330_1517807327433&filename=a2013-30.pdf&type=actfile#page=17',
      referenceCode: 'RFCTLARR §15',
      publishedDate: '2013-09-27',
      effectivePeriod: { start: '2014-01-01', ongoing: true },
      retrievedAt: '2026-12-28T06:00:00Z',
      lastReviewedAt: '2026-12-28',
      availability: 'available',
      status: 'verified',
      summary: 'Where §15 applies, written objections are made to the Collector, who hears objections and submits a report to the appropriate government for decision.',
      officialRuleNote: 'Verify exact filing window printed in the signed preliminary notification.',
    },
    {
      id: 'doc-stale-sample-notice',
      documentKey: 'sample-stale-district-notice',
      title: 'Sample Archived District Notice (Stale Check > 90 days)',
      kind: 'preliminary_notice',
      version: 1,
      authorityId: 'auth-mh-nashik-collector',
      jurisdictionKey: 'IN/MH/NASHIK',
      stageIds: ['stage-1-preliminary'],
      sourceName: 'Nashik District Portal',
      sourceUrl: 'https://nashik.gov.in/en/document-category/land-acquisition-awards/',
      publishedDate: '2026-05-01',
      effectivePeriod: { start: '2026-05-01', end: '2026-06-01' },
      retrievedAt: '2026-06-02T06:00:00Z',
      lastReviewedAt: '2026-06-02',
      availability: 'available',
      status: 'verified',
      summary: 'Demonstrates automatic stale-record detection during ingestion.',
    },
    {
      id: 'doc-invalid-non-gov',
      documentKey: 'invalid-host-sample',
      title: 'Rejected Non-Official Link Sample',
      kind: 'award_record',
      version: 1,
      authorityId: 'auth-mh-nashik-collector',
      jurisdictionKey: 'IN/MH/NASHIK',
      sourceName: 'Unofficial Blog',
      sourceUrl: 'http://example.com/unofficial-award',
      retrievedAt: '2026-12-30T08:00:00Z',
      summary: 'Should be rejected for insecure non-official URL.',
    },
  ],
  null,
  2,
);

export function OverviewPanel({
  stages,
  documents,
  authorities,
  programmes,
  facilities,
  jurisdictionKey,
  referenceDate,
  onInspectDocument,
}) {
  const docById = useMemo(() => new Map(documents.map((d) => [d.id, d])), [documents]);
  const authById = useMemo(() => new Map(authorities.map((a) => [a.id, a])), [authorities]);

  const scopedProgrammes = useMemo(
    () => programmes.filter((p) => matchJurisdiction(p.jurisdictionKey, jurisdictionKey).matched),
    [programmes, jurisdictionKey],
  );
  const scopedFacilities = useMemo(
    () => facilities.filter((f) => matchJurisdiction(f.jurisdictionKey, jurisdictionKey).matched),
    [facilities, jurisdictionKey],
  );
  const scopedAuthorities = useMemo(
    () => authorities.filter((a) => matchJurisdiction(a.jurisdictionKey, jurisdictionKey).matched),
    [authorities, jurisdictionKey],
  );
  const mixedCheck = useMemo(() => detectCrossJurisdictionMix(scopedProgrammes), [scopedProgrammes]);

  return (
    <div className="dpwla-stack">
      <section className="dpwla-panel" aria-labelledby="dpwla-stages-heading">
        <div className="dpwla-panel__header">
          <div>
            <h2 id="dpwla-stages-heading">Official Stage-by-Stage Document Navigation Map</h2>
            <p className="dpwla-muted dpwla-small">
              Every procedural step links directly to official rules, responsible authorities, published forms, and review dates. {BOUNDARY_NOTICES.noCalculation}
            </p>
          </div>
        </div>

        <ol className="dpwla-stage-list">
          {stages.map((stage) => {
            const ruleDoc = docById.get(stage.officialRuleDocumentId);
            const ruleStatus = ruleDoc ? resolveRecordStatus(ruleDoc, referenceDate) : null;
            const linkedDocs = stage.linkedDocumentIds
              .map((id) => docById.get(id))
              .filter(Boolean)
              .filter((doc) => matchJurisdiction(doc.jurisdictionKey, jurisdictionKey).matched);

            return (
              <li key={stage.id} className="dpwla-card dpwla-stage-card">
                <div className="dpwla-stage-card__top">
                  <div>
                    <span className="dpwla-stage-num">Stage {stage.order}</span>
                    <h3>{stage.title}</h3>
                  </div>
                  {ruleStatus && <StatusBadge status={ruleStatus.status} />}
                </div>
                <p className="dpwla-small">{stage.summary}</p>
                <dl className="dpwla-meta-list">
                  <div>
                    <dt>Responsible Authority</dt>
                    <dd>{stage.responsibleAuthorityRole}</dd>
                  </div>
                  <div>
                    <dt>Published Form / Channel Note</dt>
                    <dd>{stage.publishedFormNote}</dd>
                  </div>
                  <div>
                    <dt>Verify Before Acting</dt>
                    <dd>{stage.checkBeforeActing}</dd>
                  </div>
                  {ruleDoc && (
                    <div>
                      <dt>Official Rule & Review Date</dt>
                      <dd>
                        <OfficialLink url={ruleDoc.sourceUrl} label={`${ruleDoc.referenceCode || ruleDoc.title}`} />
                        {' · '}
                        <span className="dpwla-muted">
                          Reviewed {ruleDoc.lastReviewedAt || ruleDoc.retrievedAt.slice(0, 10)} ({ruleDoc.versionLabel})
                        </span>
                      </dd>
                    </div>
                  )}
                </dl>

                {linkedDocs.length > 0 && (
                  <div className="dpwla-linked-docs">
                    <span className="dpwla-small dpwla-strong">Linked records in selected scope:</span>
                    <ul className="dpwla-chip-list">
                      {linkedDocs.map((doc) => {
                        const resolved = resolveRecordStatus(doc, referenceDate);
                        const match = matchJurisdiction(doc.jurisdictionKey, jurisdictionKey);
                        return (
                          <li key={doc.id} className="dpwla-doc-chip">
                            <button
                              type="button"
                              className="dpwla-btn-link"
                              onClick={() => onInspectDocument(doc.id)}
                            >
                              {doc.referenceCode || doc.title} ({doc.versionLabel})
                            </button>{' '}
                            <StatusBadge status={resolved.status} />
                            {match.relation === 'ancestor_statute' && (
                              <span className="dpwla-pill-note">Confirm locally</span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {mixedCheck.mixed && (
        <div className="dpwla-alert dpwla-alert--warn" role="alert">
          <strong>Multiple districts visible ({mixedCheck.scopes.join(', ')}).</strong>{' '}
          Select a single district or corridor scope above before preparing a chronology or evidence bundle so procedures from different Collectorates are never mixed.
        </div>
      )}

      <section className="dpwla-panel" aria-labelledby="dpwla-programmes-heading">
        <h2 id="dpwla-programmes-heading">Programmes, Corridors &amp; Responsible Authorities</h2>
        <div className="dpwla-table-wrap">
          <table className="dpwla-table">
            <caption>District public works land acquisition programmes in selected jurisdiction</caption>
            <thead>
              <tr>
                <th scope="col">Programme / Code</th>
                <th scope="col">Jurisdiction</th>
                <th scope="col">Authority</th>
                <th scope="col">Status</th>
                <th scope="col">Last Reviewed</th>
                <th scope="col">Official Portal</th>
              </tr>
            </thead>
            <tbody>
              {scopedProgrammes.map((prog) => (
                <tr key={prog.id}>
                  <td>
                    <strong>{prog.name}</strong>
                    <div className="dpwla-muted dpwla-small">{prog.code}</div>
                  </td>
                  <td>{prog.jurisdictionKey}</td>
                  <td>{authById.get(prog.authorityId)?.shortName || prog.authorityId}</td>
                  <td><StatusBadge status={prog.status} /></td>
                  <td>{prog.lastReviewedAt || 'Not reviewed'}</td>
                  <td><OfficialLink url={prog.sourceUrl} label="Portal" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h3 className="dpwla-subheading">Corridors / Public Office Desks (Facility Schema)</h3>
        <div className="dpwla-card-grid">
          {scopedFacilities.map((fac) => (
            <article key={fac.id} className="dpwla-card">
              <div className="dpwla-card__top">
                <h4>{fac.name}</h4>
                <StatusBadge status={fac.status} />
              </div>
              <p className="dpwla-small dpwla-muted">
                {fac.corridorOrZone} · {fac.jurisdictionKey}
              </p>
              <p className="dpwla-small">
                Authority: {authById.get(fac.authorityId)?.name || fac.authorityId}
              </p>
              <p className="dpwla-small">
                Reviewed: {fac.lastReviewedAt || 'Unknown'} · <OfficialLink url={fac.sourceUrl} label="Source" />
              </p>
            </article>
          ))}
        </div>

        <h3 className="dpwla-subheading">Participating Authorities</h3>
        <div className="dpwla-card-grid">
          {scopedAuthorities.map((auth) => (
            <article key={auth.id} className="dpwla-card">
              <h4>{auth.name}</h4>
              <p className="dpwla-small">{auth.role}</p>
              <p className="dpwla-small dpwla-muted">
                Level: {auth.level} · Scope: {auth.jurisdictionKey} · Desk: {auth.officeDesk}
              </p>
              <p className="dpwla-small">
                Reviewed: {auth.lastReviewedAt || 'Unknown'} · <OfficialLink url={auth.officialPortalUrl} label="Official portal" />
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function TimelinePanel({
  documents,
  authorities,
  stages,
  jurisdictionKey,
  userObservations,
  onSaveObservation,
  onDeleteObservation,
  referenceDate,
  announce,
}) {
  const [query, setQuery] = useState('');
  const [dataLayer, setDataLayer] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [stageFilter, setStageFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOrder, setSortOrder] = useState('newest');

  const [editingId, setEditingId] = useState(null);
  const [obsType, setObsType] = useState('notice_received');
  const [eventDate, setEventDate] = useState(referenceDate);
  const [obsJurisdictionOverride, setObsJurisdictionOverride] = useState(null);
  const obsJurisdiction =
    obsJurisdictionOverride !== null
      ? obsJurisdictionOverride
      : jurisdictionKey === 'ALL'
        ? 'IN/MH/NASHIK'
        : jurisdictionKey;
  const [obsStage, setObsStage] = useState('stage-1-preliminary');
  const [obsDocId, setObsDocId] = useState('');
  const [parcelAlias, setParcelAlias] = useState('');
  const [obsTitle, setObsTitle] = useState('');
  const [obsNote, setObsNote] = useState('');
  const [formErrors, setFormErrors] = useState([]);
  const [formNotice, setFormNotice] = useState('');

  const timelineItems = useMemo(
    () =>
      buildSearchableTimeline({
        documents,
        userObservations,
        authorities,
        referenceDate,
        filters: {
          query,
          jurisdictionKey,
          dataLayer,
          status: statusFilter,
          stageId: stageFilter,
          dateFrom,
          dateTo,
          sort: sortOrder,
        },
      }),
    [documents, userObservations, authorities, referenceDate, query, jurisdictionKey, dataLayer, statusFilter, stageFilter, dateFrom, dateTo, sortOrder],
  );

  function resetForm() {
    setEditingId(null);
    setObsType('notice_received');
    setEventDate(referenceDate);
    setObsStage('stage-1-preliminary');
    setObsDocId('');
    setObsJurisdictionOverride(null);
    setParcelAlias('');
    setObsTitle('');
    setObsNote('');
    setFormErrors([]);
  }

  function handleSubmit(e) {
    e.preventDefault();
    const res = createUserObservationEntry(
      {
        observationType: obsType,
        eventDate,
        jurisdictionKey: obsJurisdiction,
        stageId: obsStage,
        linkedDocumentId: obsDocId,
        parcelAlias,
        title: obsTitle,
        note: obsNote,
      },
      editingId,
    );
    if (!res.ok) {
      setFormErrors(res.errors);
      setFormNotice('');
      announce('Observation could not be saved. Review validation messages.');
      return;
    }
    onSaveObservation(res.entry);
    const msg = res.redactionsApplied.length
      ? `Saved private user observation. Sensitive patterns redacted automatically: ${res.redactionsApplied.join(', ')}.`
      : 'Saved private user observation separately from authority-published records.';
    setFormNotice(msg);
    setFormErrors([]);
    announce(msg);
    resetForm();
  }

  function handleEdit(obs) {
    setEditingId(obs.id);
    setObsType(obs.observationType);
    setEventDate(obs.eventDate);
    setObsJurisdictionOverride(obs.jurisdictionKey);
    setObsStage(obs.stageId || '');
    setObsDocId(obs.linkedDocumentId || '');
    setParcelAlias(obs.parcelAlias || '');
    setObsTitle(obs.title);
    setObsNote(obs.note);
    setFormErrors([]);
    setFormNotice('');
  }

  return (
    <div className="dpwla-stack">
      <section className="dpwla-panel" aria-labelledby="dpwla-timeline-heading">
        <h2 id="dpwla-timeline-heading">Searchable Timeline (Official Records &amp; Personal Chronology)</h2>
        <p className="dpwla-muted dpwla-small">{BOUNDARY_NOTICES.layerSeparation}</p>

        <div className="dpwla-filter-grid">
          <div className="dpwla-field">
            <label htmlFor="dpwla-tl-query">Search timeline</label>
            <input
              id="dpwla-tl-query"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Notice code, section, office, keyword..."
            />
          </div>
          <div className="dpwla-field">
            <label htmlFor="dpwla-tl-layer">Data layer</label>
            <select id="dpwla-tl-layer" value={dataLayer} onChange={(e) => setDataLayer(e.target.value)}>
              <option value="ALL">All layers (clearly badged)</option>
              <option value={DATA_LAYERS.AUTHORITY_PUBLISHED}>Authority-Published only</option>
              <option value={DATA_LAYERS.USER_OBSERVATION}>User-Maintained only</option>
            </select>
          </div>
          <div className="dpwla-field">
            <label htmlFor="dpwla-tl-status">Status</label>
            <select id="dpwla-tl-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="ALL">All statuses</option>
              {Object.keys(STATUS_DEFINITIONS).map((st) => (
                <option key={st} value={st}>{STATUS_DEFINITIONS[st].label}</option>
              ))}
              <option value="user_note">Personal Note (Unverified)</option>
            </select>
          </div>
          <div className="dpwla-field">
            <label htmlFor="dpwla-tl-stage">Procedural stage</label>
            <select id="dpwla-tl-stage" value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}>
              <option value="ALL">All stages</option>
              {stages.map((s) => (
                <option key={s.id} value={s.id}>Stage {s.order}: {s.title}</option>
              ))}
            </select>
          </div>
          <div className="dpwla-field">
            <label htmlFor="dpwla-tl-from">From date</label>
            <input id="dpwla-tl-from" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </div>
          <div className="dpwla-field">
            <label htmlFor="dpwla-tl-to">To date</label>
            <input id="dpwla-tl-to" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
          <div className="dpwla-field">
            <label htmlFor="dpwla-tl-sort">Sort order</label>
            <select id="dpwla-tl-sort" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="title">Title (A–Z)</option>
            </select>
          </div>
        </div>

        <p className="dpwla-small dpwla-muted" role="status" aria-live="polite">
          Showing {timelineItems.length} timeline {timelineItems.length === 1 ? 'entry' : 'entries'}.
        </p>

        <div className="dpwla-table-wrap">
          <table className="dpwla-table">
            <caption>Searchable chronology distinguishing authority-published records from user observations</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Data Layer</th>
                <th scope="col">Title &amp; Note</th>
                <th scope="col">Jurisdiction / Authority</th>
                <th scope="col">Status</th>
                <th scope="col">Traceability</th>
              </tr>
            </thead>
            <tbody>
              {timelineItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="dpwla-muted">
                    No timeline records match the current filters.
                  </td>
                </tr>
              ) : (
                timelineItems.map((item) => (
                  <tr
                    key={item.id}
                    className={item.dataLayer === DATA_LAYERS.USER_OBSERVATION ? 'dpwla-row--user' : ''}
                  >
                    <td>{item.date}</td>
                    <td><LayerBadge dataLayer={item.dataLayer} /></td>
                    <td>
                      <strong>{item.title}</strong>
                      <div className="dpwla-small dpwla-muted">{item.summary}</div>
                      <div className="dpwla-small dpwla-muted">{item.versionLabel}</div>
                    </td>
                    <td>
                      <div>{item.jurisdictionKey}</div>
                      <div className="dpwla-small dpwla-muted">{item.authorityLabel}</div>
                      {item.jurisdictionMatch.relation === 'ancestor_statute' && (
                        <span className="dpwla-pill-note">Confirm locally</span>
                      )}
                    </td>
                    <td>
                      {item.status === 'user_note' ? (
                        <span className="dpwla-badge dpwla-badge--user">Personal Note</span>
                      ) : (
                        <StatusBadge status={item.status} />
                      )}
                    </td>
                    <td>
                      {item.dataLayer === DATA_LAYERS.AUTHORITY_PUBLISHED ? (
                        <div>
                          <OfficialLink url={item.sourceUrl} label="Official source" />
                          <div className="dpwla-small dpwla-muted">
                            Reviewed {item.lastReviewedAt}
                          </div>
                        </div>
                      ) : (
                        <div className="dpwla-btn-row">
                          <span className="dpwla-small dpwla-muted">Not verified</span>
                          {(() => {
                            const orig = userObservations.find((o) => o.id === item.sourceRecordId);
                            if (!orig) return null;
                            return (
                              <>
                                <button type="button" className="dpwla-btn-secondary dpwla-btn-xs" onClick={() => handleEdit(orig)}>
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="dpwla-btn-danger dpwla-btn-xs"
                                  onClick={() => {
                                    onDeleteObservation(orig.id);
                                    announce('Deleted personal chronology entry.');
                                  }}
                                >
                                  Delete
                                </button>
                              </>
                            );
                          })()}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="dpwla-panel" aria-labelledby="dpwla-obs-heading">
        <h2 id="dpwla-obs-heading">
          {editingId ? 'Edit Personal Chronology Observation' : 'Add User-Maintained Chronology Observation'}
        </h2>
        <p className="dpwla-small dpwla-muted">{BOUNDARY_NOTICES.privacy}</p>

        {formErrors.length > 0 && (
          <div className="dpwla-alert dpwla-alert--danger" role="alert">
            <ul>
              {formErrors.map((err) => <li key={err}>{err}</li>)}
            </ul>
          </div>
        )}
        {formNotice && (
          <div className="dpwla-alert dpwla-alert--ok" role="status">
            {formNotice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="dpwla-form" autoComplete="off">
          <div className="dpwla-filter-grid">
            <div className="dpwla-field">
              <label htmlFor="dpwla-obs-type">Observation type</label>
              <select id="dpwla-obs-type" value={obsType} onChange={(e) => setObsType(e.target.value)}>
                {OBSERVATION_TYPES.map((type) => (
                  <option key={type} value={type}>{OBSERVATION_TYPE_LABELS[type]}</option>
                ))}
              </select>
            </div>
            <div className="dpwla-field">
              <label htmlFor="dpwla-obs-date">Event date</label>
              <input id="dpwla-obs-date" type="date" required value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
            </div>
            <div className="dpwla-field">
              <label htmlFor="dpwla-obs-jurisdiction">Jurisdiction scope</label>
              <input
                id="dpwla-obs-jurisdiction"
                type="text"
                required
                value={obsJurisdiction}
                onChange={(e) => setObsJurisdictionOverride(e.target.value)}
                placeholder="e.g. IN/MH/NASHIK"
              />
            </div>
            <div className="dpwla-field">
              <label htmlFor="dpwla-obs-stage">Linked stage (optional)</label>
              <select id="dpwla-obs-stage" value={obsStage} onChange={(e) => setObsStage(e.target.value)}>
                <option value="">None / Unsure</option>
                {stages.map((s) => (
                  <option key={s.id} value={s.id}>Stage {s.order}: {s.title}</option>
                ))}
              </select>
            </div>
            <div className="dpwla-field">
              <label htmlFor="dpwla-obs-doc">Linked official record (optional)</label>
              <select id="dpwla-obs-doc" value={obsDocId} onChange={(e) => setObsDocId(e.target.value)}>
                <option value="">Leave unlinked if uncertain</option>
                {documents.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.referenceCode || doc.id} — {doc.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="dpwla-field">
              <label htmlFor="dpwla-obs-alias">Short parcel alias (optional, e.g. P-01)</label>
              <input
                id="dpwla-obs-alias"
                type="text"
                maxLength={12}
                value={parcelAlias}
                onChange={(e) => setParcelAlias(e.target.value)}
                placeholder="P-01 (no khasra/survey ID)"
              />
            </div>
          </div>
          <div className="dpwla-field">
            <label htmlFor="dpwla-obs-title">Short factual title</label>
            <input
              id="dpwla-obs-title"
              type="text"
              required
              maxLength={120}
              value={obsTitle}
              onChange={(e) => setObsTitle(e.target.value)}
              placeholder="e.g. Received stamped acknowledgement at SLAO counter"
            />
          </div>
          <div className="dpwla-field">
            <label htmlFor="dpwla-obs-note">Factual note (auto-redacts phones, Aadhaar, PAN, bank, names, khasra IDs)</label>
            <textarea
              id="dpwla-obs-note"
              rows={3}
              maxLength={500}
              value={obsNote}
              onChange={(e) => setObsNote(e.target.value)}
              placeholder="Objective summary without personal landholder identifiers..."
            />
          </div>
          <div className="dpwla-btn-row">
            <button type="submit" className="dpwla-btn-primary">
              {editingId ? 'Save Changes to Observation' : 'Add Personal Observation'}
            </button>
            {editingId && (
              <button type="button" className="dpwla-btn-secondary" onClick={resetForm}>
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}

export function CompareAndIngestionPanel({
  documents,
  authorities,
  jurisdictions,
  jurisdictionKey,
  referenceDate,
  leftDocId,
  rightDocId,
  onSelectCompare,
  onApplyIngestion,
  announce,
}) {
  const [rawBatch, setRawBatch] = useState(SAMPLE_INGESTION_BATCH);
  const [ingestionReport, setIngestionReport] = useState(null);
  const [parseError, setParseError] = useState('');

  const authById = useMemo(() => new Map(authorities.map((a) => [a.id, a])), [authorities]);
  const scopedDocs = useMemo(
    () => documents.filter((d) => matchJurisdiction(d.jurisdictionKey, jurisdictionKey).matched),
    [documents, jurisdictionKey],
  );

  const leftDoc = documents.find((d) => d.id === leftDocId) || documents[0];
  const rightDoc = documents.find((d) => d.id === rightDocId) || documents[1] || documents[0];
  const comparison = useMemo(() => compareDocumentVersions(leftDoc, rightDoc), [leftDoc, rightDoc]);

  function runValidation(apply = false) {
    try {
      const parsed = JSON.parse(rawBatch);
      const result = ingestSourceRecords(documents, parsed, {
        referenceDate,
        authorities,
        jurisdictions,
      });
      setParseError('');
      setIngestionReport(result);
      if (apply) {
        onApplyIngestion(result);
        announce(
          `Applied ingestion batch: ${result.summary.accepted} accepted, ${result.summary.updated} updated, ${result.summary.duplicates} duplicates skipped, ${result.summary.conflicts} conflicts flagged, ${result.summary.rejected} rejected.`,
        );
      } else {
        announce(
          `Dry-run complete: ${result.summary.accepted} accepted, ${result.summary.updated} updated, ${result.summary.duplicates} duplicates, ${result.summary.conflicts} conflicts, ${result.summary.rejected} rejected.`,
        );
      }
    } catch (err) {
      setParseError(sanitizePublicError(err, 'Invalid JSON batch payload.'));
      setIngestionReport(null);
    }
  }

  return (
    <div className="dpwla-stack">
      <section className="dpwla-panel" aria-labelledby="dpwla-compare-heading">
        <h2 id="dpwla-compare-heading">Side-by-Side Document &amp; Version Comparison</h2>
        <p className="dpwla-muted dpwla-small">
          Compare two versions of the same rule/form (for example, v1 superseded vs v2 current) or conflicting authority listings (Pune L.A.18 Listing A vs Mirror B).
        </p>

        <div className="dpwla-two-col">
          <div className="dpwla-field">
            <label htmlFor="dpwla-compare-left">Left document / version</label>
            <select
              id="dpwla-compare-left"
              value={leftDoc?.id || ''}
              onChange={(e) => onSelectCompare(e.target.value, rightDoc?.id || '')}
            >
              {documents.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.title} ({doc.versionLabel} · {doc.status})
                </option>
              ))}
            </select>
          </div>
          <div className="dpwla-field">
            <label htmlFor="dpwla-compare-right">Right document / version</label>
            <select
              id="dpwla-compare-right"
              value={rightDoc?.id || ''}
              onChange={(e) => onSelectCompare(leftDoc?.id || '', e.target.value)}
            >
              {documents.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.title} ({doc.versionLabel} · {doc.status})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="dpwla-btn-row dpwla-mt-sm">
          <button
            type="button"
            className="dpwla-btn-secondary dpwla-btn-xs"
            onClick={() => onSelectCompare('doc-form-objection-guide-v1', 'doc-form-objection-guide-v2')}
          >
            Compare Objection Checklist v1 vs v2
          </button>
          <button
            type="button"
            className="dpwla-btn-secondary dpwla-btn-xs"
            onClick={() => onSelectCompare('doc-pune-la18-award-a', 'doc-pune-la18-award-b')}
          >
            Compare Pune L.A.18 Conflict A vs B
          </button>
        </div>

        <div className="dpwla-summary-strip" role="status" aria-live="polite">
          <span><strong>{comparison.changedCount}</strong> field differences</span>
          <span>Same family: <strong>{comparison.sameDocumentFamily ? 'Yes' : 'No'}</strong></span>
          {comparison.hasEffectivePeriodShift && <span className="dpwla-badge dpwla-badge--warn">Effective period shifted</span>}
          {comparison.hasSourceChange && <span className="dpwla-badge dpwla-badge--info">Source URL changed</span>}
          {comparison.hasStatusChange && <span className="dpwla-badge dpwla-badge--danger">Status changed</span>}
        </div>

        <div className="dpwla-table-wrap">
          <table className="dpwla-table">
            <caption>Field-level comparison between selected document records</caption>
            <thead>
              <tr>
                <th scope="col">Field</th>
                <th scope="col">Change</th>
                <th scope="col">Left ({leftDoc?.versionLabel})</th>
                <th scope="col">Right ({rightDoc?.versionLabel})</th>
              </tr>
            </thead>
            <tbody>
              {comparison.diffs.map((diff) => (
                <tr key={diff.key} className={diff.changeType !== 'unchanged' ? 'dpwla-row--changed' : ''}>
                  <th scope="row">{diff.label}</th>
                  <td>
                    <span className={`dpwla-diff-tag dpwla-diff-tag--${diff.changeType}`}>
                      {diff.changeType}
                    </span>
                  </td>
                  <td className="dpwla-wrap">{diff.left || '—'}</td>
                  <td className="dpwla-wrap">{diff.right || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="dpwla-panel" aria-labelledby="dpwla-records-heading">
        <h2 id="dpwla-records-heading">Official Document Index ({scopedDocs.length} records in scope)</h2>
        <div className="dpwla-table-wrap">
          <table className="dpwla-table">
            <caption>Authority-published document records with version, effective period, retrieval timestamp, and explicit status</caption>
            <thead>
              <tr>
                <th scope="col">Document / Kind</th>
                <th scope="col">Version</th>
                <th scope="col">Jurisdiction &amp; Authority</th>
                <th scope="col">Effective Period</th>
                <th scope="col">Retrieved / Reviewed</th>
                <th scope="col">Status</th>
                <th scope="col">Official Link</th>
              </tr>
            </thead>
            <tbody>
              {scopedDocs.map((doc) => {
                const resolved = resolveRecordStatus(doc, referenceDate);
                return (
                  <tr key={doc.id}>
                    <td>
                      <strong>{doc.title}</strong>
                      <div className="dpwla-small dpwla-muted">
                        {DOCUMENT_KIND_LABELS[doc.kind] || doc.kind} · {doc.referenceCode || doc.id}
                        {doc.illustrative ? ' · Illustrative' : ''}
                      </div>
                      {doc.unavailableReason && (
                        <div className="dpwla-small dpwla-muted">Unavailable: {doc.unavailableReason}</div>
                      )}
                      {doc.conflictNote && (
                        <div className="dpwla-small dpwla-danger-text">{doc.conflictNote}</div>
                      )}
                      {doc.withdrawnReason && (
                        <div className="dpwla-small dpwla-danger-text">{doc.withdrawnReason}</div>
                      )}
                    </td>
                    <td>
                      <div>{doc.versionLabel}</div>
                      <div className="dpwla-small dpwla-muted">{doc.checksum}</div>
                    </td>
                    <td>
                      <div>{doc.jurisdictionKey}</div>
                      <div className="dpwla-small dpwla-muted">{authById.get(doc.authorityId)?.shortName || doc.authorityId}</div>
                    </td>
                    <td className="dpwla-small">
                      <div>Start: {doc.effectivePeriod?.start || 'Unavailable'}</div>
                      <div>End: {doc.effectivePeriod?.end || (doc.effectivePeriod?.ongoing ? 'Ongoing' : 'Unavailable')}</div>
                    </td>
                    <td className="dpwla-small">
                      <div>Retrieved: {doc.retrievedAt}</div>
                      <div>Reviewed: {doc.lastReviewedAt || 'Not reviewed'}</div>
                    </td>
                    <td><StatusBadge status={resolved.status} /></td>
                    <td><OfficialLink url={doc.sourceUrl} label="Source" /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="dpwla-panel" aria-labelledby="dpwla-ingest-heading">
        <h2 id="dpwla-ingest-heading">Source Ingestion Validator (Validation, Deduplication &amp; Stale Detection)</h2>
        <p className="dpwla-small dpwla-muted">
          Test incoming authority document batches without modifying the bundled catalog file. Rejects insecure/non-official URLs, bad date ranges, and PII; deduplicates identical checksums; detects version updates, conflicts, and stale records (&gt;90 days).
        </p>

        <div className="dpwla-field">
          <label htmlFor="dpwla-ingest-json">Candidate JSON document batch</label>
          <textarea
            id="dpwla-ingest-json"
            className="dpwla-code-input"
            rows={10}
            value={rawBatch}
            onChange={(e) => setRawBatch(e.target.value)}
          />
        </div>

        <div className="dpwla-btn-row">
          <button type="button" className="dpwla-btn-secondary" onClick={() => runValidation(false)}>
            Run Dry-Run Validation
          </button>
          <button type="button" className="dpwla-btn-primary" onClick={() => runValidation(true)}>
            Validate &amp; Apply to Workspace Session
          </button>
        </div>

        {parseError && (
          <div className="dpwla-alert dpwla-alert--danger" role="alert">
            {parseError}
          </div>
        )}

        {ingestionReport && (
          <div className="dpwla-card dpwla-mt-sm" role="status" aria-live="polite">
            <h3>Ingestion Report</h3>
            <div className="dpwla-summary-strip">
              <span>Accepted: <strong>{ingestionReport.summary.accepted}</strong></span>
              <span>Updated (superseding): <strong>{ingestionReport.summary.updated}</strong></span>
              <span>Duplicates skipped: <strong>{ingestionReport.summary.duplicates}</strong></span>
              <span>Conflicts flagged: <strong>{ingestionReport.summary.conflicts}</strong></span>
              <span>Stale detected: <strong>{ingestionReport.summary.stale}</strong></span>
              <span>Rejected: <strong>{ingestionReport.summary.rejected}</strong></span>
            </div>
            <ul className="dpwla-event-list">
              {ingestionReport.events.map((ev, idx) => (
                <li key={`${ev.id}-${idx}`} className="dpwla-small">
                  <strong>[{ev.outcome.toUpperCase()}]</strong> <code>{ev.id}</code> — {(ev.reasons || []).join(' ')}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}

export function BundleExportPanel({
  jurisdictionKey,
  documents,
  authorities,
  userObservations,
  editorialQueue,
  leftDocId,
  rightDocId,
  referenceDate,
  announce,
}) {
  const [consentChecked, setConsentChecked] = useState(false);
  const [exportStatus, setExportStatus] = useState('');

  const leftDoc = documents.find((d) => d.id === leftDocId) || null;
  const rightDoc = documents.find((d) => d.id === rightDocId) || null;
  const comparison = useMemo(() => compareDocumentVersions(leftDoc, rightDoc), [leftDoc, rightDoc]);

  const bundle = useMemo(
    () =>
      buildEvidenceBundle({
        jurisdictionKey,
        documents,
        authorities,
        userObservations,
        editorialQueue,
        comparison,
        referenceDate,
      }),
    [jurisdictionKey, documents, authorities, userObservations, editorialQueue, comparison, referenceDate],
  );

  const previewText = useMemo(() => formatBundleAsText(bundle), [bundle]);
  const textAudit = useMemo(
    () =>
      auditPayloadForSensitiveData(previewText, {
        allowedOfficialUrls: (bundle.officialRecords || []).map((r) => r.sourceUrl),
      }),
    [previewText, bundle.officialRecords],
  );

  function handleExport(kind) {
    if (!consentChecked) return;
    const slug = jurisdictionKey === 'ALL' ? 'all-scopes' : jurisdictionKey.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    let ok = false;
    if (kind === 'json') {
      ok = triggerDownload(`land-acq-evidence-${slug}.json`, formatBundleAsJson(bundle), 'application/json');
    } else if (kind === 'csv') {
      ok = triggerDownload(`land-acq-evidence-${slug}.csv`, formatBundleAsCsv(bundle), 'text/csv;charset=utf-8');
    } else if (kind === 'txt') {
      ok = triggerDownload(`land-acq-evidence-${slug}.txt`, previewText, 'text/plain;charset=utf-8');
    }
    const msg = ok
      ? `Prepared ${kind.toUpperCase()} evidence bundle download (${bundle.bundleChecksum}).`
      : `Preview ready in ${kind.toUpperCase()} format (browser download unavailable in this environment).`;
    setExportStatus(msg);
    announce(msg);
  }

  return (
    <section className="dpwla-panel" aria-labelledby="dpwla-bundle-heading">
      <h2 id="dpwla-bundle-heading">Exportable Evidence Bundle</h2>
      <p className="dpwla-small dpwla-muted">
        Generates a neutral, privacy-audited bundle keeping authority-published records, user-maintained observations, and editorial statuses strictly separated. {BOUNDARY_NOTICES.noCalculation}
      </p>

      <div className="dpwla-summary-strip">
        <span>Official records: <strong>{bundle.officialRecords.length}</strong></span>
        <span>User observations: <strong>{bundle.userChronology.length}</strong></span>
        <span>Editorial items: <strong>{bundle.editorialStatuses.length}</strong></span>
        <span>Compensation calculated: <strong>No (Out of scope)</strong></span>
        <span>Checksum: <code>{bundle.bundleChecksum}</code></span>
      </div>

      <div className={`dpwla-alert ${textAudit.clean && bundle.privacyAudit.clean ? 'dpwla-alert--ok' : 'dpwla-alert--danger'}`} role="status">
        {textAudit.clean && bundle.privacyAudit.clean
          ? 'Privacy audit clean: no residual Aadhaar, PAN, phone, email, bank/IFSC/UPI, GPS, or landholder ID patterns detected.'
          : `Privacy warning: review detected patterns before exporting (${[...new Set([...bundle.privacyAudit.findings, ...textAudit.findings])].join(', ')}).`}
      </div>

      <label className="dpwla-checkbox-row">
        <input
          type="checkbox"
          checked={consentChecked}
          onChange={(e) => setConsentChecked(e.target.checked)}
        />
        <span>
          I have inspected this preview, confirm it contains no private landholder credentials/deeds, and understand it is not a legal entitlement calculation or official filing.
        </span>
      </label>

      <div className="dpwla-btn-row">
        <button type="button" className="dpwla-btn-primary" disabled={!consentChecked} onClick={() => handleExport('json')}>
          Export JSON Bundle
        </button>
        <button type="button" className="dpwla-btn-secondary" disabled={!consentChecked} onClick={() => handleExport('csv')}>
          Export CSV (Formula-Safe)
        </button>
        <button type="button" className="dpwla-btn-secondary" disabled={!consentChecked} onClick={() => handleExport('txt')}>
          Export Plain-Text Summary
        </button>
      </div>

      {exportStatus && (
        <p className="dpwla-small" role="status" aria-live="polite">{exportStatus}</p>
      )}

      <div className="dpwla-field dpwla-mt-sm">
        <label htmlFor="dpwla-bundle-preview">Evidence bundle preview</label>
        <pre id="dpwla-bundle-preview" className="dpwla-preview">{previewText}</pre>
      </div>
    </section>
  );
}

export function EditorialReviewPanel({
  documents,
  editorialQueue,
  auditTrail,
  onSubmitFlag,
  onRecordDecision,
  announce,
}) {
  const [actor, setActor] = useState(() => getCurrentActor());
  useEffect(() => subscribeActor(() => setActor(getCurrentActor())), []);
  const currentRole = actor ? roleOf(actor) : 'guest';
  const isAdmin = currentRole === 'admin';

  const [flagCategory, setFlagCategory] = useState('conflict');
  const [flagDocId, setFlagDocId] = useState(documents[0]?.id || '');
  const [flagSummary, setFlagSummary] = useState('');
  const [flagMsg, setFlagMsg] = useState('');
  const [flagErrors, setFlagErrors] = useState([]);

  const [decisionNotes, setDecisionNotes] = useState({});
  const [decisionError, setDecisionError] = useState('');

  function handleFlagSubmit(e) {
    e.preventDefault();
    const targetDoc = documents.find((d) => d.id === flagDocId);
    const res = submitEditorialFlag(
      {
        category: flagCategory,
        linkedDocumentId: flagDocId,
        jurisdictionKey: targetDoc?.jurisdictionKey || 'IN',
        summary: flagSummary,
      },
      actor,
    );
    if (!res.ok) {
      setFlagErrors(res.errors);
      setFlagMsg('');
      return;
    }
    onSubmitFlag(res.item);
    setFlagErrors([]);
    setFlagSummary('');
    const msg = res.redactionsApplied.length
      ? `Editorial flag queued (redacted: ${res.redactionsApplied.join(', ')}).`
      : 'Editorial review flag queued for human review.';
    setFlagMsg(msg);
    announce(msg);
  }

  function handleDecision(itemId, decision) {
    const res = applyEditorialDecision({
      queue: editorialQueue,
      auditTrail,
      itemId,
      decision,
      note: decisionNotes[itemId] || '',
      actor,
    });
    if (!res.ok) {
      setDecisionError(res.error);
      announce(res.error);
      return;
    }
    setDecisionError('');
    onRecordDecision(res);
    announce(`Recorded editorial decision "${decision}" for ${itemId}.`);
  }

  return (
    <div className="dpwla-stack">
      <section className="dpwla-panel" aria-labelledby="dpwla-editorial-heading">
        <div className="dpwla-panel__header">
          <div>
            <h2 id="dpwla-editorial-heading">Human Editorial Review Queue</h2>
            <p className="dpwla-small dpwla-muted">
              Conflicts, sensitive landholder content, and legal ambiguity are routed to human editorial review. Approvals record local audit entries only and never certify legal rights or silently overwrite the bundled catalog.
            </p>
          </div>
          <span className={`dpwla-badge ${isAdmin ? 'dpwla-badge--ok' : 'dpwla-badge--neutral'}`}>
            Session Role: {currentRole}
          </span>
        </div>

        {!isAdmin && (
          <div className="dpwla-alert dpwla-alert--info" role="status">
            Read-only review decisions: signed-out guests and citizen accounts can submit flags below, while only authenticated <code>admin</code> reviewers may record editorial decisions.
          </div>
        )}
        {decisionError && (
          <div className="dpwla-alert dpwla-alert--danger" role="alert">{decisionError}</div>
        )}

        <div className="dpwla-stack">
          {editorialQueue.map((item) => (
            <article key={item.id} className="dpwla-card">
              <div className="dpwla-card__top">
                <div>
                  <span className="dpwla-pill-note">{EDITORIAL_CATEGORY_LABELS[item.category] || item.category}</span>{' '}
                  <strong>{item.linkedDocumentId}</strong>
                </div>
                <span className={`dpwla-badge dpwla-badge--${item.status === 'resolved' ? 'ok' : item.status === 'dismissed' ? 'neutral' : 'warn'}`}>
                  {item.status}
                </span>
              </div>
              <p className="dpwla-small">{item.summary}</p>
              <p className="dpwla-small dpwla-muted">
                Scope: {item.jurisdictionKey} · Submitted: {item.submittedAt} ({item.submittedByRole})
              </p>
              {item.reviewedAt && (
                <p className="dpwla-small">
                  Decision: <strong>{EDITORIAL_DECISION_LABELS[item.decision] || item.decision}</strong> · Note: {item.reviewerNote} ({item.reviewedByRole} at {item.reviewedAt})
                </p>
              )}

              {isAdmin && (
                <div className="dpwla-review-controls">
                  <div className="dpwla-field">
                    <label htmlFor={`dpwla-note-${item.id}`}>Reviewer note</label>
                    <input
                      id={`dpwla-note-${item.id}`}
                      type="text"
                      value={decisionNotes[item.id] || ''}
                      onChange={(e) => setDecisionNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                      placeholder="Citation or rationale for decision..."
                    />
                  </div>
                  <div className="dpwla-btn-row">
                    {EDITORIAL_DECISIONS.map((dec) => (
                      <button
                        key={dec}
                        type="button"
                        className="dpwla-btn-secondary dpwla-btn-xs"
                        onClick={() => handleDecision(item.id, dec)}
                      >
                        {EDITORIAL_DECISION_LABELS[dec]}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="dpwla-panel" aria-labelledby="dpwla-flag-heading">
        <h2 id="dpwla-flag-heading">Flag a Conflict, Sensitive Record, or Legal Ambiguity</h2>
        {flagErrors.length > 0 && (
          <div className="dpwla-alert dpwla-alert--danger" role="alert">
            <ul>{flagErrors.map((err) => <li key={err}>{err}</li>)}</ul>
          </div>
        )}
        {flagMsg && (
          <div className="dpwla-alert dpwla-alert--ok" role="status">{flagMsg}</div>
        )}
        <form onSubmit={handleFlagSubmit} className="dpwla-form" autoComplete="off">
          <div className="dpwla-two-col">
            <div className="dpwla-field">
              <label htmlFor="dpwla-flag-cat">Review category</label>
              <select id="dpwla-flag-cat" value={flagCategory} onChange={(e) => setFlagCategory(e.target.value)}>
                {EDITORIAL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{EDITORIAL_CATEGORY_LABELS[cat]}</option>
                ))}
              </select>
            </div>
            <div className="dpwla-field">
              <label htmlFor="dpwla-flag-doc">Affected official document</label>
              <select id="dpwla-flag-doc" value={flagDocId} onChange={(e) => setFlagDocId(e.target.value)}>
                {documents.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.referenceCode || doc.id} — {doc.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="dpwla-field">
            <label htmlFor="dpwla-flag-summary">Issue summary (do not paste personal IDs or landholder names)</label>
            <textarea
              id="dpwla-flag-summary"
              rows={3}
              required
              maxLength={450}
              value={flagSummary}
              onChange={(e) => setFlagSummary(e.target.value)}
              placeholder="Explain the conflict, sensitivity concern, or statutory ambiguity..."
            />
          </div>
          <button type="submit" className="dpwla-btn-primary">Submit for Human Editorial Review</button>
        </form>
      </section>

      <section className="dpwla-panel" aria-labelledby="dpwla-audit-heading">
        <h2 id="dpwla-audit-heading">Editorial Audit Trail ({auditTrail.length} events)</h2>
        {auditTrail.length === 0 ? (
          <p className="dpwla-small dpwla-muted">No editorial decisions recorded in this session yet.</p>
        ) : (
          <div className="dpwla-table-wrap">
            <table className="dpwla-table">
              <caption>Append-only editorial review audit trail</caption>
              <thead>
                <tr>
                  <th scope="col">Timestamp</th>
                  <th scope="col">Item</th>
                  <th scope="col">Transition</th>
                  <th scope="col">Decision</th>
                  <th scope="col">Note</th>
                  <th scope="col">Digest</th>
                </tr>
              </thead>
              <tbody>
                {auditTrail.map((ev) => (
                  <tr key={ev.id}>
                    <td className="dpwla-small">{ev.reviewedAt}</td>
                    <td className="dpwla-small">{ev.itemId}</td>
                    <td className="dpwla-small">{ev.beforeStatus} → {ev.afterStatus}</td>
                    <td className="dpwla-small">{ev.decision}</td>
                    <td className="dpwla-small">{ev.note}</td>
                    <td className="dpwla-small"><code>{ev.eventDigest}</code></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
