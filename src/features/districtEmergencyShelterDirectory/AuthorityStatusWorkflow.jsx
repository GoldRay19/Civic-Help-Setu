import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock3, WifiOff } from 'lucide-react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  ACCESSIBILITY_FIELDS,
  CAPACITY_BANDS,
  FIELD_STATUSES,
  OPENING_STATUSES,
  SERVICE_FIELDS,
  SHELTER_STATUS_TTL_MS,
  checkShelterPublisherPermission,
  createCommunityShelterReport,
  findShelterDuplicateCandidates,
  publishAuthorityShelterConfirmation,
  rejectCommunityShelterReport,
  resolveCurrentShelterStatus,
} from './authorityStatusWorkflow.js';
import { loadAuthorityStatusState, saveAuthorityStatusState } from './authorityStatusStorage.js';
import { safeOfficialUrl } from './privacy.js';

const OPENING_LABELS = {
  open: 'Open',
  limited_access: 'Open with limits',
  closed: 'Closed',
  unknown: 'Not confirmed',
};
const CAPACITY_LABELS = {
  space_available: 'Space available',
  limited: 'Limited space',
  full: 'Full',
  unknown: 'Not confirmed',
};
const FIELD_LABELS = {
  available: 'Available',
  limited: 'Limited',
  unavailable: 'Unavailable',
  not_reported: 'Not reported',
};
const SERVICE_LABELS = {
  water: 'Drinking water',
  food: 'Food',
  sanitation: 'Sanitation',
  medical: 'First aid / medical support',
  power: 'Power / charging',
};
const ACCESSIBILITY_LABELS = {
  stepFreeEntry: 'Step-free entry',
  accessibleToilet: 'Accessible toilet',
  assistedEvacuation: 'Assisted evacuation support',
  accessibleInformation: 'Accessible information',
};

const initialFieldStatuses = (fields) =>
  Object.fromEntries(fields.map((field) => [field, 'not_reported']));

function emptyReportForm(states) {
  const state = states[0];
  return {
    facilityName: '',
    stateId: state?.id || '',
    districtId: state?.districts?.[0]?.id || '',
    openingStatus: 'unknown',
    capacityBand: 'unknown',
    services: initialFieldStatuses(SERVICE_FIELDS),
    accessibility: initialFieldStatuses(ACCESSIBILITY_FIELDS),
  };
}

function emptyPublisherForm(states) {
  return {
    ...emptyReportForm(states),
    authorityId: '',
    canonicalFacilityId: '',
    reviewedReportId: '',
    openingStatus: 'open',
    capacityBand: 'unknown',
    services: initialFieldStatuses(SERVICE_FIELDS),
    accessibility: initialFieldStatuses(ACCESSIBILITY_FIELDS),
    sourceTitle: '',
    sourceUrl: '',
  };
}

function formatTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Time unavailable';
  return `${date.toLocaleString()} (${date.toISOString()})`;
}

function sourceLink(url, label) {
  const safeUrl = safeOfficialUrl(url);
  if (!safeUrl) return null;
  return (
    <a href={safeUrl} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );
}

function StatusFieldset({ title, fields, labels, values, onChange, prefix }) {
  return (
    <fieldset className="desd-status-fieldset">
      <legend>{title}</legend>
      <div className="desd-form-grid">
        {fields.map((field) => (
          <label className="desd-field" key={field} htmlFor={`${prefix}-${field}`}>
            <span>{labels[field]}</span>
            <select
              id={`${prefix}-${field}`}
              value={values[field] || 'not_reported'}
              onChange={(event) => onChange(field, event.target.value)}
            >
              {FIELD_STATUSES.map((status) => (
                <option value={status} key={status}>
                  {FIELD_LABELS[status]}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function AuthorityStatusWorkflow({
  shelters,
  sources,
  states,
  departments,
  actor,
}) {
  const [loaded] = useState(() => loadAuthorityStatusState());
  const [workflow, setWorkflow] = useState(loaded.state);
  const [storageNotice, setStorageNotice] = useState(loaded.error);
  const [reportForm, setReportForm] = useState(() => emptyReportForm(states));
  const [publisherForm, setPublisherForm] = useState(() => emptyPublisherForm(states));
  const [feedback, setFeedback] = useState('');
  const [isOffline, setIsOffline] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false,
  );
  const [clockNow, setClockNow] = useState(() => new Date().toISOString());

  const ownedDepartments = useMemo(() => {
    const assignedIds = Array.isArray(actor?.shelterAuthorityIds)
      ? actor.shelterAuthorityIds
      : [];
    return departments.filter((department) => assignedIds.includes(department.id));
  }, [actor, departments]);

  const duplicateCandidates = useMemo(() => {
    if (!publisherForm.facilityName.trim()) return [];
    return findShelterDuplicateCandidates(publisherForm, {
      shelters,
      publications: workflow.publications,
    });
  }, [publisherForm, shelters, workflow.publications]);

  const groupedPublications = useMemo(() => {
    const ids = [...new Set(workflow.publications.map((item) => item.facilityId))];
    return ids.map((facilityId) => ({
      facilityId,
      status: resolveCurrentShelterStatus(workflow.publications, facilityId, clockNow),
    }));
  }, [workflow.publications, clockNow]);

  const unverifiedReports = workflow.reports.filter(
    (report) => report.verificationStatus === 'unverified',
  );

  function persist(nextState) {
    setClockNow(new Date().toISOString());
    setWorkflow(nextState);
    const result = saveAuthorityStatusState(nextState);
    setStorageNotice(result.error);
    return result;
  }

  function handleStateChange(setForm, stateId) {
    const state = states.find((item) => item.id === stateId);
    setForm((previous) => ({
      ...previous,
      stateId,
      districtId: state?.districts?.[0]?.id || '',
      canonicalFacilityId: '',
    }));
  }

  function updateStatusMap(setForm, mapName, field, value) {
    setForm((previous) => ({
      ...previous,
      [mapName]: { ...previous[mapName], [field]: value },
    }));
  }

  function handleCommunityReport(event) {
    event.preventDefault();
    const result = createCommunityShelterReport(reportForm, {
      shelters,
      publications: workflow.publications,
    });
    if (!result.ok) {
      setFeedback(result.errors.join(' '));
      return;
    }
    persist({ ...workflow, reports: [...workflow.reports, result.report] });
    setReportForm(emptyReportForm(states));
    setFeedback('Saved as an unverified local report. It is not visible as a current shelter status.');
  }

  function applyReportToPublisher(report) {
    setPublisherForm((previous) => ({
      ...previous,
      facilityName: report.facilityName,
      stateId: report.stateId,
      districtId: report.districtId,
      openingStatus: report.openingStatus,
      capacityBand: report.capacityBand,
      services: report.services,
      accessibility: report.accessibility,
      reviewedReportId: report.id,
      canonicalFacilityId: report.duplicateCandidateIds?.length === 1
        ? report.duplicateCandidateIds[0]
        : '',
    }));
    setFeedback('Report details copied into the authority review form. Verify them against an official source before publishing.');
  }

  function handlePublish(event) {
    event.preventDefault();
    const result = publishAuthorityShelterConfirmation(publisherForm, {
      actor,
      shelters,
      publications: workflow.publications,
      reports: workflow.reports,
      auditEvents: workflow.auditEvents,
    });
    if (!result.ok) {
      setFeedback(result.errors.join(' '));
      return;
    }
    const saved = persist(result.state);
    setFeedback(
      saved.storageMode === 'browser_local'
        ? 'Authority confirmation saved to this browser preview with an audit entry.'
        : 'Authority confirmation is only in memory and will be lost when this page closes.',
    );
  }

  function handleReject(report) {
    const authorityId = ownedDepartments.find((department) =>
      checkShelterPublisherPermission({
        actor,
        authorityId: department.id,
        stateId: report.stateId,
        districtId: report.districtId,
      }) === 'ok',
    )?.id;
    if (!authorityId) {
      setFeedback('Your account has no matching source-owner assignment for this report.');
      return;
    }
    const result = rejectCommunityShelterReport(workflow, report.id, { actor, authorityId });
    if (!result.ok) {
      setFeedback(result.error);
      return;
    }
    persist(result.state);
    setFeedback('Report marked rejected in the local review history.');
  }

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnlineStatus = () => setIsOffline(navigator.onLine === false);
    const interval = window.setInterval(() => setClockNow(new Date().toISOString()), 60_000);
    window.addEventListener('online', handleOnlineStatus);
    window.addEventListener('offline', handleOnlineStatus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('online', handleOnlineStatus);
      window.removeEventListener('offline', handleOnlineStatus);
    };
  }, []);

  return (
    <section className="desd-status-workflow" aria-labelledby="desd-status-heading">
      <h2 id="desd-status-heading">Shelter Status &amp; Authority Confirmation</h2>
      <div className="desd-callout desd-callout--warning" role="note">
        <strong>Local preview only.</strong> This browser has no shared shelter publishing service.
        Saved confirmations do not update other residents’ devices or replace a district authority
        notice. Never infer occupancy from visits or traffic. This workflow records only authority
        supplied opening and broad capacity bands.
      </div>

      {isOffline && (
        <div className="desd-callout desd-callout--warning" role="status">
          <WifiOff aria-hidden="true" size={18} /> Offline: saved local history remains available.
          Confirm current instructions from an official authority source when connectivity returns.
        </div>
      )}
      {storageNotice && (
        <div className="desd-callout desd-callout--warning" role="status">
          <AlertTriangle aria-hidden="true" size={18} /> {storageNotice}
        </div>
      )}
      {feedback && (
        <div className="desd-callout desd-callout--info" role="status">
          {feedback}
        </div>
      )}

      <section className="desd-status-section" aria-labelledby="desd-current-status-heading">
        <h3 id="desd-current-status-heading">Current confirmed status preview</h3>
        <p>
          A status expires after {SHELTER_STATUS_TTL_MS / (60 * 60 * 1000)} hours. Expired and
          conflicting updates are withheld from this current-status view.
        </p>
        {groupedPublications.length === 0 ? (
          <EmptyState
            title="No authority-confirmed status saved in this browser"
            message="Use the official source links below for current opening instructions. Do not assume a listed shelter is open or has capacity."
          />
        ) : (
          <div className="desd-status-grid">
            {groupedPublications.map(({ facilityId, status }) => {
              if (status.state !== 'current') {
                const label = status.state === 'expired'
                  ? 'Confirmation expired'
                  : status.state === 'conflicting'
                    ? 'Conflicting authority updates'
                    : 'No verified current confirmation';
                const record = status.history[0];
                return (
                  <article className="desd-status-card desd-status-card--warning" key={facilityId}>
                    <h4>{record?.facilityName || facilityId}</h4>
                    <p><strong>{label}.</strong> Current opening and capacity details are withheld.</p>
                    {record?.sourceUrl && <p>Check: {sourceLink(record.sourceUrl, record.sourceTitle)}</p>}
                  </article>
                );
              }
              const publication = status.current;
              return (
                <article className="desd-status-card" key={facilityId}>
                  <h4>{publication.facilityName}</h4>
                  <p>
                    <CheckCircle2 aria-hidden="true" size={17} /> Authority confirmed ·{' '}
                    {OPENING_LABELS[publication.openingStatus]} ·{' '}
                    {CAPACITY_LABELS[publication.capacityBand]}
                  </p>
                  <p>{publication.stateId} · {publication.districtId}</p>
                  <dl>
                    <dt>Last confirmed</dt>
                    <dd>{formatTime(publication.confirmedAt)}</dd>
                    <dt>Confirmation expires</dt>
                    <dd>{formatTime(publication.expiresAt)}</dd>
                    <dt>Source owner</dt>
                    <dd>{publication.authorityName}</dd>
                    <dt>Services</dt>
                    <dd>{SERVICE_FIELDS.map((field) => `${SERVICE_LABELS[field]}: ${FIELD_LABELS[publication.services[field]]}`).join(' · ')}</dd>
                    <dt>Accessibility</dt>
                    <dd>{ACCESSIBILITY_FIELDS.map((field) => `${ACCESSIBILITY_LABELS[field]}: ${FIELD_LABELS[publication.accessibility[field]]}`).join(' · ')}</dd>
                  </dl>
                  <p>Official source: {sourceLink(publication.sourceUrl, publication.sourceTitle)}</p>
                  <p>Source checked for this confirmation: {formatTime(publication.confirmedAt)}</p>
                </article>
              );
            })}
          </div>
        )}
        {groupedPublications.some(({ status }) => status.state !== 'current') && (
          <p className="desd-callout desd-callout--warning">
            <Clock3 aria-hidden="true" size={18} /> Status not confirmed within its validity window.
            Check the linked authority source or District Emergency Operation Centre before travel.
          </p>
        )}
        <details className="desd-status-history">
          <summary>Status history ({workflow.publications.length})</summary>
          {workflow.publications.length === 0 ? (
            <p>No status history is saved in this browser.</p>
          ) : (
            <ol>
              {[...workflow.publications].reverse().map((item) => (
                <li key={item.id}>
                  {item.facilityName}: {OPENING_LABELS[item.openingStatus] || 'Unknown'} /{' '}
                  {CAPACITY_LABELS[item.capacityBand] || 'Unknown'} — {item.verificationStatus},{' '}
                  confirmed {formatTime(item.confirmedAt)}; {sourceLink(item.sourceUrl, item.sourceTitle)}
                </li>
              ))}
            </ol>
          )}
        </details>
      </section>

      <section className="desd-status-section" aria-labelledby="desd-report-heading">
        <h3 id="desd-report-heading">Report a possible change</h3>
        <p>
          Community reports are unverified and hidden from current status until reviewed by a
          matching authority source owner. Do not enter names, phone numbers, resident counts,
          access codes, supply stock quantities, or security details.
        </p>
        <form onSubmit={handleCommunityReport}>
          <div className="desd-form-grid">
            <label className="desd-field" htmlFor="desd-report-facility">
              <span>Public shelter name</span>
              <input
                id="desd-report-facility"
                value={reportForm.facilityName}
                maxLength={120}
                onChange={(event) => setReportForm({ ...reportForm, facilityName: event.target.value })}
                required
              />
            </label>
            <label className="desd-field" htmlFor="desd-report-state">
              <span>State</span>
              <select
                id="desd-report-state"
                value={reportForm.stateId}
                onChange={(event) => handleStateChange(setReportForm, event.target.value)}
              >
                {states.map((state) => <option key={state.id} value={state.id}>{state.name}</option>)}
              </select>
            </label>
            <label className="desd-field" htmlFor="desd-report-district">
              <span>District</span>
              <select
                id="desd-report-district"
                value={reportForm.districtId}
                onChange={(event) => setReportForm({ ...reportForm, districtId: event.target.value })}
              >
                {(states.find((state) => state.id === reportForm.stateId)?.districts || []).map((district) => (
                  <option key={district.id} value={district.id}>{district.name}</option>
                ))}
              </select>
            </label>
            <label className="desd-field" htmlFor="desd-report-opening">
              <span>Observed opening status</span>
              <select id="desd-report-opening" value={reportForm.openingStatus} onChange={(event) => setReportForm({ ...reportForm, openingStatus: event.target.value })}>
                {OPENING_STATUSES.map((status) => <option value={status} key={status}>{OPENING_LABELS[status]}</option>)}
              </select>
            </label>
            <label className="desd-field" htmlFor="desd-report-capacity">
              <span>Observed space availability</span>
              <select id="desd-report-capacity" value={reportForm.capacityBand} onChange={(event) => setReportForm({ ...reportForm, capacityBand: event.target.value })}>
                {CAPACITY_BANDS.map((band) => <option value={band} key={band}>{CAPACITY_LABELS[band]}</option>)}
              </select>
            </label>
          </div>
          <StatusFieldset
            title="Observed service categories (unverified)"
            fields={SERVICE_FIELDS}
            labels={SERVICE_LABELS}
            values={reportForm.services}
            prefix="desd-report-service"
            onChange={(field, value) => updateStatusMap(setReportForm, 'services', field, value)}
          />
          <StatusFieldset
            title="Observed accessibility provisions (unverified)"
            fields={ACCESSIBILITY_FIELDS}
            labels={ACCESSIBILITY_LABELS}
            values={reportForm.accessibility}
            prefix="desd-report-accessibility"
            onChange={(field, value) => updateStatusMap(setReportForm, 'accessibility', field, value)}
          />
          <button className="desd-button" type="submit">Save unverified local report</button>
        </form>
        {unverifiedReports.length > 0 && (
          <div className="desd-report-queue" aria-labelledby="desd-report-queue-heading">
            <h4 id="desd-report-queue-heading">Unverified reports saved in this browser</h4>
            <ul>
              {unverifiedReports.map((report) => (
                <li key={report.id}>
                  <strong>{report.facilityName}</strong> — {report.stateId} / {report.districtId};
                  reported {OPENING_LABELS[report.openingStatus]} and {CAPACITY_LABELS[report.capacityBand]}.
                  {report.duplicateCandidateIds.length > 0 && (
                    <span> Possible duplicate: {report.duplicateCandidateIds.join(', ')}.</span>
                  )}
                  {ownedDepartments.length > 0 && (
                    <div className="desd-inline-actions">
                      <button type="button" className="desd-button desd-button--secondary" onClick={() => applyReportToPublisher(report)}>
                        Review with official source
                      </button>
                      <button type="button" className="desd-button desd-button--secondary" onClick={() => handleReject(report)}>
                        Reject report
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="desd-status-section" aria-labelledby="desd-publish-heading">
        <h3 id="desd-publish-heading">Authority owner confirmation</h3>
        {ownedDepartments.length === 0 ? (
          <p role="note">
            Publishing is restricted to a signed-in admin account with a department and
            State/district assignment provisioned in Clerk metadata. No role can be self-assigned
            in this page. Community reports remain unverified until that owner review.
          </p>
        ) : (
          <form onSubmit={handlePublish}>
            <p>
              Confirm only information visible in an official authority notice or source. The
              publisher must be assigned to the selected department and jurisdiction.
            </p>
            <div className="desd-form-grid">
              <label className="desd-field" htmlFor="desd-publish-name">
                <span>Public facility name</span>
                <input id="desd-publish-name" value={publisherForm.facilityName} maxLength={120} onChange={(event) => setPublisherForm({ ...publisherForm, facilityName: event.target.value, canonicalFacilityId: '' })} required />
              </label>
              <label className="desd-field" htmlFor="desd-publish-authority">
                <span>Assigned source owner</span>
                <select id="desd-publish-authority" value={publisherForm.authorityId} onChange={(event) => setPublisherForm({ ...publisherForm, authorityId: event.target.value })} required>
                  <option value="">Choose assigned authority</option>
                  {ownedDepartments.map((department) => <option value={department.id} key={department.id}>{department.label || department.name}</option>)}
                </select>
              </label>
              <label className="desd-field" htmlFor="desd-publish-state">
                <span>State</span>
                <select id="desd-publish-state" value={publisherForm.stateId} onChange={(event) => handleStateChange(setPublisherForm, event.target.value)}>
                  {states.map((state) => <option key={state.id} value={state.id}>{state.name}</option>)}
                </select>
              </label>
              <label className="desd-field" htmlFor="desd-publish-district">
                <span>District</span>
                <select id="desd-publish-district" value={publisherForm.districtId} onChange={(event) => setPublisherForm({ ...publisherForm, districtId: event.target.value, canonicalFacilityId: '' })}>
                  {(states.find((state) => state.id === publisherForm.stateId)?.districts || []).map((district) => <option key={district.id} value={district.id}>{district.name}</option>)}
                </select>
              </label>
              <label className="desd-field" htmlFor="desd-publish-opening">
                <span>Opening status</span>
                <select id="desd-publish-opening" value={publisherForm.openingStatus} onChange={(event) => setPublisherForm({ ...publisherForm, openingStatus: event.target.value })}>
                  {OPENING_STATUSES.map((status) => <option value={status} key={status}>{OPENING_LABELS[status]}</option>)}
                </select>
              </label>
              <label className="desd-field" htmlFor="desd-publish-capacity">
                <span>Authority-reported space band</span>
                <select id="desd-publish-capacity" value={publisherForm.capacityBand} onChange={(event) => setPublisherForm({ ...publisherForm, capacityBand: event.target.value })}>
                  {CAPACITY_BANDS.map((band) => <option value={band} key={band}>{CAPACITY_LABELS[band]}</option>)}
                </select>
              </label>
              <label className="desd-field" htmlFor="desd-publish-source-title">
                <span>Official source title</span>
                <input id="desd-publish-source-title" value={publisherForm.sourceTitle} maxLength={140} onChange={(event) => setPublisherForm({ ...publisherForm, sourceTitle: event.target.value })} required />
              </label>
              <label className="desd-field" htmlFor="desd-publish-source-url">
                <span>Official source URL</span>
                <input id="desd-publish-source-url" type="url" value={publisherForm.sourceUrl} onChange={(event) => setPublisherForm({ ...publisherForm, sourceUrl: event.target.value })} placeholder="https://authority.gov.in/..." required />
              </label>
            </div>
            {duplicateCandidates.length > 1 && (
              <label className="desd-field" htmlFor="desd-canonical-facility">
                <span>Potential duplicate records found — choose the canonical facility</span>
                <select id="desd-canonical-facility" value={publisherForm.canonicalFacilityId} onChange={(event) => setPublisherForm({ ...publisherForm, canonicalFacilityId: event.target.value })} required>
                  <option value="">Choose a canonical record</option>
                  {duplicateCandidates.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.facilityName} · {candidate.id}</option>)}
                </select>
              </label>
            )}
            {unverifiedReports.length > 0 && (
              <label className="desd-field" htmlFor="desd-reviewed-report">
                <span>Community report to review (optional)</span>
                <select id="desd-reviewed-report" value={publisherForm.reviewedReportId} onChange={(event) => {
                  const report = unverifiedReports.find((item) => item.id === event.target.value);
                  if (report) applyReportToPublisher(report);
                  else setPublisherForm({ ...publisherForm, reviewedReportId: '' });
                }}>
                  <option value="">Do not link a community report</option>
                  {unverifiedReports.map((report) => <option key={report.id} value={report.id}>{report.facilityName} · {report.stateId}/{report.districtId}</option>)}
                </select>
              </label>
            )}
            <StatusFieldset title="Service categories" fields={SERVICE_FIELDS} labels={SERVICE_LABELS} values={publisherForm.services} prefix="desd-service" onChange={(field, value) => updateStatusMap(setPublisherForm, 'services', field, value)} />
            <StatusFieldset title="Accessibility provisions" fields={ACCESSIBILITY_FIELDS} labels={ACCESSIBILITY_LABELS} values={publisherForm.accessibility} prefix="desd-accessibility" onChange={(field, value) => updateStatusMap(setPublisherForm, 'accessibility', field, value)} />
            <p className="desd-meta">
              Last-confirmed time is generated when saved. This authority status expires after six
              hours. No resident counts, contact details, gate codes, supply inventories, or other
              sensitive operating details are collected.
            </p>
            <button className="desd-button" type="submit">Save authority confirmation</button>
          </form>
        )}
        {workflow.auditEvents.length > 0 && ownedDepartments.length > 0 && (
          <details className="desd-status-history">
            <summary>Publisher audit log ({workflow.auditEvents.length})</summary>
            <ol>
              {[...workflow.auditEvents].reverse().map((event) => (
                <li key={event.id}>
                  {event.action} · {event.actorId} · {event.facilityId || 'unlinked report'} · {formatTime(event.at)}
                </li>
              ))}
            </ol>
          </details>
        )}
      </section>

      <section className="desd-status-section" aria-labelledby="desd-fallback-heading">
        <h3 id="desd-fallback-heading">Official fallback sources</h3>
        <p>When a confirmation is missing, stale, conflicting, or unavailable, use the authority source directly.</p>
        <ul>
          {sources.filter((source) => source.dataKind === 'official_reference').slice(0, 6).map((source) => (
            <li key={source.id}>
              {source.title} ({source.jurisdiction}; last verified {source.lastVerifiedAt || 'not published'}):{' '}
              {sourceLink(source.url, source.url)}
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}
